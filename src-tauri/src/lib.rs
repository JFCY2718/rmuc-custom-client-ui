mod commands;
mod lab_env;
mod launch;
mod mqtt_runtime;
mod mqtt_tcp_lab;
mod mqtt_tcp_lab_impl;
mod network_guard;
mod runtime_commands;
mod terminal_preflight;
mod udp_socket_lab_impl;
mod udp_video_lab;
mod udp_video_runtime;

use commands::*;
use runtime_commands::*;
use tauri::Manager;

/// Tauri 入口
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(RuntimeState::new())
        .manage(launch::LocalTraining::current())
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            let state = window.state::<RuntimeState>();
            match event {
                tauri::WindowEvent::Focused(false) => {
                    state.interrupt("窗口失焦，已撤销接管", false)
                }
                tauri::WindowEvent::CloseRequested { .. } | tauri::WindowEvent::Destroyed => {
                    state.interrupt("窗口关闭，已撤销接管", true)
                }
                _ => {}
            }
        })
        .on_page_load(|webview, _| {
            if let Some(state) = webview.try_state::<RuntimeState>() {
                state.interrupt("界面重载，已撤销接管", false);
            }
        })
        .invoke_handler(tauri::generate_handler![
            launch::take_local_training_request,
            terminal_preflight::terminal_preflight,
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
            match_control,
            mqtt_subscribe,
            mqtt_publish,
            mqtt_get_state,
            mqtt_disconnect,
            udp_video_start,
            udp_video_get_metrics,
            udp_video_next_frame,
            udp_video_next_frame_binary,
            udp_video_stop
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
