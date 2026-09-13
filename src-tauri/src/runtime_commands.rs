use crate::mqtt_runtime::{
    ConnectionProfile, ConnectionState, InboundMessage, MqttConfig, MqttRuntime,
};
use crate::network_guard;
use crate::udp_video_runtime::{CompletedFrame, UdpVideoRuntime, VideoMetrics};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::{mpsc, Mutex};

const MQTT_INBOUND_CHANNEL_CAPACITY: usize = 500;
const UDP_FRAME_CHANNEL_CAPACITY: usize = 4;

pub struct RuntimeState {
    mqtt: Arc<Mutex<Option<MqttRuntime>>>,
    udp_video: Arc<Mutex<Option<UdpVideoRuntime>>>,
    video_frames: Mutex<Option<mpsc::Receiver<CompletedFrame>>>,
}

impl RuntimeState {
    pub fn new() -> Self {
        Self {
            mqtt: Arc::new(Mutex::new(None)),
            udp_video: Arc::new(Mutex::new(None)),
            video_frames: Mutex::new(None),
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
            return Err("Mock profile has no MQTT transport".to_string());
        }
    }

    let mut active = state.mqtt.lock().await;
    if active.is_some() {
        return Err("MQTT session already exists; disconnect it first".to_string());
    }
    let (tx, mut rx) = mpsc::channel::<InboundMessage>(MQTT_INBOUND_CHANNEL_CAPACITY);

    let mut runtime = MqttRuntime::new(tx);
    runtime.connect(config).await?;

    *active = Some(runtime);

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

    let mut video = state.udp_video.lock().await;
    if video.is_some() {
        return Err("UDP video is already running".to_string());
    }
    let (tx, rx) = mpsc::channel::<CompletedFrame>(UDP_FRAME_CHANNEL_CAPACITY);

    let mut runtime = UdpVideoRuntime::new(tx);
    runtime.start(&bind_addr).await?;

    *state.video_frames.lock().await = Some(rx);
    *video = Some(runtime);

    Ok(())
}

/// Pull one access unit at a time. Unlike global events, the bridge cannot build
/// an unbounded queue when the WebView or decoder is slower than the source.
#[tauri::command]
pub async fn udp_video_next_frame(
    state: State<'_, RuntimeState>,
) -> Result<Option<CompletedFrame>, String> {
    let mut frames = state.video_frames.lock().await;
    Ok(frames.as_mut().and_then(|rx| rx.try_recv().ok()))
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
    *state.video_frames.lock().await = None;
    *guard = None;
    Ok(())
}
