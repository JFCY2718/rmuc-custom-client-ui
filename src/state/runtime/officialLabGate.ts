/**
 * Official Lab Gate — 官方实验室接入门禁
 *
 * 控制 Official adapter 的启用条件。
 * 这是实验室门禁，不是比赛认证。
 *
 * 默认状态：enabled=false, dryRunOnly=true
 * 只有显式手动配置并通过 readiness 检查才能启用。
 */

import type { OfficialReadinessReport } from "../../protocol/official/officialReadiness";

export type OfficialLabGateState = {
  enabled: boolean;
  acknowledgedRisks: boolean;
  configReviewed: boolean;
  readinessPassed: boolean;
  dryRunOnly: boolean;
  reason: string;
};

export type OfficialLabGateResult = {
  allowed: boolean;
  mode: "dry-run" | "real" | "blocked";
  reason: string;
  blockingReasons: string[];
};

/**
 * 创建默认 Official Lab Gate 状态。
 * 默认 enabled=false, dryRunOnly=true。
 */
export function createDefaultOfficialLabGateState(): OfficialLabGateState {
  return {
    enabled: false,
    acknowledgedRisks: false,
    configReviewed: false,
    readinessPassed: false,
    dryRunOnly: true,
    reason: "默认未启用 Official Lab Gate",
  };
}

/**
 * 评估 Official Lab Gate 是否允许操作。
 *
 * 如果 readinessReport.canConnectOfficial=false，则 gate 必须失败。
 * 如果 dryRunOnly=true，则不得真实 connect。
 */
export function evaluateOfficialLabGate(
  readinessReport: OfficialReadinessReport,
  state: OfficialLabGateState
): OfficialLabGateResult {
  const blockingReasons: string[] = [];

  // 检查 gate 是否启用
  if (!state.enabled) {
    return {
      allowed: false,
      mode: "blocked",
      reason: "Official Lab Gate 未启用",
      blockingReasons: ["gate 未启用"],
    };
  }

  // 检查风险确认
  if (!state.acknowledgedRisks) {
    blockingReasons.push("未确认风险");
  }

  // 检查配置审查
  if (!state.configReviewed) {
    blockingReasons.push("未审查配置");
  }

  // 检查 readiness
  if (!readinessReport.canConnectOfficial) {
    blockingReasons.push("readiness 未通过: canConnectOfficial=false");
    blockingReasons.push(...readinessReport.blockingReasons);
  }

  // 如果有阻断原因，返回 blocked
  if (blockingReasons.length > 0) {
    return {
      allowed: false,
      mode: "blocked",
      reason: `Official Lab Gate 阻断: ${blockingReasons.join("; ")}`,
      blockingReasons,
    };
  }

  // 检查是否 dry-run only
  if (state.dryRunOnly) {
    return {
      allowed: true,
      mode: "dry-run",
      reason: "Official Lab Gate 允许 dry-run 模式（不连接网络）",
      blockingReasons: [],
    };
  }

  // 真实连接模式 - 当前不应该到达这里
  return {
    allowed: false,
    mode: "blocked",
    reason: "真实连接模式当前未实现",
    blockingReasons: ["真实 MQTT client 尚未实现"],
  };
}
