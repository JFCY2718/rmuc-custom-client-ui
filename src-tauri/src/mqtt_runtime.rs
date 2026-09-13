use rumqttc::{AsyncClient, Event, EventLoop, MqttOptions, Packet, QoS};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::{mpsc, Mutex, RwLock};
use tokio::task::JoinHandle;

const MAX_RECONNECT_ATTEMPTS: u32 = 10;
const MIN_RECONNECT_DELAY_MS: u64 = 1000;
const MAX_RECONNECT_DELAY_MS: u64 = 30000;
const MAX_INBOUND_PAYLOAD_SIZE: usize = 1024 * 1024; // 1MB per message

#[cfg(test)]
const INBOUND_CHANNEL_CAPACITY: usize = 500;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ConnectionProfile {
    Mock,
    Simulator,
    Lab,
    Official,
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

#[derive(Debug, Clone, Serialize)]
pub struct ConnectionState {
    pub connected: bool,
    pub last_connect_time: Option<i64>,
    pub last_disconnect_time: Option<i64>,
    pub reconnect_count: u32,
    pub profile: ConnectionProfile,
    pub dropped_inbound: u64,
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
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct InboundMessage {
    pub topic: String,
    pub payload: Vec<u8>,
    pub timestamp: i64,
}

pub struct MqttRuntime {
    client: Option<AsyncClient>,
    event_loop: Arc<Mutex<Option<EventLoop>>>,
    state: Arc<RwLock<ConnectionState>>,
    inbound_tx: mpsc::Sender<InboundMessage>,
    task_handle: Arc<Mutex<Option<JoinHandle<()>>>>,
    shutdown_flag: Arc<RwLock<bool>>,
    subscriptions: Arc<RwLock<BTreeSet<String>>>,
}

impl MqttRuntime {
    pub fn new(inbound_tx: mpsc::Sender<InboundMessage>) -> Self {
        Self {
            client: None,
            event_loop: Arc::new(Mutex::new(None)),
            state: Arc::new(RwLock::new(ConnectionState::default())),
            inbound_tx,
            task_handle: Arc::new(Mutex::new(None)),
            shutdown_flag: Arc::new(RwLock::new(false)),
            subscriptions: Arc::new(RwLock::new(BTreeSet::new())),
        }
    }

    pub async fn connect(&mut self, config: MqttConfig) -> Result<(), String> {
        if matches!(config.profile, ConnectionProfile::Official) {
            return Err("Official profile requires explicit authorization".to_string());
        }

        if config.client_id.trim().is_empty()
            || config.broker_port == 0
            || !(5..=3600).contains(&config.keep_alive)
        {
            return Err("Invalid MQTT client ID, port or keep-alive".to_string());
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
        state.profile = config.profile;
        state.reconnect_count = 0;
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
            let mut reconnect_count = 0u32;

            loop {
                if *shutdown_flag.read().await {
                    break;
                }

                let mut event_loop_guard = event_loop_arc.lock().await;
                if let Some(event_loop) = event_loop_guard.as_mut() {
                    match event_loop.poll().await {
                        Ok(notification) => {
                            match notification {
                                Event::Incoming(Packet::ConnAck(_)) => {
                                    reconnect_count = 0;
                                    // Clean sessions lose subscriptions when the broker restarts.
                                    // Use non-blocking sends: this task must keep polling the queue.
                                    for topic in subscriptions.read().await.iter() {
                                        let _ = client.try_subscribe(topic, QoS::AtLeastOnce);
                                    }
                                    let mut state = state_arc.write().await;
                                    state.connected = true;
                                    state.last_connect_time = Some(
                                        std::time::SystemTime::now()
                                            .duration_since(std::time::UNIX_EPOCH)
                                            .unwrap_or(Duration::from_secs(0))
                                            .as_millis()
                                            as i64,
                                    );
                                    state.reconnect_count = reconnect_count;
                                }
                                Event::Incoming(Packet::Publish(publish)) => {
                                    if publish.payload.len() > MAX_INBOUND_PAYLOAD_SIZE {
                                        continue;
                                    }

                                    let msg = InboundMessage {
                                        topic: publish.topic.clone(),
                                        payload: publish.payload.to_vec(),
                                        timestamp: std::time::SystemTime::now()
                                            .duration_since(std::time::UNIX_EPOCH)
                                            .unwrap_or(Duration::from_secs(0))
                                            .as_millis()
                                            as i64,
                                    };

                                    if inbound_tx.try_send(msg).is_err() {
                                        let mut state = state_arc.write().await;
                                        state.dropped_inbound += 1;
                                    }
                                }
                                Event::Incoming(Packet::Disconnect) => {
                                    let mut state = state_arc.write().await;
                                    state.connected = false;
                                    state.last_disconnect_time = Some(
                                        std::time::SystemTime::now()
                                            .duration_since(std::time::UNIX_EPOCH)
                                            .unwrap_or(Duration::from_secs(0))
                                            .as_millis()
                                            as i64,
                                    );
                                }
                                _ => {}
                            }
                        }
                        Err(_) => {
                            if *shutdown_flag.read().await {
                                break;
                            }

                            reconnect_count += 1;

                            if reconnect_count > MAX_RECONNECT_ATTEMPTS {
                                let mut state = state_arc.write().await;
                                state.connected = false;
                                break;
                            }

                            let delay_ms = MIN_RECONNECT_DELAY_MS
                                .saturating_mul(2u64.saturating_pow(reconnect_count.min(10)))
                                .min(MAX_RECONNECT_DELAY_MS);

                            let mut state = state_arc.write().await;
                            state.connected = false;
                            state.reconnect_count = reconnect_count;
                            drop(state);

                            tokio::time::sleep(Duration::from_millis(delay_ms)).await;
                        }
                    }
                } else {
                    break;
                }
                drop(event_loop_guard);
            }
        });

        *self.task_handle.lock().await = Some(handle);
    }

    pub async fn subscribe(&self, topic: &str) -> Result<(), String> {
        if let Some(client) = &self.client {
            if !self.subscriptions.write().await.insert(topic.to_string()) {
                return Ok(());
            }
            client
                .subscribe(topic, QoS::AtLeastOnce)
                .await
                .map_err(|e| format!("Subscribe failed: {}", e))?;
            Ok(())
        } else {
            Err("Not connected".to_string())
        }
    }

    pub async fn publish(&self, topic: &str, payload: Vec<u8>) -> Result<(), String> {
        if *self.shutdown_flag.read().await {
            return Err("Client is shut down".to_string());
        }

        if !self.state.read().await.connected {
            return Err("Not connected; command not queued".to_string());
        }
        if let Some(client) = &self.client {
            client
                .publish(topic, QoS::AtLeastOnce, false, payload)
                .await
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
        *self.shutdown_flag.write().await = true;

        if let Some(client) = &self.client {
            let _ = tokio::time::timeout(Duration::from_millis(200), client.disconnect()).await;
        }

        if let Some(handle) = self.task_handle.lock().await.take() {
            handle.abort();
            let _ = handle.await;
        }

        *self.event_loop.lock().await = None;
        self.client = None;
        self.subscriptions.write().await.clear();

        let mut state = self.state.write().await;
        state.connected = false;

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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
        assert_eq!(MAX_RECONNECT_DELAY_MS, 30000);
        assert_eq!(MAX_RECONNECT_ATTEMPTS, 10);
    }

    #[test]
    fn test_channel_capacity() {
        assert_eq!(INBOUND_CHANNEL_CAPACITY, 500);
    }
}
