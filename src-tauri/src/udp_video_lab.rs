/**
 * UDP Video Lab — UDP 视频实验室脚手架
 *
 * 提供 UDP 3334 视频流的 lab-disabled scaffold。
 * 不打开真实 socket，不监听 UDP，不解码 HEVC。
 *
 * 对于需要真实 UDP bind 的场景，参见 udp_socket_lab_impl.rs，
 * 其实现了 gated 的 bind 评估，默认不执行。
 *
 * 严禁调用：
 *   std::net::UdpSocket::bind
 *   recv_from
 *   send_to
 *   connect
 *   listen
 *
 * 如果需要提到 UdpSocket，只能写在注释或文档里，不得真实调用。
 */
use serde::Serialize;

/// UDP 视频实验室配置
#[derive(Serialize, Clone)]
#[allow(dead_code)] // 仅作为计划配置占位，尚未被任何 command 构造
pub struct UdpVideoLabConfig {
    pub planned_port: u16,
    pub planned_host: String,
    pub bind_allowed: bool,
    pub receive_allowed: bool,
    pub dry_run_only: bool,
}

/// UDP 视频实验室状态
#[derive(Serialize)]
pub struct UdpVideoLabStatus {
    pub socket_opened: bool,
    pub bind_allowed: bool,
    pub receive_allowed: bool,
    pub dry_run_only: bool,
    pub planned_port: u16,
    pub notes: Vec<String>,
}

/// UDP 视频实验室计划
#[derive(Serialize)]
pub struct UdpVideoLabPlan {
    pub ok: bool,
    pub dry_run_only: bool,
    pub socket_opened: bool,
    pub bind_allowed: bool,
    pub receive_allowed: bool,
    pub planned_port: u16,
    pub blocking_reasons: Vec<String>,
    pub notes: Vec<String>,
}

/// UDP 数据包统计（模拟）
#[derive(Serialize)]
pub struct UdpPacketStats {
    pub dry_run: bool,
    pub packets_received: u64,
    pub bytes_received: u64,
    pub packets_dropped: u64,
    pub avg_packet_size: u64,
    pub notes: Vec<String>,
}

/// 获取 UDP 视频实验室计划
///
/// 返回 dry-run 计划，不打开 socket。
pub fn get_udp_video_lab_plan() -> UdpVideoLabPlan {
    UdpVideoLabPlan {
        ok: true,
        dry_run_only: true,
        socket_opened: false,
        bind_allowed: false,
        receive_allowed: false,
        planned_port: 3334,
        blocking_reasons: vec![
            "UDP bind not implemented".to_string(),
            "Network lab guard not enabled".to_string(),
            "Real socket not permitted".to_string(),
        ],
        notes: vec![
            "Dry-run only, no socket opened".to_string(),
            "UDP video planned for port 3334".to_string(),
            "Real UDP bind requires lab gate enable".to_string(),
            "HEVC decode not implemented".to_string(),
        ],
    }
}

/// 模拟 UDP 视频状态
///
/// 返回模拟状态，不打开 socket。
pub fn simulate_udp_video_status() -> UdpVideoLabStatus {
    UdpVideoLabStatus {
        socket_opened: false,
        bind_allowed: false,
        receive_allowed: false,
        dry_run_only: true,
        planned_port: 3334,
        notes: vec![
            "Simulated status, no real socket".to_string(),
            "UDP video planned for port 3334".to_string(),
            "Socket not opened".to_string(),
        ],
    }
}

/// 模拟 UDP 数据包统计
///
/// 返回模拟统计，不接收真实数据。
pub fn simulate_udp_packet_stats() -> UdpPacketStats {
    UdpPacketStats {
        dry_run: true,
        packets_received: 0,
        bytes_received: 0,
        packets_dropped: 0,
        avg_packet_size: 0,
        notes: vec![
            "Simulated stats, no real packets received".to_string(),
            "UDP socket not opened".to_string(),
            "All values are zero (dry-run)".to_string(),
        ],
    }
}
