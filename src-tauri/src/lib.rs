/**
 * RMUC Custom Client UI - Tauri Library
 *
 * 提供 dry-run Tauri commands。
 * 不连接真实网络，不实现真实 TCP/UDP/MQTT。
 * 所有 command 不得触网，不得 bind/listen/connect socket。
 */

mod network_guard;
mod udp_video_lab;
mod mqtt_tcp_lab;
mod lab_env;
mod udp_socket_lab_impl;
mod mqtt_tcp_lab_impl;

use serde::Serialize;

/// Bridge ping 响应
#[derive(Serialize)]
pub struct BridgePingResponse {
    pub ok: bool,
    pub message: String,
    pub dry_run: bool,
    pub official_locked: bool,
}

/// 网络计划响应
#[derive(Serialize)]
pub struct NetworkPlanResponse {
    pub ok: bool,
    pub transport: String,
    pub notes: Vec<String>,
    pub dry_run: bool,
}

/// 网络桥接状态响应
#[derive(Serialize)]
pub struct NetworkBridgeStatusResponse {
    pub ok: bool,
    pub dry_run_only: bool,
    pub no_network: bool,
    pub mqtt_tcp: BridgeComponentStatus,
    pub udp_video: BridgeComponentStatus,
    pub hevc_decode: BridgeComponentStatus,
    pub event_channel: BridgeComponentStatus,
    pub blocking_reasons: Vec<String>,
    pub notes: Vec<String>,
}

/// 桥接组件状态
#[derive(Serialize)]
pub struct BridgeComponentStatus {
    pub transport: String,
    pub planned_port: u16,
    pub status: String,
    pub dry_run: bool,
}

/// 网络桥接计划响应
#[derive(Serialize)]
pub struct NetworkBridgePlanResponse {
    pub ok: bool,
    pub dry_run_only: bool,
    pub no_network: bool,
    pub transport: String,
    pub planned_port: u16,
    pub blocking_reasons: Vec<String>,
    pub notes: Vec<String>,
}

/// Tauri bridge ping - dry-run only
#[tauri::command]
pub fn tauri_bridge_ping() -> BridgePingResponse {
    BridgePingResponse {
        ok: true,
        message: "Tauri bridge ping successful (dry-run only, no network connection)".to_string(),
        dry_run: true,
        official_locked: true,
    }
}

/// 获取网络计划 - dry-run only
#[tauri::command]
pub fn get_bridge_network_plan() -> NetworkPlanResponse {
    NetworkPlanResponse {
        ok: true,
        transport: "tauri-bridge".to_string(),
        notes: vec![
            "Dry-run only, no network connection".to_string(),
            "Raw TCP/UDP planned for future Tauri bridge".to_string(),
            "Official still locked".to_string(),
            "MQTT TCP bridge: planned for 192.168.12.1:3333".to_string(),
            "UDP HEVC bridge: planned for port 3334".to_string(),
        ],
        dry_run: true,
    }
}

/// 获取网络桥接状态 - dry-run only
#[tauri::command]
pub fn get_network_bridge_status() -> NetworkBridgeStatusResponse {
    NetworkBridgeStatusResponse {
        ok: true,
        dry_run_only: true,
        no_network: true,
        mqtt_tcp: BridgeComponentStatus {
            transport: "mqtt-tcp".to_string(),
            planned_port: 3333,
            status: "planned".to_string(),
            dry_run: true,
        },
        udp_video: BridgeComponentStatus {
            transport: "udp-video".to_string(),
            planned_port: 3334,
            status: "planned".to_string(),
            dry_run: true,
        },
        hevc_decode: BridgeComponentStatus {
            transport: "hevc-decode".to_string(),
            planned_port: 0,
            status: "planned".to_string(),
            dry_run: true,
        },
        event_channel: BridgeComponentStatus {
            transport: "event-channel".to_string(),
            planned_port: 0,
            status: "planned".to_string(),
            dry_run: true,
        },
        blocking_reasons: vec![
            "Official locked".to_string(),
            "Topic not confirmed".to_string(),
            "Proto not confirmed".to_string(),
            "Real socket not implemented".to_string(),
        ],
        notes: vec![
            "Dry-run only, no socket opened".to_string(),
            "MQTT TCP planned for 192.168.12.1:3333".to_string(),
            "UDP video planned for port 3334".to_string(),
            "HEVC decode planned but not implemented".to_string(),
            "Event channel planned for future video frame/state events".to_string(),
        ],
    }
}

