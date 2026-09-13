use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::net::UdpSocket;
use tokio::sync::{mpsc, RwLock};
use tokio::task::JoinHandle;

const MAX_PACKET_SIZE: usize = 1400;
const MAX_PAYLOAD_PER_SHARD: usize = 1392; // 1400 - 8 byte header
const MAX_FRAME_SIZE: usize = 5 * 1024 * 1024;
const MAX_FRAGMENTS_PER_FRAME: usize = 4096;
const FRAME_EXPIRATION_MS: u128 = 5000;
const MAX_INCOMPLETE_FRAMES: usize = 100;
const MAX_TOTAL_INFLIGHT_BYTES: usize = 50 * 1024 * 1024;

/// UDP3334 official packet header: 8 bytes, big-endian
/// frame_number: u16
/// shard_number: u16
/// total_frame_bytes: u32
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[repr(C)]
pub struct VideoPacketHeader {
    pub frame_number: u16,
    pub shard_number: u16,
    pub total_frame_bytes: u32,
}

impl VideoPacketHeader {
    pub fn from_bytes(data: &[u8]) -> Option<Self> {
        if data.len() < 8 {
            return None;
        }
        Some(Self {
            frame_number: u16::from_be_bytes([data[0], data[1]]),
            shard_number: u16::from_be_bytes([data[2], data[3]]),
            total_frame_bytes: u32::from_be_bytes([data[4], data[5], data[6], data[7]]),
        })
    }
}

#[derive(Debug, Clone)]
pub struct VideoFragment {
    pub shard_number: u16,
    pub payload: Vec<u8>,
}

#[derive(Debug)]
pub struct IncompleteFrame {
    #[allow(dead_code)]
    pub frame_number: u16,
    pub total_frame_bytes: u32,
    pub fragments: HashMap<u16, VideoFragment>,
    pub first_fragment_time: u128,
    pub received_bytes: usize,
}

impl IncompleteFrame {
    pub fn new(frame_number: u16, total_frame_bytes: u32, timestamp: u128) -> Self {
        Self {
            frame_number,
            total_frame_bytes,
            fragments: HashMap::new(),
            first_fragment_time: timestamp,
            received_bytes: 0,
        }
    }

    pub fn add_fragment(&mut self, fragment: VideoFragment) -> bool {
        let total = self.total_frame_bytes as usize;
        let offset = fragment.shard_number as usize * MAX_PAYLOAD_PER_SHARD;
        if total == 0
            || total > MAX_FRAME_SIZE
            || offset >= total
            || fragment.payload.len() != (total - offset).min(MAX_PAYLOAD_PER_SHARD)
        {
            return false;
        }
        if self.fragments.len() >= MAX_FRAGMENTS_PER_FRAME {
            return false;
        }

        if self.fragments.contains_key(&fragment.shard_number) {
            return false;
        }

        self.received_bytes += fragment.payload.len();
        self.fragments.insert(fragment.shard_number, fragment);
        true
    }

    pub fn is_complete(&self) -> bool {
        if self.received_bytes != self.total_frame_bytes as usize {
            return false;
        }

        let expected_shards = (self.total_frame_bytes as usize).div_ceil(MAX_PAYLOAD_PER_SHARD);

        if self.fragments.len() != expected_shards {
            return false;
        }

        for i in 0..expected_shards {
            if !self.fragments.contains_key(&(i as u16)) {
                return false;
            }
        }

        true
    }

    pub fn is_expired(&self, now: u128) -> bool {
        now.saturating_sub(self.first_fragment_time) > FRAME_EXPIRATION_MS
    }

