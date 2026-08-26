/**
 * MQTT TCP Lab — MQTT TCP 实验室脚手架
 *
 * 提供 MQTT TCP 连接的 lab-disabled scaffold。
 * 不真实 TCP connect，不连接 MQTT broker。
 *
 * 对于需要真实 TCP connect 的场景，参见 mqtt_tcp_lab_impl.rs，
 * 其实现了 gated 的 connect 评估，默认不执行。
 *
 * 严禁调用：
 *   std::net::TcpStream::connect
 *   任何真实 TCP 连接
 */
use serde::Serialize;

/// MQTT TCP 实验室配置
#[derive(Serialize, Clone)]
#[allow(dead_code)] // 仅作为计划配置占位，尚未被任何 command 构造
pub struct MqttTcpLabConfig {
    pub planned_host: String,
    pub planned_port: u16,
    pub connect_allowed: bool,
    pub dry_run_only: bool,
}

/// MQTT TCP 实验室状态
#[derive(Serialize)]
pub struct MqttTcpLabStatus {
    pub tcp_connected: bool,
    pub connect_allowed: bool,
    pub dry_run_only: bool,
    pub planned_host: String,
    pub planned_port: u16,
    pub notes: Vec<String>,
}

/// MQTT TCP 实验室计划
#[derive(Serialize)]
pub struct MqttTcpLabPlan {
    pub ok: bool,
    pub dry_run_only: bool,
    pub tcp_connected: bool,
    pub connect_allowed: bool,
    pub planned_host: String,
    pub planned_port: u16,
    pub blocking_reasons: Vec<String>,
    pub notes: Vec<String>,
}

/// 获取 MQTT TCP 实验室计划
///
/// 返回 dry-run 计划，不真实连接。
pub fn get_mqtt_tcp_lab_plan() -> MqttTcpLabPlan {
    MqttTcpLabPlan {
        ok: true,
        dry_run_only: true,
        tcp_connected: false,
        connect_allowed: false,
        planned_host: "192.168.12.1".to_string(),
        planned_port: 3333,
        blocking_reasons: vec![
            "MQTT TCP connect not implemented".to_string(),
            "Network lab guard not enabled".to_string(),
            "Real TCP connection not permitted".to_string(),
        ],
        notes: vec![
            "Dry-run only, no TCP connection".to_string(),
            "MQTT TCP planned for 192.168.12.1:3333".to_string(),
            "Real TCP connect requires lab gate enable".to_string(),
            "mqtt.js not installed".to_string(),
        ],
    }
}

/// 模拟 MQTT TCP 状态
///
/// 返回模拟状态，不真实连接。
pub fn simulate_mqtt_tcp_status() -> MqttTcpLabStatus {
    MqttTcpLabStatus {
        tcp_connected: false,
        connect_allowed: false,
        dry_run_only: true,
        planned_host: "192.168.12.1".to_string(),
        planned_port: 3333,
        notes: vec![
            "Simulated status, no real TCP connection".to_string(),
            "MQTT TCP planned for 192.168.12.1:3333".to_string(),
            "TCP not connected".to_string(),
        ],
    }
}
