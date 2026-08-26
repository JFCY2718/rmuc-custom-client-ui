/**
 * Network Lab Guard — 网络实验室门禁
 *
 * This guard prevents real socket operations until an explicit lab gate is implemented.
 * All network operations are blocked by default.
 *
 * 不打开 socket，不连接网络，不做真实解码。
 *
 * 现状说明：本模块中除 default_network_lab_guard 外的判定函数目前都没有被
 * 任何 Tauri command 调用——后端只把门禁状态透传给前端，真正的授权校验发生在
 * src/protocol/official/labAuthorizationVerifier.ts。这些函数是为后端侧校验
 * 预留的，接通前用 #[allow(dead_code)] 显式标注，以免被误认为已经生效。
 */
use serde::Serialize;

/// 网络实验室门禁状态
#[derive(Serialize, Clone)]
pub struct NetworkLabGuardState {
    pub enabled: bool,
    pub dry_run_only: bool,
    pub allow_udp_bind: bool,
    pub allow_mqtt_tcp_connect: bool,
    pub allow_hevc_decode: bool,
    pub reason: String,
}

/// UDP 实验室权限评估结果
#[derive(Serialize)]
#[allow(dead_code)] // 未接通：见模块头注释
pub struct LabPermissionResult {
    pub allowed: bool,
    pub dry_run_only: bool,
    pub reason: String,
}

/// 默认网络实验室门禁状态
///
/// 默认全部禁用，dry_run_only = true。
pub fn default_network_lab_guard() -> NetworkLabGuardState {
    NetworkLabGuardState {
        enabled: false,
        dry_run_only: true,
        allow_udp_bind: false,
        allow_mqtt_tcp_connect: false,
        allow_hevc_decode: false,
        reason: "Default guard: all network operations disabled".to_string(),
    }
}

/// 评估 UDP 实验室权限
///
/// 当前永远返回 allowed=false，dry_run_only=true。
#[allow(dead_code)] // 未接通：见模块头注释
pub fn evaluate_udp_lab_permission(guard: &NetworkLabGuardState) -> LabPermissionResult {
    if !guard.enabled {
        return LabPermissionResult {
            allowed: false,
            dry_run_only: true,
            reason: "Network lab guard not enabled".to_string(),
        };
    }

    if guard.dry_run_only {
        return LabPermissionResult {
            allowed: false,
            dry_run_only: true,
            reason: "Dry-run only mode: UDP bind not permitted".to_string(),
        };
    }

    if !guard.allow_udp_bind {
        return LabPermissionResult {
            allowed: false,
            dry_run_only: false,
            reason: "UDP bind not allowed by guard policy".to_string(),
        };
    }

    // 当前不应该到达这里
    LabPermissionResult {
        allowed: false,
        dry_run_only: true,
        reason: "UDP bind not implemented".to_string(),
    }
}

/// 评估 MQTT TCP 实验室权限
///
/// 当前永远返回 allowed=false，dry_run_only=true。
#[allow(dead_code)] // 未接通：见模块头注释
pub fn evaluate_mqtt_lab_permission(guard: &NetworkLabGuardState) -> LabPermissionResult {
    if !guard.enabled {
        return LabPermissionResult {
            allowed: false,
            dry_run_only: true,
            reason: "Network lab guard not enabled".to_string(),
        };
    }

    if guard.dry_run_only {
        return LabPermissionResult {
            allowed: false,
            dry_run_only: true,
            reason: "Dry-run only mode: MQTT TCP connect not permitted".to_string(),
        };
    }

    if !guard.allow_mqtt_tcp_connect {
        return LabPermissionResult {
            allowed: false,
            dry_run_only: false,
            reason: "MQTT TCP connect not allowed by guard policy".to_string(),
        };
    }

    // 当前不应该到达这里
    LabPermissionResult {
        allowed: false,
        dry_run_only: true,
        reason: "MQTT TCP connect not implemented".to_string(),
    }
}