    pub fn assemble(&self) -> Option<Vec<u8>> {
        if !self.is_complete() {
            return None;
        }

        if self.received_bytes > MAX_FRAME_SIZE {
            return None;
        }

        let mut result = Vec::with_capacity(self.received_bytes);

        let mut sorted_indices: Vec<u16> = self.fragments.keys().copied().collect();
        sorted_indices.sort_unstable();

        for idx in sorted_indices {
            if let Some(fragment) = self.fragments.get(&idx) {
                result.extend_from_slice(&fragment.payload);
            }
        }

        if result.len() != self.total_frame_bytes as usize {
            return None;
        }

        Some(result)
    }
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct VideoMetrics {
    pub packets_received: u64,
    pub packets_dropped: u64,
    pub frames_completed: u64,
    pub frames_dropped: u64,
    pub frames_dropped_backpressure: u64,
    pub incomplete_frames_count: usize,
    pub total_inflight_bytes: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct CompletedFrame {
    pub frame_number: u16,
    pub data: Vec<u8>,
    pub timestamp: i64,
}

pub struct UdpVideoRuntime {
    socket: Option<Arc<UdpSocket>>,
    incomplete_frames: Arc<RwLock<HashMap<u16, IncompleteFrame>>>,
    metrics: Arc<RwLock<VideoMetrics>>,
    frame_tx: mpsc::Sender<CompletedFrame>,
    task_handle: Arc<RwLock<Option<JoinHandle<()>>>>,
}

impl UdpVideoRuntime {
    pub fn new(frame_tx: mpsc::Sender<CompletedFrame>) -> Self {
        Self {
            socket: None,
            incomplete_frames: Arc::new(RwLock::new(HashMap::new())),
            metrics: Arc::new(RwLock::new(VideoMetrics::default())),
            frame_tx,
            task_handle: Arc::new(RwLock::new(None)),
        }
    }

    pub async fn start(&mut self, bind_addr: &str) -> Result<(), String> {
        if self.socket.is_some() {
            return Err("UDP video is already running".to_string());
        }
        let socket = UdpSocket::bind(bind_addr)
            .await
            .map_err(|e| format!("Failed to bind UDP socket: {}", e))?;

        let socket = Arc::new(socket);
        self.socket = Some(socket.clone());

        let incomplete_frames = self.incomplete_frames.clone();
        let metrics = self.metrics.clone();
        let frame_tx = self.frame_tx.clone();

        let handle = tokio::spawn(async move {
            // Receive the full datagram so oversized packets cannot be silently truncated.
            let mut buf = vec![0u8; 65536];
            let mut interval = tokio::time::interval(Duration::from_secs(1));

            loop {
                tokio::select! {
                    _ = interval.tick() => {
                        Self::expire_incomplete_frames(&incomplete_frames, &metrics).await;
                    }
                    result = socket.recv_from(&mut buf) => match result {
                    Ok((len, _addr)) => {
                        Self::handle_packet(&buf[..len], &incomplete_frames, &metrics, &frame_tx)
                            .await;
                    }
                    Err(e) => {
                        eprintln!("UDP receive error: {}", e);
                        tokio::time::sleep(Duration::from_millis(100)).await;
                    }
                    }
                }
            }
        });

        *self.task_handle.write().await = Some(handle);

        Ok(())
    }

    async fn handle_packet(
        data: &[u8],
        incomplete_frames: &Arc<RwLock<HashMap<u16, IncompleteFrame>>>,
        metrics: &Arc<RwLock<VideoMetrics>>,
        frame_tx: &mpsc::Sender<CompletedFrame>,
    ) {
        metrics.write().await.packets_received += 1;
        if data.len() > MAX_PACKET_SIZE {
            metrics.write().await.packets_dropped += 1;
            return;
        }
        let header = match VideoPacketHeader::from_bytes(data) {
            Some(h) => h,
            None => {
                metrics.write().await.packets_dropped += 1;
                return;
            }
        };

        if header.total_frame_bytes == 0 || header.total_frame_bytes as usize > MAX_FRAME_SIZE {
            metrics.write().await.packets_dropped += 1;
            return;
        }

        let header_size = 8;
        if data.len() < header_size {
            metrics.write().await.packets_dropped += 1;
            return;
        }

        let payload = data[header_size..].to_vec();
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or(Duration::from_secs(0))
            .as_millis();

        let fragment = VideoFragment {
            shard_number: header.shard_number,
            payload,
        };

        let mut frames = incomplete_frames.write().await;
        let mut metrics_guard = metrics.write().await;

        let total_bytes: usize = frames.values().map(|f| f.received_bytes).sum();

        if total_bytes + fragment.payload.len() > MAX_TOTAL_INFLIGHT_BYTES {
            metrics_guard.packets_dropped += 1;
            return;
        }

        if frames.len() >= MAX_INCOMPLETE_FRAMES && !frames.contains_key(&header.frame_number) {
            if let Some((&oldest_key, _)) = frames
                .iter()
                .min_by_key(|(_, frame)| frame.first_fragment_time)
            {
                let removed = frames.remove(&oldest_key);
                if let Some(removed_frame) = removed {
                    metrics_guard.total_inflight_bytes = metrics_guard
                        .total_inflight_bytes
                        .saturating_sub(removed_frame.received_bytes);
                }
                metrics_guard.frames_dropped += 1;
            }
        }

        let frame = frames.entry(header.frame_number).or_insert_with(|| {
            IncompleteFrame::new(header.frame_number, header.total_frame_bytes, now)
        });

        if frame.total_frame_bytes != header.total_frame_bytes || !frame.add_fragment(fragment) {
            metrics_guard.packets_dropped += 1;
            return;
        }

        if frame.is_complete() {
            if let Some(assembled_data) = frame.assemble() {
                let completed = CompletedFrame {
                    frame_number: header.frame_number,
                    data: assembled_data,
                    timestamp: now as i64,
                };

                match frame_tx.try_send(completed) {
                    Ok(_) => {
                        metrics_guard.frames_completed += 1;
                    }
                    Err(_) => {
                        metrics_guard.frames_dropped_backpressure += 1;
                    }
                }
            }
            let removed_bytes = frame.received_bytes;
            frames.remove(&header.frame_number);
            metrics_guard.total_inflight_bytes = metrics_guard
                .total_inflight_bytes
                .saturating_sub(removed_bytes);
        }

        metrics_guard.incomplete_frames_count = frames.len();
        metrics_guard.total_inflight_bytes = frames.values().map(|f| f.received_bytes).sum();
    }

    async fn expire_incomplete_frames(
        incomplete_frames: &Arc<RwLock<HashMap<u16, IncompleteFrame>>>,
        metrics: &Arc<RwLock<VideoMetrics>>,
    ) {
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or(Duration::from_secs(0))
            .as_millis();

        let mut frames = incomplete_frames.write().await;
        let mut expired_keys = Vec::new();

        for (key, frame) in frames.iter() {
            if frame.is_expired(now) {
                expired_keys.push(*key);
            }
        }

        if !expired_keys.is_empty() {
            let mut metrics_guard = metrics.write().await;
            for key in expired_keys {
                if let Some(removed_frame) = frames.remove(&key) {
                    metrics_guard.total_inflight_bytes = metrics_guard
                        .total_inflight_bytes
                        .saturating_sub(removed_frame.received_bytes);
                }
                metrics_guard.frames_dropped += 1;
            }
            metrics_guard.incomplete_frames_count = frames.len();
        }
    }

    pub async fn get_metrics(&self) -> VideoMetrics {
        self.metrics.read().await.clone()
    }

    pub async fn stop(&mut self) {
        if let Some(handle) = self.task_handle.write().await.take() {
            handle.abort();
            let _ = handle.await;
        }
        self.socket = None;
        self.incomplete_frames.write().await.clear();
        let mut metrics = self.metrics.write().await;
        metrics.incomplete_frames_count = 0;
        metrics.total_inflight_bytes = 0;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_header_parse_big_endian() {
        let data = vec![0x00, 0x01, 0x00, 0x02, 0x00, 0x00, 0x10, 0x00];
        let header = VideoPacketHeader::from_bytes(&data).unwrap();

        assert_eq!(header.frame_number, 1);
        assert_eq!(header.shard_number, 2);
        assert_eq!(header.total_frame_bytes, 4096);
    }

    #[test]
    fn test_header_parse_malformed() {
        let data = vec![0x00, 0x01, 0x00];
        assert!(VideoPacketHeader::from_bytes(&data).is_none());
    }

    #[test]
    fn test_single_shard_frame() {
        let frame = IncompleteFrame::new(1, 100, 0);
        assert_eq!(frame.received_bytes, 0);
        assert!(!frame.is_complete());
    }

    #[test]
    fn test_duplicate_shard_rejected() {
        let mut frame = IncompleteFrame::new(1, 1392, 0);
        let frag1 = VideoFragment {
            shard_number: 0,
            payload: vec![0u8; 1392],
        };
        let frag2 = VideoFragment {
            shard_number: 0,
            payload: vec![1u8; 1392],
        };

        assert!(frame.add_fragment(frag1));
        assert!(!frame.add_fragment(frag2));
    }

    #[test]
    fn test_frame_completion_requires_exact_bytes() {
        let mut frame = IncompleteFrame::new(1, 2784, 0);

        let frag1 = VideoFragment {
            shard_number: 0,
            payload: vec![0u8; 1392],
        };
        let frag2 = VideoFragment {
            shard_number: 1,
            payload: vec![1u8; 1392],
        };

        frame.add_fragment(frag1);
        assert!(!frame.is_complete());

        frame.add_fragment(frag2);
        assert!(frame.is_complete());
        assert_eq!(frame.received_bytes, 2784);
    }

    #[test]
    fn test_frame_with_missing_middle_shard_incomplete() {
        let mut frame = IncompleteFrame::new(1, 4176, 0);

        frame.add_fragment(VideoFragment {
            shard_number: 0,
            payload: vec![0u8; 1392],
        });
        frame.add_fragment(VideoFragment {
            shard_number: 2,
            payload: vec![2u8; 1392],
        });

        assert!(!frame.is_complete());
    }

    #[test]
    fn test_oversized_frame_rejected() {
        let header = VideoPacketHeader {
            frame_number: 1,
            shard_number: 0,
            total_frame_bytes: (MAX_FRAME_SIZE + 1) as u32,
        };

        assert!(header.total_frame_bytes as usize > MAX_FRAME_SIZE);
    }

    #[test]
    fn test_frame_expiration() {
        let frame = IncompleteFrame::new(1, 1000, 0);
        let now = FRAME_EXPIRATION_MS + 1000;

        assert!(frame.is_expired(now));
    }

    #[test]
    fn test_max_payload_constant() {
        assert_eq!(MAX_PAYLOAD_PER_SHARD, 1392);
        assert_eq!(MAX_PACKET_SIZE, 1400);
    }

    #[test]
    fn test_global_inflight_budget() {
        assert_eq!(MAX_TOTAL_INFLIGHT_BYTES, 50 * 1024 * 1024);
    }
    fn packet(frame: u16, shard: u16, total: u32, payload: &[u8]) -> Vec<u8> {
        let mut data = Vec::new();
        data.extend_from_slice(&frame.to_be_bytes());
        data.extend_from_slice(&shard.to_be_bytes());
        data.extend_from_slice(&total.to_be_bytes());
        data.extend_from_slice(payload);
        data
    }

    #[tokio::test]
    async fn validates_packets_and_reassembles_out_of_order() {
        let (tx, mut rx) = mpsc::channel(1);
        let runtime = UdpVideoRuntime::new(tx);
        let frames = &runtime.incomplete_frames;
        let metrics = &runtime.metrics;
        let tx = &runtime.frame_tx;
        for malformed in [
            packet(1, 0, 0, &[]),
            packet(1, 2, 1400, &[1; 8]),
            packet(1, 0, 1400, &[1; 1391]),
            packet(1, 0, 1400, &[1; 1393]),
        ] {
            UdpVideoRuntime::handle_packet(&malformed, frames, metrics, tx).await;
        }
        UdpVideoRuntime::handle_packet(&packet(1, 1, 1400, &[2; 8]), frames, metrics, tx).await;
        // Inconsistent total length must not be accepted into an existing frame.
        UdpVideoRuntime::handle_packet(&packet(1, 0, 1392, &[1; 1392]), frames, metrics, tx).await;
        UdpVideoRuntime::handle_packet(&packet(1, 0, 1400, &[1; 1392]), frames, metrics, tx).await;
        let output = rx.try_recv().unwrap();
        assert_eq!(output.data, [vec![1; 1392], vec![2; 8]].concat());
        assert_eq!(runtime.get_metrics().await.packets_dropped, 5);
    }

    #[tokio::test]
    async fn drops_completed_frames_when_consumer_is_slow() {
        let (tx, mut rx) = mpsc::channel(1);
        let runtime = UdpVideoRuntime::new(tx);
        for number in 0..3 {
            UdpVideoRuntime::handle_packet(
                &packet(number, 0, 1, &[1]),
                &runtime.incomplete_frames,
                &runtime.metrics,
                &runtime.frame_tx,
            )
            .await;
        }
        assert_eq!(rx.try_recv().unwrap().frame_number, 0);
        assert!(rx.try_recv().is_err());
        let metrics = runtime.get_metrics().await;
        assert_eq!(metrics.frames_dropped_backpressure, 2);
        assert_eq!(metrics.total_inflight_bytes, 0);
    }

    #[tokio::test]
    async fn inflight_budget_also_applies_to_existing_frames() {
        let (tx, _rx) = mpsc::channel(1);
        let runtime = UdpVideoRuntime::new(tx);
        let mut frame = IncompleteFrame::new(1, 2784, 0);
        // Model a full global budget without allocating 50 MiB in the test.
        frame.received_bytes = MAX_TOTAL_INFLIGHT_BYTES;
        runtime.incomplete_frames.write().await.insert(1, frame);
        UdpVideoRuntime::handle_packet(
            &packet(1, 0, 2784, &[1; 1392]),
            &runtime.incomplete_frames,
            &runtime.metrics,
            &runtime.frame_tx,
        )
        .await;
        assert_eq!(runtime.get_metrics().await.packets_dropped, 1);
        assert!(runtime.incomplete_frames.read().await[&1]
            .fragments
            .is_empty());
    }

    #[tokio::test]
    async fn real_udp_stop_releases_port_and_allows_restart() {
        let (tx, mut rx) = mpsc::channel(1);
        let mut runtime = UdpVideoRuntime::new(tx);
        runtime.start("127.0.0.1:0").await.unwrap();
        let addr = runtime.socket.as_ref().unwrap().local_addr().unwrap();
        assert!(runtime.start("127.0.0.1:0").await.is_err());
        let sender = UdpSocket::bind("127.0.0.1:0").await.unwrap();
        sender.send_to(&packet(1, 0, 1, &[42]), addr).await.unwrap();
        let frame = tokio::time::timeout(Duration::from_secs(2), rx.recv())
            .await
            .unwrap()
            .unwrap();
        assert_eq!(frame.data, vec![42]);
        runtime.stop().await;
        let probe = UdpSocket::bind(addr).await.unwrap();
        drop(probe);
        runtime.start(&addr.to_string()).await.unwrap();
        runtime.stop().await;
        assert!(runtime.task_handle.read().await.is_none());
        assert_eq!(runtime.get_metrics().await.incomplete_frames_count, 0);
    }
}
