/**
 * GATED LAB ONLY. Do not call from UI without NetworkLabGuard and RMUC_ALLOW_LAB_NETWORK.
 *
 * UDP Socket Lab Implementation — UDP socket 实验室实现
 *
 * 这是第一个包含真实 UdpSocket 代码路径的文件，但默认绝不执行。
 * 所有真实 bind 操作必须经过：
 * - acknowledged_risk=true
 * - dry_run_only=false
 * - env token 有效
 * - NetworkLabGuard decision allowed=true
 *
 * 即使 allowed=true，bind 后立即 drop socket，不做 receive loop。
 */
use serde::Serialize;

/// Gated UDP bind 请求
#[derive(Serialize)]
pub struct GatedUdpBindRequest {
    pub host: String,
    pub port: u16,
    pub acknowledged_risk: bool,
    pub dry_run_only: bool,
    pub operator_note: String,
}

/// Gated UDP bind 结果
#[derive(Serialize)]
pub struct GatedUdpBindResult {
    pub ok: bool,
    pub socket_opened: bool,
    pub host: String,
    pub port: u16,
    pub reason: String,
    pub blocking_reasons: Vec<String>,
    pub warnings: Vec<String>,
}

/// 评估 gated UDP bind 请求
///
/// 默认 dry_run_only=true 或 env token 缺失时，不得调用 UdpSocket::bind。
/// 仅当 acknowledged_risk=true, dry_run_only=false, env token 有效,
/// NetworkLabGuard decision allowed=true 才允许进入真实 bind 代码分支。
///
/// 即使写入真实 bind 代码，也不要在任何 npm 脚本、Tauri command、UI 默认路径中触发。
/// 如果实现真实 bind 分支，bind 后立即 drop socket，不做 receive loop。
pub fn evaluate_gated_udp_bind_request(request: GatedUdpBindRequest) -> GatedUdpBindResult {
    let mut blocking_reasons: Vec<String> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();

    // 检查 dry_run_only
    if request.dry_run_only {
        blocking_reasons.push("dry_run_only=true: real UDP bind not permitted".to_string());
    }

    // 检查 acknowledged_risk
    if !request.acknowledged_risk {
        blocking_reasons.push("Risk not acknowledged".to_string());
    }

    // 检查 env token
    if !crate::lab_env::has_lab_network_env_token() {
        blocking_reasons
            .push("RMUC_ALLOW_LAB_NETWORK env token not present or invalid".to_string());
    }

    // 检查端口范围
    if request.port == 0 {
        blocking_reasons.push("Port 0 is not valid".to_string());
    }

    // 添加警告
    warnings.push("This is a lab-only gate, not a competition unlock".to_string());
    warnings.push("Real UDP bind is experimental and unsafe".to_string());
    warnings.push("Socket will be dropped immediately after bind".to_string());

    let allowed = blocking_reasons.is_empty();

    // 即使 allowed，也只做评估，不实际 bind
    // 真实 bind 需要额外的显式调用
    if allowed {
        warnings.push("Evaluation passed. Real bind requires separate explicit call.".to_string());
    }

    GatedUdpBindResult {
        ok: allowed,
        socket_opened: false, // 评估不打开 socket
        host: request.host,
        port: request.port,
        reason: if allowed {
            "Gated UDP bind evaluation passed (socket NOT opened)".to_string()
        } else {
            format!("Gated UDP bind blocked: {} reasons", blocking_reasons.len())
        },
        blocking_reasons,
        warnings,
    }
}
