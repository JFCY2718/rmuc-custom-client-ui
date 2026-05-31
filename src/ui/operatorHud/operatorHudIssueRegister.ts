/**
 * Operator HUD Issue Register — v5.4.6
 *
 * 操作手 HUD 问题登记模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 * 不伪造 operator feedback。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export type OperatorHudIssueSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export type OperatorHudIssueCategory =
  | "LAYOUT_ISSUE"
  | "ALERT_ISSUE"
  | "PRESET_ISSUE"
  | "SCENE_PLAYBACK_ISSUE"
  | "DIAGNOSTICS_ISSUE"
  | "SAFETY_VISIBILITY_ISSUE"
  | "TEXT_CLARITY_ISSUE";

export interface OperatorHudIssue {
  id: string;
  sourceFeedback: string;
  severity: OperatorHudIssueSeverity;
  category: OperatorHudIssueCategory;
  affectedPreset: string;
  affectedScene: string;
  proposedFix: string;
  status: "OPEN" | "IN_PROGRESS" | "FIXED" | "WONT_FIX";
}

export interface OperatorHudIssueRegister {
  version: "v5.4.6";
  issues: OperatorHudIssue[];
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
 * 创建空问题登记。
 *
 * 默认 issue register 为空，不得伪造问题。
 * 不执行网络操作。
 */
export function createEmptyOperatorHudIssueRegister(): OperatorHudIssueRegister {
  return {
    version: "v5.4.6",
    issues: [],
    safety: SAFETY,
  };
}

/**
 * 总结问题登记。
 *
 * 不执行网络操作。
 */
export function summarizeOperatorHudIssueRegister(register: OperatorHudIssueRegister): string {
  const lines: string[] = [];
  lines.push(`问题登记 (${register.version})`);
  lines.push(`问题数: ${register.issues.length}`);

  if (register.issues.length === 0) {
    lines.push("当前没有问题（等待人工反馈）");
  } else {
    const bySeverity = {
      CRITICAL: register.issues.filter((i) => i.severity === "CRITICAL").length,
      HIGH: register.issues.filter((i) => i.severity === "HIGH").length,
      MEDIUM: register.issues.filter((i) => i.severity === "MEDIUM").length,
      LOW: register.issues.filter((i) => i.severity === "LOW").length,
    };
    lines.push(`  CRITICAL: ${bySeverity.CRITICAL}`);
    lines.push(`  HIGH: ${bySeverity.HIGH}`);
    lines.push(`  MEDIUM: ${bySeverity.MEDIUM}`);
    lines.push(`  LOW: ${bySeverity.LOW}`);
  }

  lines.push(`\n安全状态:`);
  lines.push(`  canConnectOfficial: ${register.safety.canConnectOfficial}`);
  lines.push(`  canUseInCompetition: ${register.safety.canUseInCompetition}`);
  lines.push(`  noRealNetwork: ${register.safety.noRealNetwork}`);
  return lines.join("\n");
}
