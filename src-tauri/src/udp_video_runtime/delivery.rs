//! Single-consumer queue between the UDP task and the WebView. Neither a
//! slow renderer nor a stalled driver may block the UDP receive loop.
use super::{CompletedFrame, VideoMetrics, FRAME_EXPIRATION_MS, MAX_FRAME_SIZE};
use std::{collections::VecDeque, sync::Mutex, time::Duration};
use tokio::sync::Notify;

// At 60 fps a 250 ms live window contains at most 15 compressed frames.
// Keep the former four-full-frame byte ceiling even for bursty bitstreams.
pub(super) const MAX_BUFFERED_FRAMES: usize = 15;
const MAX_BUFFERED_BYTES: usize = 4 * MAX_FRAME_SIZE;
const MAX_AGE: Duration = Duration::from_millis(FRAME_EXPIRATION_MS as u64);

#[derive(Default)]
struct Buffer {
    frames: VecDeque<CompletedFrame>,
    bytes: usize,
    peak: usize,
    expired: u64,
    overflow: u64,
}

impl Buffer {
    fn pop(&mut self) -> Option<CompletedFrame> {
        let frame = self.frames.pop_front()?;
        self.bytes -= frame.data.len();
        Some(frame)
    }

    fn prune(&mut self) {
        while self
            .frames
            .front()
            .is_some_and(|frame| frame.completed_at.elapsed() > MAX_AGE)
        {
            self.pop();
            self.expired += 1;
        }
    }
}

#[derive(Default)]
pub(crate) struct DeliveryQueue {
    buffer: Mutex<Buffer>,
    available: Notify,
}

impl DeliveryQueue {
    pub(super) fn push(&self, frame: CompletedFrame) {
        let mut buffer = self.buffer.lock().unwrap();
        buffer.prune();
        // A newer keyframe must be able to replace even a completely full queue.
        let size = frame.data.len();
        if size > MAX_FRAME_SIZE {
            buffer.overflow += 1;
            return;
        }
        while buffer.frames.len() >= MAX_BUFFERED_FRAMES || buffer.bytes + size > MAX_BUFFERED_BYTES
        {
            buffer.pop();
            buffer.overflow += 1;
        }
        buffer.bytes += size;
        buffer.frames.push_back(frame);
        buffer.peak = buffer.peak.max(buffer.frames.len());
        drop(buffer);
        self.available.notify_one();
    }

    pub(crate) fn try_pop(&self) -> Option<CompletedFrame> {
        let mut buffer = self.buffer.lock().unwrap();
        buffer.prune();
        buffer.pop()
    }

    /// Wake up on the next completed access unit. notify_one stores a permit
    /// even when arrival races the empty-queue check. No lock spans an await.
    pub(crate) async fn next(&self) -> CompletedFrame {
        loop {
            if let Some(frame) = self.try_pop() {
                return frame;
            }
            self.available.notified().await;
        }
    }

    pub(super) fn snapshot(&self, metrics: &mut VideoMetrics) {
        let mut buffer = self.buffer.lock().unwrap();
        buffer.prune();
        metrics.frames_dropped_backpressure = buffer.overflow;
        metrics.frames_dropped_stale = buffer.expired;
        metrics.frame_queue_depth = buffer.frames.len();
        metrics.frame_queue_peak = buffer.peak;
        metrics.frame_queue_bytes = buffer.bytes;
    }

    pub(super) fn clear(&self) {
        *self.buffer.lock().unwrap() = Buffer::default();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;
    fn frame(frame_number: u16, size: usize, age: Duration) -> CompletedFrame {
        CompletedFrame {
            frame_number,
            data: vec![0; size],
            timestamp: 1,
            completed_at: Instant::now() - age,
        }
    }

    #[test]
    fn full_size_frames_are_bounded_by_bytes_and_favor_freshest() {
        let queue = DeliveryQueue::default();
        let mut metrics = VideoMetrics::default();
        for i in 0..5 {
            queue.push(frame(i, MAX_FRAME_SIZE, Duration::ZERO));
        }
        queue.snapshot(&mut metrics);
        assert_eq!(metrics.frame_queue_peak, 4);
        assert_eq!(metrics.frame_queue_bytes, MAX_BUFFERED_BYTES);
        assert_eq!(metrics.frames_dropped_backpressure, 1);
        assert_eq!(queue.try_pop().unwrap().frame_number, 1);
        queue.clear();
        queue.snapshot(&mut metrics);
        assert_eq!(metrics.frame_queue_bytes, 0);
        assert!(queue.try_pop().is_none());
    }

    #[test]
    fn stale_frames_are_pruned_on_push_and_on_pull() {
        let queue = DeliveryQueue::default();
        let mut metrics = VideoMetrics::default();
        queue.push(frame(0, 3, MAX_AGE + Duration::from_millis(1)));
        assert!(queue.try_pop().is_none());
        queue.push(frame(1, 3, MAX_AGE + Duration::from_millis(1)));
        queue.push(frame(2, 5, Duration::ZERO));
        queue.snapshot(&mut metrics);
        assert_eq!(metrics.frame_queue_bytes, 5);
        assert_eq!(metrics.frames_dropped_stale, 2);
        assert_eq!(metrics.frames_dropped_backpressure, 0);
        assert_eq!(queue.try_pop().unwrap().frame_number, 2);
    }

    #[tokio::test]
    async fn cancelling_a_wait_does_not_consume_the_next_frame() {
        let queue = DeliveryQueue::default();
        assert!(tokio::time::timeout(Duration::from_millis(5), queue.next())
            .await
            .is_err());
        queue.push(frame(7, 3, Duration::ZERO));
        assert_eq!(queue.next().await.frame_number, 7);
        assert!(queue.try_pop().is_none());
    }
}
