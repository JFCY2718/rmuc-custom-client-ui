mod commands;
mod lab_env;
mod mqtt_runtime;
mod mqtt_tcp_lab;
mod mqtt_tcp_lab_impl;
mod network_guard;
mod runtime_commands;
mod udp_socket_lab_impl;
mod udp_video_lab;
mod udp_video_runtime;

use commands::*;
use runtime_commands::*;

/// Tauri 入口
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(RuntimeState::new())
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
            evaluate_gated_mqtt_tcp_connect_request,
            mqtt_connect,
            mqtt_subscribe,
            mqtt_publish,
            mqtt_get_state,
            mqtt_disconnect,
            udp_video_start,
            udp_video_get_metrics,
            udp_video_next_frame,
            udp_video_stop
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
