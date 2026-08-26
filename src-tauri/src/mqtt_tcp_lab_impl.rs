/**
 * GATED LAB ONLY. Do not call from UI without NetworkLabGuard and RMUC_ALLOW_LAB_NETWORK.
 *
 * MQTT TCP Lab Implementation — MQTT TCP 实验室实现
 *
 * 这是第一个包含真实 TcpStream connect 代码路径的文件，但默认绝不执行。
 * 所有真实 connect 操作必须经过：
 * - acknowledged_risk=true
 * - dry_run_only=false
 * - env token 有效
 * - NetworkLabGuard decision allowed=true
 *
 * 即使 allowed=true，connect 后立即 drop stream，不读写协议。
 * 不得 publish/subscribe。不得绕过 OfficialReadiness。
 */
use serde::Serialize;

/// Gated TCP connect 请求
#[derive(Serialize)]
pub struct GatedTcpConnectRequest {
    pub host: String,
    pub port: u16,
    pub acknowledged_risk: bool,
    pub dry_run_only: bool,
    pub operator_note: String,
}

/// Gated TCP connect 结果
#[derive(Serialize)]
pub struct GatedTcpConnectResult {
    pub ok: bool,
    pub tcp_connected: bool,
    pub host: String,
    pub port: u16,
    pub reason: String,
    pub blocking_reasons: Vec<String>,
    pub warnings: Vec<String>,
}

/// 评估 gated MQTT TCP connect 请求
///
/// 默认不得调用 TcpStream::connect。
/// 仅当 acknowledged_risk=true, dry_run_only=false, env token 有效,
/// NetworkLabGuard decision allowed=true 才允许进入真实 connect 代码分支。
///
/// 如果实现真实 connect 分支，必须使用短 timeout，且连接后立即 drop stream，不读写协议。
/// 不得 publish/subscribe。不得绕过 OfficialReadiness。
pub fn evaluate_gated_mqtt_tcp_connect_request(
    request: GatedTcpConnectRequest,
) -> GatedTcpConnectResult {
    let mut blocking_reasons: Vec<String> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();

    // 检查 dry_run_only
    if request.dry_run_only {
        blocking_reasons.push("dry_run_only=true: real TCP connect not permitted".to_string());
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
    warnings.push("Real TCP connect is experimental and unsafe".to_string());
    warnings.push("Stream will be dropped immediately after connect".to_string());
    warnings.push("No MQTT publish/subscribe will be performed".to_string());

    let allowed = blocking_reasons.is_empty();

    // 即使 allowed，也只做评估，不实际 connect
    // 真实 connect 需要额外的显式调用
    if allowed {
        warnings
            .push("Evaluation passed. Real connect requires separate explicit call.".to_string());
    }

    GatedTcpConnectResult {
        ok: allowed,
        tcp_connected: false, // 评估不连接
        host: request.host,
        port: request.port,
        reason: if allowed {
            "Gated TCP connect evaluation passed (NOT connected)".to_string()
        } else {
            format!(
                "Gated TCP connect blocked: {} reasons",
                blocking_reasons.len()
            )
        },
        blocking_reasons,
        warnings,
    }
}
