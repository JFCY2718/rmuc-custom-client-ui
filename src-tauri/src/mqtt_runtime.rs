mod control_gate;
#[cfg(test)]
mod control_integration;
mod control_link;
mod control_sender;
mod control_wire;
pub use control_gate::{ControlRequest, ControlStatus};
pub use control_sender::ControlHandle;
use rumqttc::{
    AsyncClient, Event, EventLoop, MqttOptions, Outgoing, Packet, Publish, QoS, SubAck,
    SubscribeReasonCode,
};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, VecDeque};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::{mpsc, Mutex, RwLock};
use tokio::task::JoinHandle;

// The peer is one cable away, so a long wait only costs match time. About ten minutes in all.
const MAX_RECONNECT_ATTEMPTS: u32 = 300;
const MIN_RECONNECT_DELAY_MS: u64 = 1000;
const MAX_RECONNECT_DELAY_MS: u64 = 2000;
const MAX_INBOUND_PAYLOAD_SIZE: usize = 1024 * 1024; // 1MB per message
static CONNECTION_SEQUENCE: AtomicU64 = AtomicU64::new(1);

fn timestamp() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

#[derive(Default)]
struct Subscriptions {
    desired: BTreeSet<String>,
    // rumqttc assigns packet IDs after enqueueing. Keep first subscriptions and
    // reconnect replays in the exact order accepted by its request channel.
    queued: VecDeque<String>,
}

impl Subscriptions {
    fn begin_session(&mut self) -> VecDeque<String> {
        self.queued.clear();
        self.desired.iter().cloned().collect()
    }

    fn enqueue(&mut self, client: &AsyncClient, topic: &str) -> Result<(), String> {
        client
            .try_subscribe(topic, QoS::AtLeastOnce)
            .map_err(|e| format!("Subscribe failed: {e}"))?;
        self.queued.push_back(topic.to_owned());
        Ok(())
    }

    fn replay(&mut self, client: &AsyncClient, pending: &mut VecDeque<String>) {
        while let Some(topic) = pending.front() {
            if self.enqueue(client, topic).is_err() {
                break;
            }
            pending.pop_front();
        }
    }
}

#[derive(Default)]
struct SessionDiagnostics {
    awaiting_ack: VecDeque<(u16, String)>,
    rejected: BTreeSet<String>,
    retained: u64,
}

impl SessionDiagnostics {
    fn sent(&mut self, pkid: u16, subscriptions: &mut Subscriptions) {
        if let Some(topic) = subscriptions.queued.pop_front() {
            self.awaiting_ack.push_back((pkid, topic));
        }
    }

    // Each request here contains one topic. Match by packet ID even if the
    // broker grants a lower QoS or returns acknowledgments out of order.
    fn suback(&mut self, ack: SubAck) -> bool {
        let Some(index) = self.awaiting_ack.iter().position(|(id, _)| *id == ack.pkid) else {
            return false;
        };
        let (_, topic) = self
            .awaiting_ack
            .remove(index)
            .expect("matched pending SUBACK");
        if ack.return_codes.contains(&SubscribeReasonCode::Failure) {
            self.rejected.insert(topic)
        } else {
            self.rejected.remove(&topic)
        }
    }

    fn warning(&self) -> Option<String> {
        let mut warnings = Vec::new();
        if !self.rejected.is_empty() {
            let topics = self
                .rejected
                .iter()
                .take(3)
                .cloned()
                .collect::<Vec<_>>()
                .join("、");
            let more = if self.rejected.len() > 3 { "…" } else { "" };
            warnings.push(format!(
                "MQTT 订阅被拒绝 · {} 项（{topics}{more}）",
                self.rejected.len()
            ));
        }
        if self.retained != 0 {
            warnings.push(format!("已忽略 {} 条保留消息", self.retained));
        }
        (!warnings.is_empty()).then(|| warnings.join(" · "))
    }