/// MQTT TCP 计划 - dry-run only
#[tauri::command]
pub fn dry_run_mqtt_tcp_plan() -> NetworkBridgePlanResponse {
    NetworkBridgePlanResponse {
        ok: true,
        dry_run_only: true,
        no_network: true,
        transport: "mqtt-tcp".to_string(),
        planned_port: 3333,
        blocking_reasons: vec![
            "Official locked".to_string(),
            "Topic not confirmed".to_string(),
            "Real TCP connection not implemented".to_string(),
        ],
        notes: vec![
            "Dry-run only, no socket opened".to_string(),
            "MQTT TCP bridge planned for 192.168.12.1:3333".to_string(),
            "Browser mode cannot use raw TCP".to_string(),
            "Tauri/Rust bridge required for raw TCP".to_string(),
        ],
    }
}

/// UDP 视频计划 - dry-run only
#[tauri::command]
pub fn dry_run_udp_video_plan() -> NetworkBridgePlanResponse {
    NetworkBridgePlanResponse {
        ok: true,
        dry_run_only: true,
        no_network: true,
        transport: "udp-video".to_string(),
        planned_port: 3334,
        blocking_reasons: vec![
            "Official locked".to_string(),
            "Real UDP socket not implemented".to_string(),
            "HEVC decoder not implemented".to_string(),
        ],
        notes: vec![
            "Dry-run only, no socket opened".to_string(),
            "UDP video stream planned for port 3334".to_string(),
            "Browser mode cannot use raw UDP".to_string(),
            "Tauri/Rust bridge required for raw UDP".to_string(),
        ],
    }
}

/// HEVC 解码计划 - dry-run only
#[tauri::command]
pub fn dry_run_hevc_decode_plan() -> NetworkBridgePlanResponse {
    NetworkBridgePlanResponse {
        ok: true,
        dry_run_only: true,
        no_network: true,
        transport: "hevc-decode".to_string(),
        planned_port: 0,
        blocking_reasons: vec![
            "HEVC decoder not implemented".to_string(),
            "FFmpeg integration not added".to_string(),
            "Hardware acceleration not configured".to_string(),
        ],
        notes: vec![
            "Dry-run only, no decode performed".to_string(),
            "HEVC decode planned for UDP video stream".to_string(),
            "Current implementation: planning only".to_string(),
            "Future: Rust FFmpeg binding or hardware decoder".to_string(),
        ],
    }
}

/// 桥接事件计划 - dry-run only
#[tauri::command]
pub fn dry_run_bridge_event_plan() -> NetworkBridgePlanResponse {
    NetworkBridgePlanResponse {
        ok: true,
        dry_run_only: true,
        no_network: true,
        transport: "event-channel".to_string(),
        planned_port: 0,
        blocking_reasons: vec![
            "Tauri event channel not implemented".to_string(),
            "Video frame events not implemented".to_string(),
        ],
        notes: vec![
            "Dry-run only, no events sent".to_string(),
            "Tauri event channel planned for video frame/state events".to_string(),
            "Future: emit video frames from Rust to frontend".to_string(),
            "Future: emit MQTT state updates from Rust to frontend".to_string(),
        ],
    }
}

/// 视频事件 payload 样例响应
#[derive(Serialize)]
pub struct VideoEventPayloadResponse {
    pub ok: bool,
    pub dry_run: bool,
    pub status_event: VideoEventSample,
    pub frame_event: VideoEventSample,
    pub decode_event: VideoEventSample,
    pub notes: Vec<String>,
}

/// 视频事件样例
#[derive(Serialize)]
pub struct VideoEventSample {
    pub event_name: String,
    pub payload_keys: Vec<String>,
}

/// 视频事件 payload 样例 - dry-run only
///
/// 只返回样例 payload 形状，不 emit 真实事件。
/// 不打开 socket，不解码 HEVC。
#[tauri::command]
pub fn dry_run_video_event_payload() -> VideoEventPayloadResponse {
    VideoEventPayloadResponse {
        ok: true,
        dry_run: true,
        status_event: VideoEventSample {
            event_name: "video-bridge-status".to_string(),
            payload_keys: vec![
                "transportStatus".to_string(),
                "source".to_string(),
                "plannedPort".to_string(),
                "dryRun".to_string(),
                "timestamp".to_string(),
                "notes".to_string(),
            ],
        },
        frame_event: VideoEventSample {
            event_name: "video-frame-dry-run".to_string(),
            payload_keys: vec![
                "frameNumber".to_string(),
                "timestamp".to_string(),
                "sizeBytes".to_string(),
                "dryRun".to_string(),
            ],
        },
        decode_event: VideoEventSample {
            event_name: "video-decode-status".to_string(),
            payload_keys: vec![
                "decodeStatus".to_string(),
                "codec".to_string(),
                "supported".to_string(),
                "dryRun".to_string(),
                "timestamp".to_string(),
                "notes".to_string(),
            ],
        },
        notes: vec![
            "Dry-run only, no events emitted".to_string(),
            "These are sample payload shapes for future Tauri event channels".to_string(),
            "No real UDP socket opened".to_string(),
            "No real HEVC decode performed".to_string(),
        ],
    }
}

