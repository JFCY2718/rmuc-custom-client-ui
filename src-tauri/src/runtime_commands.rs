use crate::mqtt_runtime::{
    ConnectionProfile, ConnectionState, InboundMessage, MqttConfig, MqttRuntime,
};
use crate::network_guard;
use crate::udp_video_runtime::{CompletedFrame, UdpVideoRuntime, VideoMetrics};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::{mpsc, Mutex};

const MQTT_INBOUND_CHANNEL_CAPACITY: usize = 500;
const UDP_FRAME_CHANNEL_CAPACITY: usize = 100;

pub struct RuntimeState {
    mqtt: Arc<Mutex<Option<MqttRuntime>>>,
    udp_video: Arc<Mutex<Option<UdpVideoRuntime>>>,
}

impl RuntimeState {
    pub fn new() -> Self {
        Self {
            mqtt: Arc::new(Mutex::new(None)),
            udp_video: Arc::new(Mutex::new(None)),
        }
    }
}

/// Validate that address is localhost for Simulator profile
fn validate_localhost(host: &str) -> bool {
    host == "127.0.0.1" || host == "localhost" || host == "::1"
}

#[tauri::command]
pub async fn mqtt_connect(
    app: AppHandle,
    state: State<'_, RuntimeState>,
    config: MqttConfig,
) -> Result<(), String> {
    // Network guard check
    let guard = network_guard::default_network_lab_guard();
    if !guard.dry_run_only && guard.allow_mqtt_tcp_connect {
        // Real network allowed - additional validation needed
    }

    // Profile validation
    match config.profile {
        ConnectionProfile::Official => {
            return Err("Official profile is not authorized".to_string());
        }
        ConnectionProfile::Simulator => {
            // Simulator must be localhost only
            if !validate_localhost(&config.broker_host) {
                return Err(format!(
                    "Simulator profile requires localhost broker, got: {}",
                    config.broker_host
                ));
            }
        }
        ConnectionProfile::Lab => {
            // Lab requires explicit guard authorization
            if guard.dry_run_only || !guard.allow_mqtt_tcp_connect {
                return Err("Lab profile requires network guard authorization".to_string());
            }
        }
        ConnectionProfile::Mock => {
            // Mock is always allowed (no real network)
        }
    }

    let (tx, mut rx) = mpsc::channel::<InboundMessage>(MQTT_INBOUND_CHANNEL_CAPACITY);

    let mut runtime = MqttRuntime::new(tx);
    runtime.connect(config).await?;

    *state.mqtt.lock().await = Some(runtime);

    // Forward inbound messages to frontend
    let app_clone = app.clone();
    tokio::spawn(async move {
        while let Some(msg) = rx.recv().await {
            let _ = app_clone.emit("mqtt-inbound", msg);
        }
    });

    Ok(())
}

#[tauri::command]
pub async fn mqtt_subscribe(state: State<'_, RuntimeState>, topic: String) -> Result<(), String> {
    let guard = state.mqtt.lock().await;
    if let Some(runtime) = guard.as_ref() {
        runtime.subscribe(&topic).await
    } else {
        Err("MQTT not connected".to_string())
    }
}

#[tauri::command]
pub async fn mqtt_publish(
    state: State<'_, RuntimeState>,
    topic: String,
    payload: Vec<u8>,
) -> Result<(), String> {
    let guard = state.mqtt.lock().await;
    if let Some(runtime) = guard.as_ref() {
        runtime.publish(&topic, payload).await
    } else {
        Err("MQTT not connected".to_string())
    }
}

#[tauri::command]
pub async fn mqtt_get_state(state: State<'_, RuntimeState>) -> Result<ConnectionState, String> {
    let guard = state.mqtt.lock().await;
    if let Some(runtime) = guard.as_ref() {
        Ok(runtime.get_state().await)
    } else {
        Ok(ConnectionState::default())
    }
}

#[tauri::command]
pub async fn mqtt_disconnect(state: State<'_, RuntimeState>) -> Result<(), String> {
    let mut guard = state.mqtt.lock().await;
    if let Some(runtime) = guard.as_mut() {
        runtime.disconnect().await?;
    }
    *guard = None;
    Ok(())
}

#[tauri::command]
pub async fn udp_video_start(
    app: AppHandle,
    state: State<'_, RuntimeState>,
    bind_addr: String,
) -> Result<(), String> {
    // Network guard check
    let guard = network_guard::default_network_lab_guard();
    if !guard.dry_run_only && guard.allow_udp_bind {
        // Real network allowed
    }

    // Validate bind address for Simulator profile
    // Extract host from "host:port" format
    let host = bind_addr.split(':').next().unwrap_or("");

    // For Simulator, only allow localhost binding
    // 0.0.0.0 is NOT allowed for Simulator - must be explicit localhost
    if host != "127.0.0.1" && host != "localhost" && host != "::1" {
        // For non-localhost, require guard authorization
        if guard.dry_run_only || !guard.allow_udp_bind {
            return Err(format!(
                "UDP bind to {} requires network guard authorization (Simulator profile must use 127.0.0.1:3334)",
                bind_addr
            ));
        }
    }

    let (tx, mut rx) = mpsc::channel::<CompletedFrame>(UDP_FRAME_CHANNEL_CAPACITY);

    let mut runtime = UdpVideoRuntime::new(tx);
    runtime.start(&bind_addr).await?;

    *state.udp_video.lock().await = Some(runtime);

    // Forward completed frames to frontend
    let app_clone = app.clone();
    tokio::spawn(async move {
        while let Some(frame) = rx.recv().await {
            let _ = app_clone.emit("video-frame", frame);
        }
    });

    Ok(())
}

#[tauri::command]
pub async fn udp_video_get_metrics(state: State<'_, RuntimeState>) -> Result<VideoMetrics, String> {
    let guard = state.udp_video.lock().await;
    if let Some(runtime) = guard.as_ref() {
        Ok(runtime.get_metrics().await)
    } else {
        Ok(VideoMetrics::default())
    }
}

#[tauri::command]
pub async fn udp_video_stop(state: State<'_, RuntimeState>) -> Result<(), String> {
    let mut guard = state.udp_video.lock().await;
    if let Some(runtime) = guard.as_mut() {
        runtime.stop().await;
    }
    *guard = None;
    Ok(())
}