    async fn forward(
        &mut self,
        publish: Publish,
        state: &RwLock<ConnectionState>,
        tx: &mpsc::Sender<InboundMessage>,
    ) {
        // MQTT 3.1.1 sets RETAIN on stored messages replayed upon subscription.
        // Their original time and robot are unknown, so never timestamp them as live.
        if publish.retain || publish.payload.len() > MAX_INBOUND_PAYLOAD_SIZE {
            let mut current = state.write().await;
            current.dropped_inbound += 1;
            if publish.retain && current.connected {
                self.retained += 1;
                current.last_error = self.warning();
            }
            return;
        }
        let current = state.read().await;
        let Some(connection_id) = current.connection_id.clone().filter(|_| current.connected)
        else {
            return;
        };
        drop(current);
        let msg = InboundMessage {
            topic: publish.topic,
            payload: publish.payload.to_vec(),
            timestamp: timestamp(),
            connection_id,
        };
        if tx.try_send(msg).is_err() {
            state.write().await.dropped_inbound += 1;
        }
    }
}

fn discard_stale_requests(event_loop: &mut EventLoop) -> u64 {
    event_loop.clean();
    event_loop.pending.clear();
    // A failed ACK flush can leave a batch of incoming events queued. In
    // rumqttc 0.24 clean() leaves those and a colliding QoS publish intact.
    let dropped = event_loop
        .state
        .events
        .iter()
        .filter(|event| matches!(event, Event::Incoming(Packet::Publish(_))))
        .count() as u64;
    event_loop.state.events.clear();
    event_loop.state.collision = None;
    dropped
}

