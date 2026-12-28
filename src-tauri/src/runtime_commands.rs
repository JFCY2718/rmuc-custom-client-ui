use crate::mqtt_runtime::{
    ConnectionProfile, ConnectionState, ControlHandle, ControlRequest, ControlStatus,
    InboundMessage, MqttConfig, MqttRuntime,
};
use crate::udp_video_runtime::{CompletedFrame, UdpVideoRuntime, VideoMetrics};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::{mpsc, Mutex};

const MQTT_INBOUND_CHANNEL_CAPACITY: usize = 500;
const VIDEO_REQUEST_TIMEOUT: std::time::Duration = std::time::Duration::from_millis(40);

pub struct RuntimeState {
    control: std::sync::Mutex<Option<ControlHandle>>,
    mqtt: Arc<Mutex<Option<MqttRuntime>>>,
    udp_video: Arc<Mutex<Option<UdpVideoRuntime>>>,
}

impl RuntimeState {
    pub fn interrupt(&self, reason: &'static str, wait: bool) {
        let control = self.control.lock().ok().and_then(|v| v.clone());
        if let Some(control) = control {
            control.interrupt(reason, wait);
        }
    }
    pub fn new() -> Self {
        Self {
            control: std::sync::Mutex::new(None),
            mqtt: Arc::new(Mutex::new(None)),
            udp_video: Arc::new(Mutex::new(None)),
        }
    }
}

/// Video source is explicit and independent of the MQTT session.
fn validate_video_binding(profile: &ConnectionProfile, address: &str) -> Result<(), String> {
    match profile {
        ConnectionProfile::Lab if address == "192.168.12.2:3334" => Ok(()),
        ConnectionProfile::Simulator => {
            let normalized = address.replacen("localhost:", "127.0.0.1:", 1);
            match normalized.parse::<std::net::SocketAddr>() {
                Ok(socket) if socket.ip().is_loopback() && socket.port() != 0 => Ok(()),
                _ => Err("本机图传必须绑定回环地址和有效端口".into()),
            }
        }
        _ => Err("裁判系统图传仅允许绑定 192.168.12.2:3334".into()),
    }
}

#[tauri::command]
pub async fn mqtt_connect(
    app: AppHandle,
    state: State<'_, RuntimeState>,
    config: MqttConfig,
) -> Result<(), String> {
    config.validate_transport()?;

    let mut active = state.mqtt.lock().await;
    if active.is_some() {
        return Err("MQTT session already exists; disconnect it first".to_string());
    }
    let (tx, mut rx) = mpsc::channel::<InboundMessage>(MQTT_INBOUND_CHANNEL_CAPACITY);

    let mut runtime = MqttRuntime::new(tx);
    runtime.connect(config).await?;

    *state.control.lock().map_err(|_| "控制状态不可用")? = runtime.control();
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

// On Windows the focused HWND is normally WebView2's child. Tao's top-level
// focus flag can therefore stay false even while the operator is typing.
#[cfg(windows)]
fn verify_foreground(window: &tauri::Window) -> Result<(), &'static str> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, IsIconic, IsWindowVisible,
    };
    let handle = window.hwnd().map_err(|_| "作战窗口未就绪")?;
    let hwnd = handle.0;
    // SAFETY: these queries take a borrowed HWND and no pointers to buffers.
    // A stale or unavailable handle must never grant keyboard authority.
    unsafe {
        if hwnd.is_null() || IsWindowVisible(hwnd) == 0 {
            return Err("作战窗口不可见，已停止操作");
        }
        if IsIconic(hwnd) != 0 {
            return Err("作战窗口最小化，已停止操作");
        }
        if GetForegroundWindow() != hwnd {
            return Err("作战窗口已离开前台，请重新接管");
        }
    }
    Ok(())
}

#[cfg(not(windows))]
fn verify_foreground(window: &tauri::Window) -> Result<(), &'static str> {
    window
        .is_focused()
        .ok()
        .filter(|&focused| focused)
        .map(|_| ())
        .ok_or("作战窗口已离开前台，请重新接管")
}

