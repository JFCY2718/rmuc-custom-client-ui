/**
 * RMUC Custom Client UI - Tauri Library
 *
 * 提供 dry-run Tauri commands。
 * 不连接真实网络，不实现真实 TCP/UDP/MQTT。
 */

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

/// Tauri 入口
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            tauri_bridge_ping,
            get_bridge_network_plan
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