#[cfg(test)]
const INBOUND_CHANNEL_CAPACITY: usize = 500;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ConnectionProfile {
    Mock,
    Simulator,
    Lab,
    Official,
    Competition,
    Rehearsal,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MqttConfig {
    pub profile: ConnectionProfile,
    pub broker_host: String,
    pub broker_port: u16,
    pub client_id: String,
    pub username: Option<String>,
    pub password: Option<String>,
    pub keep_alive: u64,
}

impl Default for MqttConfig {
    fn default() -> Self {
        Self {
            profile: ConnectionProfile::Simulator,
            broker_host: "127.0.0.1".to_string(),
            broker_port: 1883,
            client_id: "rmuc_client_dev".to_string(),
            username: None,
            password: None,
            keep_alive: 60,
        }
    }
}

impl MqttConfig {
    pub fn validate_transport(&self) -> Result<(), String> {
        match self.profile {
            ConnectionProfile::Official => {
                return Err("Official profile requires explicit authorization".into())
            }
            ConnectionProfile::Mock => return Err("Mock profile has no MQTT transport".into()),
            ConnectionProfile::Simulator => {
                if !matches!(self.broker_host.as_str(), "127.0.0.1" | "localhost" | "::1") {
                    return Err("Simulator profile requires localhost broker".into());
                }
            }
            ConnectionProfile::Competition | ConnectionProfile::Rehearsal => {
                if !matches!(
                    self.client_id.as_str(),
                    "1" | "3" | "4" | "6" | "7" | "101" | "103" | "104" | "106" | "107"
                ) || self.username.is_some()
                    || self.password.is_some()
                {
                    return Err("比赛连接要求合法的 2027 数字身份，不接受额外凭据".into());
                }
                if matches!(self.profile, ConnectionProfile::Competition) {
                    if self.broker_host != "192.168.12.1" || self.broker_port != 3333 {
                        return Err("比赛终端仅允许直连 192.168.12.1:3333".into());
                    }
                } else if self.broker_host != "127.0.0.1" {
                    return Err("比赛演练仅能使用本机 127.0.0.1".into());
                }
            }
            ConnectionProfile::Lab => {
                let valid_id = matches!(
                    self.client_id.as_str(),
                    "1" | "2"
                        | "3"
                        | "4"
                        | "5"
                        | "6"
                        | "7"
                        | "101"
                        | "102"
                        | "103"
                        | "104"
                        | "105"
                        | "106"
                        | "107"
                );
                if self.broker_host != "192.168.12.1" || self.broker_port != 3333 || !valid_id {
                    return Err(
                        "裁判系统只读连接要求 192.168.12.1:3333，机器人 ID 为 1–7 或 101–107"
                            .into(),
                    );
                }
            }
        }
        if self.client_id.trim().is_empty()
            || self.broker_port == 0
            || !(5..=3600).contains(&self.keep_alive)
        {
            return Err("Invalid MQTT client ID, port or keep-alive".into());
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct ConnectionState {
    pub connected: bool,
    pub last_connect_time: Option<i64>,
    pub last_disconnect_time: Option<i64>,
    pub reconnect_count: u32,
    pub profile: ConnectionProfile,
    pub dropped_inbound: u64,
    /// Changes on every CONNACK, including automatic reconnections. String keeps u64 exact in JS.
    pub connection_id: Option<String>,
    pub retry_attempt: u32,
    pub reconnect_exhausted: bool,
    pub last_error: Option<String>,
}

impl Default for ConnectionState {
    fn default() -> Self {
        Self {
            connected: false,
            last_connect_time: None,
            last_disconnect_time: None,
            reconnect_count: 0,
            profile: ConnectionProfile::Mock,
            dropped_inbound: 0,
            connection_id: None,
            retry_attempt: 0,
            reconnect_exhausted: false,
            last_error: None,
        }
    }
}

impl ConnectionState {
    fn connack(&mut self, now: i64) {
        if self.last_connect_time.is_some() {
            self.reconnect_count = self.reconnect_count.saturating_add(1);
        }
        self.connected = true;
        self.last_connect_time = Some(now);
        self.connection_id = Some(
            CONNECTION_SEQUENCE
                .fetch_add(1, Ordering::Relaxed)
                .to_string(),
        );
        self.retry_attempt = 0;
        self.reconnect_exhausted = false;
        self.last_error = None;
    }

    fn disconnected(&mut self, now: i64) {
        if self.connected || self.last_disconnect_time.is_none() {
            self.last_disconnect_time = Some(now);
        }
        self.connected = false;
    }

    fn failed(&mut self, attempt: u32, now: i64, error: String) {
        self.disconnected(now);
        self.retry_attempt = attempt.min(MAX_RECONNECT_ATTEMPTS);
        self.reconnect_exhausted = attempt > MAX_RECONNECT_ATTEMPTS;
        self.last_error = Some(error);
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct InboundMessage {
    pub topic: String,
    pub payload: Vec<u8>,
    pub timestamp: i64,
    pub connection_id: String,
}

pub struct MqttRuntime {
    competition: Option<control_link::Link>,
    client: Option<AsyncClient>,
    event_loop: Arc<Mutex<Option<EventLoop>>>,
    state: Arc<RwLock<ConnectionState>>,
    inbound_tx: mpsc::Sender<InboundMessage>,
    task_handle: Arc<Mutex<Option<JoinHandle<()>>>>,
    shutdown_flag: Arc<RwLock<bool>>,
    subscriptions: Arc<RwLock<Subscriptions>>,
}

impl MqttRuntime {
    pub fn new(inbound_tx: mpsc::Sender<InboundMessage>) -> Self {
        Self {
            competition: None,
            client: None,
            event_loop: Arc::new(Mutex::new(None)),
            state: Arc::new(RwLock::new(ConnectionState::default())),
            inbound_tx,
            task_handle: Arc::new(Mutex::new(None)),
            shutdown_flag: Arc::new(RwLock::new(false)),
            subscriptions: Arc::new(RwLock::new(Subscriptions::default())),
        }
    }

    pub async fn connect(&mut self, config: MqttConfig) -> Result<(), String> {
        config.validate_transport()?;
        if self.client.is_some() || self.competition.is_some() {
            return Err("MQTT session already exists; disconnect first".into());
        }
        if matches!(
            config.profile,
            ConnectionProfile::Competition | ConnectionProfile::Rehearsal
        ) {
            *self.state.write().await = ConnectionState {
                profile: config.profile.clone(),
                ..ConnectionState::default()
            };
            self.competition = Some(control_link::Link::start(
                config,
                self.state.clone(),
                self.inbound_tx.clone(),
            )?);
            return Ok(());
        }
        let mut mqtt_options = MqttOptions::new(
            config.client_id.clone(),
            config.broker_host.clone(),
            config.broker_port,
        );
        mqtt_options.set_keep_alive(Duration::from_secs(config.keep_alive));
        mqtt_options.set_max_packet_size(MAX_INBOUND_PAYLOAD_SIZE, MAX_INBOUND_PAYLOAD_SIZE);

        if let (Some(username), Some(password)) = (config.username.clone(), config.password.clone())
        {
            mqtt_options.set_credentials(username, password);
        }

        let (client, event_loop) = AsyncClient::new(mqtt_options, 100);

        self.client = Some(client);
        *self.event_loop.lock().await = Some(event_loop);

        let mut state = self.state.write().await;
        *state = ConnectionState {
            profile: config.profile,
            ..ConnectionState::default()
        };
        drop(state);

        *self.shutdown_flag.write().await = false;

        self.start_event_loop().await;

        Ok(())
    }

    async fn start_event_loop(&mut self) {
        let event_loop_arc = self.event_loop.clone();
        let state_arc = self.state.clone();
        let inbound_tx = self.inbound_tx.clone();
        let shutdown_flag = self.shutdown_flag.clone();
        let subscriptions = self.subscriptions.clone();
        let client = self
            .client
            .clone()
            .expect("client created before event loop");

        let handle = tokio::spawn(async move {
            let mut retry_attempt = 0u32;
            let mut resubscribe = VecDeque::<String>::new();
            let mut diagnostics = SessionDiagnostics::default();
            loop {
                if *shutdown_flag.read().await {
                    break;
                }
                // Non-blocking replay, retaining overflow until polling frees request capacity.
                if !resubscribe.is_empty() {
                    subscriptions
                        .write()
                        .await
                        .replay(&client, &mut resubscribe);
                }
                let mut guard = event_loop_arc.lock().await;
                let Some(event_loop) = guard.as_mut() else {
                    break;
                };
                match event_loop.poll().await {
                    Ok(Event::Incoming(Packet::ConnAck(_))) => {
                        retry_attempt = 0;
                        diagnostics = SessionDiagnostics::default();
                        // Snapshot desired topics and expose the connection together.
                        // A concurrent request joins this replay or enqueues directly.
                        let mut topics = subscriptions.write().await;
                        let mut state = state_arc.write().await;
                        if !*shutdown_flag.read().await {
                            resubscribe = topics.begin_session();
                            state.connack(timestamp());
                        }
                    }
                    Ok(Event::Outgoing(Outgoing::Subscribe(pkid))) => {
                        let mut topics = subscriptions.write().await;
                        diagnostics.sent(pkid, &mut topics);
                    }
                    Ok(Event::Incoming(Packet::SubAck(ack))) => {
                        if diagnostics.suback(ack) {
                            state_arc.write().await.last_error = diagnostics.warning();
                        }
                    }
                    Ok(Event::Incoming(Packet::Publish(publish))) => {
                        diagnostics.forward(publish, &state_arc, &inbound_tx).await;
                    }
                    Ok(Event::Incoming(Packet::Disconnect)) => {
                        let mut state = state_arc.write().await;
                        state.disconnected(timestamp());
                        resubscribe.clear();
                        // Never replay stale controls on the next clean session.
                        state.dropped_inbound += discard_stale_requests(event_loop);
                    }
                    Err(error) => {
                        if *shutdown_flag.read().await {
                            break;
                        }
                        retry_attempt += 1;
                        {
                            let mut state = state_arc.write().await;
                            state.failed(retry_attempt, timestamp(), error.to_string());
                            state.dropped_inbound += discard_stale_requests(event_loop);
                        }
                        resubscribe.clear();
                        if retry_attempt > MAX_RECONNECT_ATTEMPTS {
                            break;
                        }
                        let delay_ms = MIN_RECONNECT_DELAY_MS
                            .saturating_mul(2u64.saturating_pow(retry_attempt.saturating_sub(1)))
                            .min(MAX_RECONNECT_DELAY_MS);
                        drop(guard);
                        tokio::time::sleep(Duration::from_millis(delay_ms)).await;
                    }
                    _ => {}
                }
            }
        });
        *self.task_handle.lock().await = Some(handle);
    }

    pub fn control(&self) -> Option<ControlHandle> {
        self.competition.as_ref().map(|link| link.control.clone())
    }
    pub async fn subscribe(&self, topic: &str) -> Result<(), String> {
        if let Some(link) = &self.competition {
            return link.subscribe(topic);
        }
        if let Some(client) = &self.client {
            let mut topics = self.subscriptions.write().await;
            if topics.desired.contains(topic) {
                return Ok(());
            }
            let state = self.state.read().await;
            if state.connected {
                topics.enqueue(client, topic)?;
            } else if state.last_connect_time.is_none()
                || state.reconnect_exhausted
                || *self.shutdown_flag.read().await
            {
                return Err("MQTT not connected".into());
            }
            // If the connection was lost mid-subscription, wait for the next
            // CONNACK rather than enqueue a request on the retired transport.
            topics.desired.insert(topic.to_owned());
            Ok(())
        } else {
            Err("Not connected".to_string())
        }
    }

    pub async fn publish(&self, topic: &str, payload: Vec<u8>) -> Result<(), String> {
        let state = self.state.read().await;
        match state.profile {
            ConnectionProfile::Rehearsal | ConnectionProfile::Competition => {
                return Err("比赛上行必须使用已接管的控制通道".into());
            }
            ConnectionProfile::Lab | ConnectionProfile::Official => {
                return Err("裁判系统当前为只读接入，不发送控制指令".into());
            }
            _ => {}
        }
        if *self.shutdown_flag.read().await {
            return Err("Client is shut down".to_string());
        }

        if !state.connected {
            return Err("Not connected; command not queued".to_string());
        }
        if let Some(client) = &self.client {
            client
                .try_publish(topic, QoS::AtLeastOnce, false, payload)
                .map_err(|e| format!("Publish failed: {}", e))?;
            Ok(())
        } else {
            Err("Not connected".to_string())
        }
    }

    pub async fn get_state(&self) -> ConnectionState {
        self.state.read().await.clone()
    }

    pub async fn disconnect(&mut self) -> Result<(), String> {
        if let Some(link) = self.competition.take() {
            link.stop().await;
        }
        *self.shutdown_flag.write().await = true;
        {
            let mut state = self.state.write().await;
            state.disconnected(timestamp());
            state.connection_id = None;
            state.retry_attempt = 0;
            state.reconnect_exhausted = false;
        }

        if let Some(client) = &self.client {
            let _ = tokio::time::timeout(Duration::from_millis(200), client.disconnect()).await;
        }

        if let Some(handle) = self.task_handle.lock().await.take() {
            handle.abort();
            let _ = handle.await;
        }

        *self.event_loop.lock().await = None;
        self.client = None;
        *self.subscriptions.write().await = Subscriptions::default();

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn successful_reconnections_accumulate_and_native_ids_change() {
        let mut state = ConnectionState::default();
        state.connack(100);
        let first_id = state.connection_id.clone();
        assert_eq!(state.reconnect_count, 0);
        state.failed(1, 200, "network reset".into());
        state.failed(2, 300, "still unavailable".into());
        assert_eq!(state.last_disconnect_time, Some(200));
        assert_eq!(state.retry_attempt, 2);
        state.connack(400);
        assert_ne!(state.connection_id, first_id);
        assert_eq!(state.reconnect_count, 1);
        assert_eq!(state.retry_attempt, 0);
        assert!(state.last_error.is_none());
        state.failed(1, 500, "again".into());
        state.connack(600);
        assert_eq!(state.reconnect_count, 2);
        assert_eq!(state.last_disconnect_time, Some(500));
    }

    #[test]
    fn retries_are_not_counted_as_successes_and_exhaustion_is_explicit() {
        let mut state = ConnectionState::default();
        for attempt in 1..=MAX_RECONNECT_ATTEMPTS {
            state.failed(attempt, 100, "unavailable".into());
            assert!(!state.reconnect_exhausted);
            assert!(!state.connected);
            assert_eq!(state.reconnect_count, 0);
        }
        state.failed(MAX_RECONNECT_ATTEMPTS + 1, 200, "exhausted".into());
        assert!(state.reconnect_exhausted);
        assert_eq!(state.retry_attempt, MAX_RECONNECT_ATTEMPTS);
        assert_eq!(state.last_disconnect_time, Some(100));
        let mut recovered = ConnectionState::default();
        recovered.failed(2, 100, "initial failure".into());
        recovered.connack(300);
        assert_eq!(recovered.reconnect_count, 0);
    }

    #[tokio::test]
    async fn subscription_overflow_is_replayed_without_blocking_the_event_loop() {
        let (client, mut events) = AsyncClient::new(MqttOptions::new("test", "127.0.0.1", 1883), 2);
        let mut pending: VecDeque<String> = (0..5).map(|n| format!("topic{n}")).collect();
        let mut topics = Subscriptions::default();
        topics.replay(&client, &mut pending);
        assert_eq!(pending.len(), 3);
        assert_eq!(topics.queued.len(), 2);
        events.clean();
        assert_eq!(events.pending.len(), 2);
        topics.replay(&client, &mut pending);
        assert_eq!(pending.len(), 1);
        events.clean();
        topics.replay(&client, &mut pending);
        assert!(pending.is_empty());
        events.clean();
        assert_eq!(events.pending.len(), 5);
        let mut diagnostics = SessionDiagnostics::default();
        for pkid in 1..=5 {
            diagnostics.sent(pkid, &mut topics);
        }
        assert!(topics.queued.is_empty());
        assert!(diagnostics.suback(SubAck::new(3, vec![SubscribeReasonCode::Failure])));
        assert_eq!(diagnostics.rejected.first().unwrap(), "topic2");
    }

    #[tokio::test]
    async fn rejected_subscriptions_identify_topics_without_disabling_other_downlinks() {
        use SubscribeReasonCode::{Failure, Success};
        let (tx, mut rx) = mpsc::channel(1);
        let mut runtime = MqttRuntime::new(tx);
        let (client, _events) = AsyncClient::new(MqttOptions::new("test", "127.0.0.1", 1883), 5);
        runtime.client = Some(client);
        runtime.state.write().await.connack(10);
        for topic in ["GameStatus", "Event", "Event", "Buff"] {
            runtime.subscribe(topic).await.unwrap();
        }
        let mut diagnostics = SessionDiagnostics::default();
        {
            let mut topics = runtime.subscriptions.write().await;
            assert_eq!(topics.queued.len(), 3);
            for pkid in [9, 11, 12] {
                diagnostics.sent(pkid, &mut topics);
            }
            assert!(topics.queued.is_empty());
        }
        assert!(!diagnostics.suback(SubAck::new(99, vec![Failure])));
        assert!(diagnostics.suback(SubAck::new(11, vec![Failure])));
        assert!(!diagnostics.suback(SubAck::new(9, vec![Success(QoS::AtMostOnce)])));
        assert!(!diagnostics.suback(SubAck::new(11, vec![Failure])));
        assert!(diagnostics.suback(SubAck::new(12, vec![Failure])));
        assert!(diagnostics.awaiting_ack.is_empty());
        let warning = diagnostics.warning().unwrap();
        assert!(warning.contains("2 项") && warning.contains("Buff") && warning.contains("Event"));
        assert!(!warning.contains("GameStatus"));
        assert_eq!(runtime.subscriptions.read().await.desired.len(), 3);
        diagnostics
            .forward(
                Publish::new("GameStatus", QoS::AtMostOnce, vec![8, 1]),
                &runtime.state,
                &runtime.inbound_tx,
            )
            .await;
        assert_eq!(rx.try_recv().unwrap().topic, "GameStatus");
        assert!(runtime.get_state().await.connected);
    }

    #[tokio::test]
    async fn a_subscription_added_during_reconnect_is_replayed_once_on_the_next_session() {
        let (tx, _rx) = mpsc::channel(1);
        let mut runtime = MqttRuntime::new(tx);
        let (client, mut events) = AsyncClient::new(MqttOptions::new("test", "127.0.0.1", 1883), 5);
        runtime.client = Some(client.clone());
        runtime.state.write().await.connack(10);
        runtime.subscribe("GameStatus").await.unwrap();
        runtime
            .state
            .write()
            .await
            .failed(1, 20, "disconnect".into());
        discard_stale_requests(&mut events);
        runtime.subscribe("Event").await.unwrap();
        runtime.subscribe("Event").await.unwrap();
        events.clean();
        assert!(events.pending.is_empty());
        let mut topics = runtime.subscriptions.write().await;
        let mut pending = topics.begin_session();
        assert!(topics.queued.is_empty());
        assert_eq!(pending.len(), 2);
        topics.replay(&client, &mut pending);
        assert!(pending.is_empty());
        events.clean();
        assert_eq!(events.pending.len(), 2);
        assert_eq!(topics.queued, ["Event", "GameStatus"]);
    }

    #[tokio::test]
    async fn retained_packets_cannot_appear_live_or_displace_subscription_diagnostics() {
        let (tx, mut rx) = mpsc::channel(1);
        let state = RwLock::new(ConnectionState::default());
        state.write().await.connack(10);
        let mut diagnostics = SessionDiagnostics::default();
        diagnostics.rejected.insert("RuneStatusSync".into());
        for topic in ["Event", "CustomByteBlock", "SentryCtrlResult"] {
            let mut old = Publish::new(topic, QoS::AtLeastOnce, vec![8, 11]);
            old.retain = true;
            diagnostics.forward(old, &state, &tx).await;
        }
        assert!(rx.try_recv().is_err());
        let warning = state.read().await.last_error.clone().unwrap();
        assert!(warning.contains("RuneStatusSync") && warning.contains("已忽略 3 条保留消息"));
        assert_eq!(state.read().await.dropped_inbound, 3);
        let live = Publish::new("Event", QoS::AtLeastOnce, vec![8, 10]);
        diagnostics.forward(live.clone(), &state, &tx).await;
        diagnostics.forward(live, &state, &tx).await;
        let packet = rx.try_recv().unwrap();
        assert_eq!(packet.payload, vec![8, 10]);
        assert_eq!(Some(packet.connection_id), state.read().await.connection_id);
        let mut current = state.write().await;
        assert_eq!(current.dropped_inbound, 4);
        current.connack(20);
        assert!(current.last_error.is_none());
        assert_eq!(current.dropped_inbound, 4);
    }

    #[tokio::test]
    async fn lost_connection_does_not_retag_buffered_events_or_retry_a_colliding_publish() {
        let (_client, mut events) =
            AsyncClient::new(MqttOptions::new("test", "127.0.0.1", 1883), 2);
        let received = Publish::new("Event", QoS::AtLeastOnce, vec![8, 11]);
        events
            .state
            .events
            .push_back(Event::Incoming(Packet::Publish(received)));
        events
            .state
            .events
            .push_back(Event::Incoming(Packet::SubAck(SubAck::new(
                7,
                vec![SubscribeReasonCode::Failure],
            ))));
        events
            .state
            .events
            .push_back(Event::Outgoing(Outgoing::Subscribe(8)));
        events.state.collision = Some(Publish::new("CustomControl", QoS::AtLeastOnce, vec![1]));
        assert_eq!(discard_stale_requests(&mut events), 1);
        assert!(events.state.events.is_empty());
        assert!(events.state.collision.is_none());
        assert_eq!(discard_stale_requests(&mut events), 0);
    }

    #[tokio::test]
    async fn lost_connection_discards_queued_controls_and_failed_subscriptions_can_retry() {
        let (client, mut events) = AsyncClient::new(MqttOptions::new("test", "127.0.0.1", 1883), 5);
        client
            .try_publish("SentryCtrlCommand", QoS::AtLeastOnce, false, vec![8, 8])
            .unwrap();
        events.clean();
        assert_eq!(events.pending.len(), 1);
        discard_stale_requests(&mut events);
        assert!(events.pending.is_empty());
        drop(events);
        let (tx, _rx) = mpsc::channel(5);
        let mut runtime = MqttRuntime::new(tx);
        runtime.client = Some(client);
        runtime.state.write().await.connack(10);
        assert!(runtime.subscribe("GameStatus").await.is_err());
        assert!(runtime.subscriptions.read().await.desired.is_empty());
        assert!(runtime.subscriptions.read().await.queued.is_empty());
        assert!(runtime.subscribe("GameStatus").await.is_err());
    }

    #[tokio::test]
    async fn manual_disconnect_has_a_timestamp_and_clears_retry_status() {
        let (tx, _rx) = mpsc::channel(5);
        let mut runtime = MqttRuntime::new(tx);
        runtime.state.write().await.connack(1);
        runtime.disconnect().await.unwrap();
        let state = runtime.get_state().await;
        assert!(!state.connected);
        assert!(state.last_disconnect_time.is_some());
        assert!(state.connection_id.is_none());
        assert_eq!(state.retry_attempt, 0);
    }

    #[test]
    fn lab_requires_exact_endpoint_and_robot_identity() {
        let mut config = MqttConfig {
            profile: ConnectionProfile::Lab,
            broker_host: "192.168.12.1".into(),
            broker_port: 3333,
            client_id: "107".into(),
            ..Default::default()
        };
        assert!(config.validate_transport().is_ok());
        for id in ["rmuc-client-lab", "0", "8", "100", "108", "01", ""] {
            config.client_id = id.into();
            assert!(config.validate_transport().is_err());
        }
        config.client_id = "1".into();
        config.broker_host = "127.0.0.1".into();
        assert!(config.validate_transport().is_err());
        config.broker_host = "192.168.12.1".into();
        config.broker_port = 1883;
        assert!(config.validate_transport().is_err());
        config.profile = ConnectionProfile::Simulator;
        assert!(config.validate_transport().is_err());
        config.profile = ConnectionProfile::Mock;
        assert!(config.validate_transport().is_err());
    }

    #[tokio::test]
    async fn lab_cannot_publish_even_when_connected() {
        let (tx, _rx) = mpsc::channel(5);
        let mut runtime = MqttRuntime::new(tx);
        let (client, mut events) = AsyncClient::new(MqttOptions::new("1", "127.0.0.1", 1883), 10);
        runtime.client = Some(client);
        {
            let mut state = runtime.state.write().await;
            state.profile = ConnectionProfile::Lab;
            state.connected = true;
        }
        assert!(runtime
            .publish("SentryCtrlCommand", vec![8, 8])
            .await
            .unwrap_err()
            .contains("只读"));
        events.clean();
        assert!(events.pending.is_empty());
    }

    #[test]
    fn test_official_profile_denied() {
        let (tx, _rx) = mpsc::channel(INBOUND_CHANNEL_CAPACITY);
        let mut runtime = MqttRuntime::new(tx);

        let config = MqttConfig {
            profile: ConnectionProfile::Official,
            broker_host: "192.168.12.1".to_string(),
            broker_port: 3333,
            ..Default::default()
        };

        let rt = tokio::runtime::Runtime::new().unwrap();
        let result = rt.block_on(runtime.connect(config));

        assert!(result.is_err());
        assert!(result.unwrap_err().contains("authorization"));
    }

    #[test]
    fn test_simulator_config_validation() {
        let config = MqttConfig {
            profile: ConnectionProfile::Simulator,
            broker_host: "127.0.0.1".to_string(),
            broker_port: 1883,
            ..Default::default()
        };

        assert_eq!(config.broker_host, "127.0.0.1");
        assert!(matches!(config.profile, ConnectionProfile::Simulator));
    }

    #[test]
    fn test_publish_when_disconnected() {
        let (tx, _rx) = mpsc::channel(INBOUND_CHANNEL_CAPACITY);
        let runtime = MqttRuntime::new(tx);

        let rt = tokio::runtime::Runtime::new().unwrap();
        let result = rt.block_on(runtime.publish("test/topic", vec![1, 2, 3]));

        assert!(result.is_err());
        assert!(result.unwrap_err().contains("Not connected"));
    }

    #[tokio::test]
    async fn refuses_to_queue_control_when_client_exists_but_connection_is_down() {
        let (tx, _rx) = mpsc::channel(5);
        let mut runtime = MqttRuntime::new(tx);
        let (client, _event_loop) =
            AsyncClient::new(MqttOptions::new("test", "127.0.0.1", 1883), 10);
        runtime.client = Some(client);
        assert!(runtime
            .publish("SentryCtrlCommand", vec![8, 8])
            .await
            .unwrap_err()
            .contains("not queued"));
    }

    #[tokio::test]
    async fn rejects_invalid_keep_alive_without_panicking() {
        let (tx, _rx) = mpsc::channel(5);
        let mut runtime = MqttRuntime::new(tx);
        let config = MqttConfig {
            keep_alive: 0,
            ..Default::default()
        };
        assert!(runtime.connect(config).await.is_err());
    }

    #[test]
    fn test_max_payload_size_constant() {
        assert_eq!(MAX_INBOUND_PAYLOAD_SIZE, 1024 * 1024);
    }

    #[test]
    fn test_reconnect_backoff_bounds() {
        assert_eq!(MIN_RECONNECT_DELAY_MS, 1000);
        assert_eq!(MAX_RECONNECT_DELAY_MS, 2000);
        assert_eq!(MAX_RECONNECT_ATTEMPTS, 300);
    }

    #[test]
    fn test_channel_capacity() {
        assert_eq!(INBOUND_CHANNEL_CAPACITY, 500);
    }
}
