//! A bounded, session-scoped writer shared by MQTT housekeeping and the input
//! clock. No input FIFO: one current bitmap and accumulated relative deltas.
//! Socket writes are nonblocking. A partial write retires the entire connection;
//! retrying its suffix or replaying a command after reconnect is unsafe.
use super::control_gate::{Action, ControlRequest, ControlStatus, Gate, INPUT_TIMEOUT, KEY, TICK};
use super::{control_wire, timestamp};
use bytes::BytesMut;
use rumqttc::{Publish, QoS};
use std::collections::{HashMap, VecDeque};
use std::sync::{Arc, Condvar, Mutex, MutexGuard, OnceLock};
use std::thread::{self, Thread};
use std::time::{Duration, Instant};
use tokio::net::TcpStream;
use tokio::sync::{oneshot, Notify};

const ACK_TIMEOUT: Duration = Duration::from_secs(2);
const DRAIN_TIMEOUT: Duration = INPUT_TIMEOUT.saturating_add(TICK.saturating_mul(2));
const MAX_PENDING: usize = 16;

struct Pending {
    topic: String,
    response: oneshot::Sender<Result<(), String>>,
    since: Instant,
}

// Only receipt metadata is retained. In particular, no frame bytes or command
// payloads can be retransmitted after loss, timeout or a new clean session.
struct InputReceipt {
    id: u16,
    since: Instant,
}