#[tauri::command]
pub async fn match_control(
    window: tauri::Window,
    state: State<'_, RuntimeState>,
    request: ControlRequest,
) -> Result<ControlStatus, String> {
    let handle = state
        .control
        .lock()
        .map_err(|_| "控制状态不可用")?
        .clone()
        .ok_or("未接入比赛模式或本机比赛演练")?;
    if window.label() != "main" {
        return Err("仅限主作战窗口操作".into());
    }
    if request.requires_focus() {
        if let Err(reason) = verify_foreground(&window) {
            handle.interrupt(reason, false);
            return Err(reason.into());
        }
    }
    handle.request(request).await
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
    *state.control.lock().map_err(|_| "控制状态不可用")? = None;
    *guard = None;
    Ok(())
}

#[tauri::command]
pub async fn udp_video_start(
    state: State<'_, RuntimeState>,
    bind_addr: String,
    profile: Option<ConnectionProfile>,
) -> Result<(), String> {
    validate_video_binding(&profile.unwrap_or(ConnectionProfile::Simulator), &bind_addr)?;

    let mut video = state.udp_video.lock().await;
    if video.is_some() {
        return Err("UDP video is already running".to_string());
    }
    let mut runtime = UdpVideoRuntime::new();
    runtime.start(&bind_addr).await?;

    *video = Some(runtime);

    Ok(())
}

/// Pull one access unit at a time. Unlike global events, the bridge cannot build
/// an unbounded queue when the WebView or decoder is slower than the source.
#[tauri::command]
pub async fn udp_video_next_frame(
    state: State<'_, RuntimeState>,
) -> Result<Option<CompletedFrame>, String> {
    let video = state.udp_video.lock().await;
    Ok(video.as_ref().and_then(|runtime| runtime.queue.try_pop()))
}

/// Raw IPC avoids JSON number-array encoding for every compressed access unit.
#[tauri::command]
pub async fn udp_video_next_frame_binary(
    state: State<'_, RuntimeState>,
) -> Result<tauri::ipc::Response, String> {
    // One request waits for the next access unit. Keep the runtime unlocked
    // while idle so stop, diagnostics, and a new source never wait on a poll.
    let queue = state
        .udp_video
        .lock()
        .await
        .as_ref()
        .map(|runtime| runtime.queue.clone());
    let frame = match queue {
        Some(queue) => tokio::time::timeout(VIDEO_REQUEST_TIMEOUT, queue.next())
            .await
            .ok(),
        None => None,
    };
    Ok(tauri::ipc::Response::new(
        frame.map(CompletedFrame::into_binary).unwrap_or_default(),
    ))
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn binary_response_uses_raw_ipc_body_including_the_no_frame_case() {
        use tauri::ipc::{InvokeResponseBody, IpcResponse, Response};
        for payload in [vec![], vec![0, 255, 128, 1]] {
            match Response::new(payload.clone()).body().unwrap() {
                InvokeResponseBody::Raw(bytes) => assert_eq!(bytes, payload),
                InvokeResponseBody::Json(_) => panic!("Video IPC must not serialize bytes as JSON"),
            }
        }
    }

    #[test]
    fn video_binding_requires_explicit_source_and_exact_lab_interface() {
        assert!(validate_video_binding(&ConnectionProfile::Lab, "192.168.12.2:3334").is_ok());
        for address in [
            "0.0.0.0:3334",
            "192.168.12.1:3334",
            "192.168.12.2:3335",
            "127.0.0.1:3334",
        ] {
            assert!(validate_video_binding(&ConnectionProfile::Lab, address).is_err());
        }
        assert!(validate_video_binding(&ConnectionProfile::Simulator, "127.0.0.1:3334").is_ok());
        assert!(validate_video_binding(&ConnectionProfile::Simulator, "[::1]:3334").is_ok());
        assert!(
            validate_video_binding(&ConnectionProfile::Simulator, "192.168.12.2:3334").is_err()
        );
        assert!(validate_video_binding(&ConnectionProfile::Official, "192.168.12.2:3334").is_err());
        assert!(validate_video_binding(&ConnectionProfile::Mock, "127.0.0.1:3334").is_err());
    }
}
