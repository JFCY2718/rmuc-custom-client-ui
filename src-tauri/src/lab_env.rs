/**
 * Lab Environment — 实验室环境变量检查
 *
 * 提供 RMUC_ALLOW_LAB_NETWORK 环境变量检查。
 * 只有值严格等于 I_UNDERSTAND_THIS_IS_LAB_ONLY 才返回 true。
 * 默认 false。不在日志中输出敏感值。
 */

use serde::Serialize;

/// 环境变量名
const LAB_NETWORK_ENV_KEY: &str = "RMUC_ALLOW_LAB_NETWORK";

/// 有效的 token 值
const LAB_NETWORK_VALID_TOKEN: &str = "I_UNDERSTAND_THIS_IS_LAB_ONLY";

/// 实验室环境摘要
#[derive(Serialize)]
pub struct LabEnvSummary {
    pub env_token_present: bool,
    pub env_token_valid: bool,
    pub env_key: String,
    pub checked_at: String,
}

/// 检查实验室网络环境变量 token 是否有效
///
/// 只有值严格等于 I_UNDERSTAND_THIS_IS_LAB_ONLY 才返回 true。
/// 默认 false。不在日志中输出敏感值。
pub fn has_lab_network_env_token() -> bool {
    match std::env::var(LAB_NETWORK_ENV_KEY) {
        Ok(val) => val == LAB_NETWORK_VALID_TOKEN,
        Err(_) => false,
    }
}

/// 获取实验室环境摘要
///
/// 只输出 present/valid，不输出实际值。
pub fn get_lab_env_summary() -> LabEnvSummary {
    let present = std::env::var(LAB_NETWORK_ENV_KEY).is_ok();
    let valid = has_lab_network_env_token();

    LabEnvSummary {
        env_token_present: present,
        env_token_valid: valid,
        env_key: LAB_NETWORK_ENV_KEY.to_string(),
        checked_at: chrono_like_timestamp(),
    }
}

/// 简单时间戳（不依赖 chrono）
fn chrono_like_timestamp() -> String {
    // 使用 Rust 标准库获取秒级时间戳
    match std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH) {
        Ok(d) => format!("{}", d.as_secs()),
        Err(_) => "unknown".to_string(),
    }
}