pub(super) struct Channel {
    pub(super) gate: Gate,
    socket: Option<Arc<TcpStream>>,
    pending: HashMap<u16, Pending>,
    inputs: VecDeque<InputReceipt>,
    fault: Option<&'static str>,
    next_id: u16,
    closing: bool,
    closed: bool,
}
impl Channel {
    fn new(real: bool, id: u16) -> Self {
        Self {
            gate: Gate::new(real, id),
            socket: None,
            pending: HashMap::new(),
            inputs: VecDeque::with_capacity(12),
            fault: None,
            next_id: 63,
            closing: false,
            closed: false,
        }
    }
    pub(super) fn online(&self) -> bool {
        self.socket.is_some() && !self.closed
    }
    fn released(&self) -> bool {
        !self.gate.release_pending && self.inputs.is_empty()
    }
    pub(super) fn attach(&mut self, stream: Arc<TcpStream>, id: String) -> Result<(), String> {
        if self.closing || self.closed {
            return Err("连接已停止".into());
        }
        self.fault = None;
        self.socket = Some(stream);
        self.gate.connect(id);
        Ok(())
    }
    fn retire(&mut self) {
        if let Some(socket) = self.socket.take() {
            // An ordinary close may keep flushing buffered input for minutes.
            // Abort a failed stream on last drop. Bytes already delivered to
            // the peer cannot be recalled or assumed to have been executed.
            let _ = socket.set_zero_linger();
        }
        self.inputs.clear();
        self.gate.disconnect();
        self.gate.unconfirmed += self.pending.len() as u32;
        for item in self.pending.drain().map(|(_, v)| v) {
            let _ = item
                .response
                .send(Err("连接中断，代理确认未知，请检查状态".into()));
        }
    }
    fn write(&mut self, data: &[u8]) -> Result<(), String> {
        let socket = self.socket.as_ref().ok_or("控制链路未连接")?;
        if let Ok(n) = socket.try_write(data) {
            if n == data.len() {
                return Ok(());
            }
        }
        self.retire();
        Err("控制链路写入受阻，已断开，执行结果未知".into())
    }
    fn send(&mut self, topic: &str, bytes: Vec<u8>, pkid: u16) -> Result<(), String> {
        let mut publish = Publish::new(topic, QoS::AtLeastOnce, bytes);
        publish.pkid = pkid;
        let mut buffer = BytesMut::with_capacity(192);
        publish.write(&mut buffer).map_err(|_| "指令编码失败")?;
        self.write(&buffer)
    }
    fn packet_id(&mut self) -> u16 {
        // IDs 1..23 are reserved for the downlink subscriptions. Input and
        // command packets share the same ID space, including across wrap.
        loop {
            self.next_id = if self.next_id == u16::MAX {
                64
            } else {
                self.next_id + 1
            };
            if !self.pending.contains_key(&self.next_id)
                && !self.inputs.iter().any(|p| p.id == self.next_id)
            {
                return self.next_id;
            }
        }
    }
    fn command(
        &mut self,
        epoch: u32,
        serial: u32,
        topic: String,
        bytes: Vec<u8>,
        expected_dart_target: Option<u32>,
        now: Instant,
    ) -> Result<oneshot::Receiver<Result<(), String>>, String> {
        self.gate
            .check_command(epoch, serial, &topic, &bytes, expected_dart_target, now)?;
        if self.pending.len() >= MAX_PENDING || self.pending.values().any(|p| p.topic == topic) {
            return Err("代理尚未确认上一条指令，请先检查连接".into());
        }
        let pkid = self.packet_id();
        self.send(&topic, bytes.clone(), pkid)?;
        let (response, rx) = oneshot::channel();
        let since = Instant::now();
        self.gate.submitted(&topic, &bytes, since);
        self.pending.insert(
            pkid,
            Pending {
                topic,
                response,
                since,
            },
        );
        Ok(rx)
    }
    fn check_deadlines(&mut self, now: Instant) -> Result<(), &'static str> {
        // Latch the failure even if the expired PUBACK is processed before
        // the clock thread wakes. A later ACK cannot resurrect the session.
        if let Some(reason) = self.fault {
            return Err(reason);
        }
        let reason = if self
            .inputs
            .front()
            .is_some_and(|v| now.saturating_duration_since(v.since) >= INPUT_TIMEOUT)
        {
            "键鼠代理确认超时"
        } else if self
            .pending
            .values()
            .any(|v| now.saturating_duration_since(v.since) >= ACK_TIMEOUT)
        {
            "指令代理确认超时"
        } else {
            return Ok(());
        };
        self.fault = Some(reason);
        self.gate.disarm(reason);
        Err(reason)
    }
    fn ack(&mut self, id: u16, now: Instant) {
        if self.check_deadlines(now).is_err() {
            return;
        }
        if let Some(item) = self.pending.remove(&id) {
            self.gate.acknowledged += 1;
            let _ = item.response.send(Ok(()));
        } else if let Some(index) = self.inputs.iter().position(|p| p.id == id) {
            self.inputs.remove(index);
            self.gate.input_ack();
        }
    }
    fn next_in(&self, now: Instant) -> Option<Duration> {
        let next = self.gate.next_in(now);
        if let Some(input) = self.inputs.front() {
            let expiry = INPUT_TIMEOUT.saturating_sub(now.saturating_duration_since(input.since));
            // Even after the neutral frame the final receipt has a deadline.
            // Cap this sleep so a new authorized drive needn't wait 120ms.
            Some(next.unwrap_or(TICK).min(expiry))
        } else {
            next
        }
    }
    fn service(&mut self) -> Result<Option<Duration>, String> {
        let now = Instant::now();
        self.gate.watchdog(now);
        let result = self.check_deadlines(now);
        match self.gate.next_in(now) {
            Some(wait) if wait.is_zero() => {}
            // The only possible remaining packet during a fault is a single
            // rate-limited neutral, followed by immediate stream retirement.
            Some(wait) if result.is_err() => return Ok(Some(wait)),
            _ => {
                result?;
                return Ok(self.next_in(now));
            }
        }
        let payload = self.gate.packet();
        control_wire::validate(KEY, &payload, self.gate.id)?;
        let id = self.packet_id();
        self.send(KEY, payload, id)?;
        let since = Instant::now();
        self.inputs.push_back(InputReceipt { id, since });
        self.gate.written(since);
        result?;
        Ok(self.next_in(since))
    }
}
struct Shared {
    channel: Mutex<Channel>,
    driver: OnceLock<Thread>,
    idle: Condvar,
    drained: Notify,
    failed: Notify,
}

#[derive(Clone)]
pub struct ControlHandle(Arc<Shared>);

