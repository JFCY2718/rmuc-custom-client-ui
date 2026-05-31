/**
 * Operator HUD Feedback Triage — v5.4.6
 *
 * 操作手 HUD 反馈整理模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 * 不伪造 operator feedback。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export type OperatorFeedbackStatus =
  | "WAITING_FOR_OPERATOR_INPUT"
  | "FEEDBACK_COLLECTED"
  | "TRIAGED"
  | "FIX_PLAN_READY";

export interface OperatorFeedbackTriageReport {
  version: "v5.4.6";
  status: OperatorFeedbackStatus;
  feedbackCount: number;
  issueCount: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  safety: {
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    canUseInCompetition: false;
    officialLocked: true;
    noRealNetwork: true;
  };
}

const SAFETY = {
  canConnectOfficial: false as const,
  canOpenNetworkSockets: false as const,
  canUseInCompetition: false as const,
  officialLocked: true as const,
  noRealNetwork: true as const,
};

/**
 * 创建默认反馈整理报告。
 *
 * 默认状态为 WAITING_FOR_OPERATOR_INPUT。
 * 不执行网络操作。不伪造 feedback。
 */
export function createDefaultOperatorFeedbackTriageReport(): OperatorFeedbackTriageReport {
  return {
    version: "v5.4.6",
    status: "WAITING_FOR_OPERATOR_INPUT",
    feedbackCount: 0,
    issueCount: 0,
    criticalCount: 0,
    highCount: 0,
    mediumCount: 0,
    lowCount: 0,
    safety: SAFETY,
  };
}

/**
 * 总结反馈整理报告。
 *
 * 不执行网络操作。
 */
export function summarizeOperatorFeedbackTriage(report: OperatorFeedbackTriageReport): string {
  const lines: string[] = [];
  lines.push(`反馈整理 (${report.version})`);
  lines.push(`状态: ${report.status}`);
  lines.push(`反馈数: ${report.feedbackCount}`);
  lines.push(`问题数: ${report.issueCount}`);
  lines.push(`  CRITICAL: ${report.criticalCount}`);
  lines.push(`  HIGH: ${report.highCount}`);
  lines.push(`  MEDIUM: ${report.mediumCount}`);
  lines.push(`  LOW: ${report.lowCount}`);
  lines.push(`\n安全状态:`);
  lines.push(`  canConnectOfficial: ${report.safety.canConnectOfficial}`);
  lines.push(`  canUseInCompetition: ${report.safety.canUseInCompetition}`);
  lines.push(`  noRealNetwork: ${report.safety.noRealNetwork}`);
  return lines.join("\n");
}