/// 获取网络实验室门禁状态 - dry-run only
#[tauri::command]
pub fn get_network_lab_guard_status() -> network_guard::NetworkLabGuardState {
    network_guard::default_network_lab_guard()
}

/// 获取实验室环境摘要 - dry-run only
#[tauri::command]
pub fn get_lab_env_summary() -> lab_env::LabEnvSummary {
    lab_env::get_lab_env_summary()
}

/// 评估 gated UDP bind 请求 - dry-run only
///
/// 默认传入 dry_run_only=true，UI 不提供真实 bind 按钮。
#[tauri::command]
pub fn evaluate_gated_udp_bind_request(
    host: String,
    port: u16,
    dry_run_only: bool,
    operator_note: String,
) -> udp_socket_lab_impl::GatedUdpBindResult {
    udp_socket_lab_impl::evaluate_gated_udp_bind_request(
        udp_socket_lab_impl::GatedUdpBindRequest {
            host,
            port,
            acknowledged_risk: false, // UI 不传 acknowledged_risk
            dry_run_only,
            operator_note,
        },
    )
}

/// 评估 gated MQTT TCP connect 请求 - dry-run only
///
/// 默认传入 dry_run_only=true，UI 不提供真实 connect 按钮。
#[tauri::command]
pub fn evaluate_gated_mqtt_tcp_connect_request(
    host: String,
    port: u16,
    dry_run_only: bool,
    operator_note: String,
) -> mqtt_tcp_lab_impl::GatedTcpConnectResult {
    mqtt_tcp_lab_impl::evaluate_gated_mqtt_tcp_connect_request(
        mqtt_tcp_lab_impl::GatedTcpConnectRequest {
            host,
            port,
            acknowledged_risk: false, // UI 不传 acknowledged_risk
            dry_run_only,
            operator_note,
        },
    )
}

/// 获取 UDP 视频实验室计划 - dry-run only
#[tauri::command]
pub fn get_udp_video_lab_plan() -> udp_video_lab::UdpVideoLabPlan {
    udp_video_lab::get_udp_video_lab_plan()
}

/// 模拟 UDP 视频状态 - dry-run only
#[tauri::command]
pub fn simulate_udp_video_status() -> udp_video_lab::UdpVideoLabStatus {
    udp_video_lab::simulate_udp_video_status()
}

/// 模拟 UDP 数据包统计 - dry-run only
#[tauri::command]
pub fn simulate_udp_packet_stats() -> udp_video_lab::UdpPacketStats {
    udp_video_lab::simulate_udp_packet_stats()
}

/// 获取 MQTT TCP 实验室计划 - dry-run only
#[tauri::command]
pub fn get_mqtt_tcp_lab_plan() -> mqtt_tcp_lab::MqttTcpLabPlan {
    mqtt_tcp_lab::get_mqtt_tcp_lab_plan()
}

/// 模拟 MQTT TCP 状态 - dry-run only
#[tauri::command]
pub fn simulate_mqtt_tcp_status() -> mqtt_tcp_lab::MqttTcpLabStatus {
    mqtt_tcp_lab::simulate_mqtt_tcp_status()
}

/// Tauri 入口
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            tauri_bridge_ping,
            get_bridge_network_plan,
            get_network_bridge_status,
            dry_run_mqtt_tcp_plan,
            dry_run_udp_video_plan,
            dry_run_hevc_decode_plan,
            dry_run_bridge_event_plan,
            dry_run_video_event_payload,
            get_network_lab_guard_status,
            get_udp_video_lab_plan,
            simulate_udp_video_status,
            simulate_udp_packet_stats,
            get_mqtt_tcp_lab_plan,
            simulate_mqtt_tcp_status,
            get_lab_env_summary,
            evaluate_gated_udp_bind_request,
            evaluate_gated_mqtt_tcp_connect_request
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