impl ControlHandle {
    pub(super) fn new(real: bool, id: u16) -> Result<Self, String> {
        let shared = Arc::new(Shared {
            channel: Mutex::new(Channel::new(real, id)),
            driver: OnceLock::new(),
            idle: Condvar::new(),
            drained: Notify::new(),
            failed: Notify::new(),
        });
        let weak = Arc::downgrade(&shared);
        // The OS sleep used by std::thread on current Windows supports high
        // resolution deadlines. Avoid timer throttling or a busy-wait in WebView2.
        let clock = thread::Builder::new()
            .name("rmuc-input-clock".into())
            .spawn(move || {
                while let Some(shared) = weak.upgrade() {
                    let ctl = Self(shared);
                    let next = {
                        let mut link = ctl.lock();
                        if link.closed {
                            break;
                        }
                        if !link.online() {
                            None
                        } else {
                            link.service().unwrap_or_else(|_| {
                                link.retire();
                                ctl.0.failed.notify_one();
                                ctl.0.drained.notify_one();
                                ctl.0.idle.notify_all();
                                None
                            })
                        }
                    };
                    drop(ctl);
                    if let Some(wait) = next {
                        thread::sleep(wait)
                    } else {
                        thread::park_timeout(Duration::from_millis(50))
                    }
                }
            })
            .map_err(|e| format!("无法启动键鼠时钟：{e}"))?;
        let _ = shared.driver.set(clock.thread().clone());
        Ok(Self(shared))
    }
    pub(super) fn lock(&self) -> MutexGuard<'_, Channel> {
        self.0.channel.lock().unwrap_or_else(|poisoned| {
            let mut link = poisoned.into_inner();
            link.retire();
            link.closed = true;
            link
        })
    }
    fn wake(&self) {
        if let Some(clock) = self.0.driver.get() {
            clock.unpark()
        }
    }
    pub(super) async fn failed(&self) {
        self.0.failed.notified().await;
    }
    pub(super) fn ack(&self, id: u16) {
        let mut link = self.lock();
        link.ack(id, Instant::now());
        if link.fault.is_some() {
            self.wake()
        }
        if !link.gate.driving && link.released() {
            self.0.idle.notify_all();
            if link.closing {
                self.0.drained.notify_one()
            }
        }
    }
    pub(super) fn retire(&self) {
        self.lock().retire();
        self.0.idle.notify_all();
        self.0.drained.notify_one();
    }
    pub(super) fn raw(&self, data: &[u8]) -> Result<(), String> {
        self.lock().write(data)
    }
    pub fn interrupt(&self, reason: &'static str, wait: bool) {
        let mut link = self.lock();
        link.gate.disarm(reason);
        self.wake();
        // Closing the native window can tear down the runtime immediately.
        // Also wait for the final PUBACK here. Focus loss stays nonblocking.
        if wait && !link.released() {
            let _result = self
                .0
                .idle
                .wait_timeout_while(link, DRAIN_TIMEOUT, |v| v.online() && !v.released());
        }
    }
    // Keep the reader alive while requesting the last neutral. A bounded
    // asynchronous wait also works on a single-threaded Tokio runtime.
    pub(super) async fn drain(&self) {
        {
            let mut link = self.lock();
            link.closing = true;
            link.gate.disarm("主动断开");
            self.wake();
        }
        let _ = tokio::time::timeout(DRAIN_TIMEOUT, async {
            loop {
                {
                    let link = self.lock();
                    if !link.online() || link.released() {
                        break;
                    }
                }
                self.0.drained.notified().await;
            }
        })
        .await;
    }
    pub(super) fn shutdown(&self) {
        let mut link = self.lock();
        if link.online()
            && link.fault.is_none()
            && link.released()
            && link.pending.is_empty()
            && link.write(&[0xe0, 0]).is_ok()
        {
            // A clean MQTT DISCONNECT needs a normal TCP FIN, not an RST.
            link.socket = None;
        }
        link.closed = true;
        link.retire();
        self.wake();
        self.0.idle.notify_all();
    }
    pub async fn request(&self, request: ControlRequest) -> Result<ControlStatus, String> {
        let receiver = {
            let mut channel = self.lock();
            if !channel.online()
                || channel.closing
                || channel.gate.connection_id != request.connection_id
            {
                return Err("连接已切换，旧请求失效".into());
            }
            channel.gate.preflight(&request.action)?;
            let now = Instant::now();
            if let Err(reason) = channel.check_deadlines(now) {
                self.wake();
                return Err(reason.into());
            }
            let age = match request.action {
                Action::Disarm | Action::Stop { .. } => 0,
                _ => timestamp().abs_diff(request.sent_at),
            };
            let stale = match request.action {
                Action::Input { .. } | Action::Start { .. } => age > 90,
                _ => age > 400,
            };
            if stale {
                if matches!(request.action, Action::Status { .. }) {
                    return Err("状态查询已过期".into());
                }
                channel.gate.disarm("操作台请求超时");
                self.wake();
                return Err("操作已过期，已撤销接管".into());
            }
            match request.action {
                Action::Command {
                    epoch,
                    serial,
                    topic,
                    payload,
                    expected_dart_target,
                } => {
                    let ack =
                        channel.command(epoch, serial, topic, payload, expected_dart_target, now);
                    if !channel.online() {
                        self.0.failed.notify_one()
                    }
                    ack?
                }
                action => {
                    let res = channel.gate.apply(action, now, Duration::from_millis(age));
                    if channel.gate.release_pending
                        || channel.gate.next_in(now) == Some(Duration::ZERO)
                    {
                        self.wake()
                    }
                    res?;
                    return Ok(channel.gate.status(now));
                }
            }
        };
        receiver
            .await
            .map_err(|_| "代理确认服务已中断，执行结果未知")??;
        let mut link = self.lock();
        if link.gate.connection_id != request.connection_id {
            return Err("已收到代理确认，随后连接中断，请检查执行状态".into());
        }
        Ok(link.gate.status(Instant::now()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn command(
        channel: &mut Channel,
        id: u16,
        since: Instant,
    ) -> oneshot::Receiver<Result<(), String>> {
        let (response, rx) = oneshot::channel();
        channel.pending.insert(
            id,
            Pending {
                topic: "CustomControl".into(),
                response,
                since,
            },
        );
        rx
    }

    #[test]
    fn command_ack_received_at_or_after_deadline_cannot_win_a_timer_race() {
        for delay in [
            ACK_TIMEOUT - Duration::from_nanos(1),
            ACK_TIMEOUT,
            ACK_TIMEOUT + TICK,
        ] {
            let mut channel = Channel::new(false, 3);
            let now = Instant::now();
            let mut response = command(&mut channel, 64, now);
            channel.ack(64, now + delay);
            let late = delay >= ACK_TIMEOUT;
            assert_eq!(channel.fault.is_some(), late);
            assert_eq!(channel.gate.acknowledged, u32::from(!late));
            channel.retire();
            assert_eq!(response.try_recv().unwrap().is_err(), late);
            assert_eq!(channel.gate.unconfirmed, u32::from(late));
        }
    }

    #[test]
    fn input_ack_at_deadline_latches_failure_even_if_other_receipts_are_current() {
        let now = Instant::now();
        let mut channel = Channel::new(false, 3);
        for (id, since) in [(64, now), (65, now + TICK), (66, now + TICK * 2)] {
            channel.inputs.push_back(InputReceipt { id, since });
            channel.gate.written(since);
        }
        channel.ack(66, now + TICK * 3);
        channel.ack(66, now + TICK * 4);
        channel.ack(9999, now + TICK * 5);
        assert_eq!(channel.inputs.len(), 2);
        assert!(channel.fault.is_none());
        channel.ack(64, now + INPUT_TIMEOUT);
        channel.ack(65, now + INPUT_TIMEOUT);
        assert_eq!(channel.fault, Some("键鼠代理确认超时"));
        assert_eq!(channel.inputs.len(), 2);
        channel.retire();
        let status = serde_json::to_value(channel.gate.status(now + INPUT_TIMEOUT)).unwrap();
        assert_eq!(status["frames"], 3);
        assert_eq!(status["inputAcked"], 1);
        assert_eq!(status["pendingInputs"], 0);
        assert_eq!(status["unconfirmed"], 0);
    }

    #[test]
    fn packet_ids_wrap_without_reusing_pending_commands_inputs_or_subscriptions() {
        let now = Instant::now();
        let mut channel = Channel::new(false, 3);
        let _pending = command(&mut channel, 64, now);
        channel
            .inputs
            .push_back(InputReceipt { id: 65, since: now });
        channel.next_id = u16::MAX - 1;
        assert_eq!(channel.packet_id(), u16::MAX);
        assert_eq!(channel.packet_id(), 66);
        assert_eq!(channel.packet_id(), 67);
    }
}
