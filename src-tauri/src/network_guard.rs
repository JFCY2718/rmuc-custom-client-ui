/**
 * Network Lab Guard — 网络实验室门禁
 *
 * This guard prevents real socket operations until an explicit lab gate is implemented.
 * All network operations are blocked by default.
 *
 * 不打开 socket，不连接网络，不做真实解码。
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
