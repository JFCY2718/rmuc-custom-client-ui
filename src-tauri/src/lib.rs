/**
 * RMUC Custom Client UI - Tauri Library
 *
 * dry-run Tauri commands。
 * 不连接真实网络，不实现真实 TCP/UDP/MQTT。
 * 所有 command 不得触网，不得 bind/listen/connect socket。
 */

mod network_guard;
mod udp_video_lab;
mod mqtt_tcp_lab;
mod lab_env;
mod udp_socket_lab_impl;
mod mqtt_tcp_lab_impl;
mod commands;

use commands::*;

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