/// 评估 HEVC 解码实验室权限
///
/// 当前永远返回 allowed=false，dry_run_only=true。
#[allow(dead_code)] // 未接通：见模块头注释
pub fn evaluate_hevc_lab_permission(guard: &NetworkLabGuardState) -> LabPermissionResult {
    if !guard.enabled {
        return LabPermissionResult {
            allowed: false,
            dry_run_only: true,
            reason: "Network lab guard not enabled".to_string(),
        };
    }

    if guard.dry_run_only {
        return LabPermissionResult {
            allowed: false,
            dry_run_only: true,
            reason: "Dry-run only mode: HEVC decode not permitted".to_string(),
        };
    }

    if !guard.allow_hevc_decode {
        return LabPermissionResult {
            allowed: false,
            dry_run_only: false,
            reason: "HEVC decode not allowed by guard policy".to_string(),
        };
    }

    // 当前不应该到达这里
    LabPermissionResult {
        allowed: false,
        dry_run_only: true,
        reason: "HEVC decode not implemented".to_string(),
    }
}

/// 实验室网络解锁请求
#[derive(Serialize)]
#[allow(dead_code)] // 未接通：见模块头注释
pub struct LabNetworkUnlockRequest {
    pub requested_operation: String,
    pub acknowledged_risk: bool,
    pub dry_run_only: bool,
    pub operator_note: String,
    pub env_allow_token_present: bool,
}

/// 实验室网络解锁决策
#[derive(Serialize)]
#[allow(dead_code)] // 未接通：见模块头注释
pub struct LabNetworkDecision {
    pub allowed: bool,
    pub operation: String,
    pub reason: String,
    pub blocking_reasons: Vec<String>,
    pub warnings: Vec<String>,
}

/// 评估实验室网络解锁请求
///
/// This is not a competition unlock. It only gates lab-only network experiments.
///
/// 规则：
/// - 默认 allowed=false
/// - dry_run_only=true 时 allowed=false
/// - acknowledged_risk=false 时 allowed=false
/// - env_allow_token_present=false 时 allowed=false
/// - operation 未识别时 allowed=false
/// - 即使 allowed=true，也只能代表"实验室代码路径允许继续"，不代表比赛可用
#[allow(dead_code)] // 未接通：见模块头注释
pub fn evaluate_lab_network_unlock(request: LabNetworkUnlockRequest) -> LabNetworkDecision {
    let mut blocking_reasons: Vec<String> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();

    // 检查 dry_run_only
    if request.dry_run_only {
        blocking_reasons.push("dry_run_only=true: real operations not permitted".to_string());
    }

    // 检查 acknowledged_risk
    if !request.acknowledged_risk {
        blocking_reasons.push("Risk not acknowledged".to_string());
    }

    // 检查 env token
    if !request.env_allow_token_present {
        blocking_reasons
            .push("RMUC_ALLOW_LAB_NETWORK env token not present or invalid".to_string());
    }

    // 检查 operation
    let valid_operations = ["udp_bind", "mqtt_tcp_connect"];
    if !valid_operations.contains(&request.requested_operation.as_str()) {
        blocking_reasons.push(format!(
            "Unknown operation: '{}'. Valid: {:?}",
            request.requested_operation, valid_operations
        ));
    }

    // 添加警告
    warnings.push("This is a lab-only gate, not a competition unlock".to_string());
    warnings.push("Real network operations are experimental and unsafe".to_string());

    let allowed = blocking_reasons.is_empty();

    LabNetworkDecision {
        allowed,
        operation: request.requested_operation,
        reason: if allowed {
            "Lab network gate passed (NOT a competition unlock)".to_string()
        } else {
            format!(
                "Lab network gate blocked: {} reasons",
                blocking_reasons.len()
            )
        },
        blocking_reasons,
        warnings,
    }
}
