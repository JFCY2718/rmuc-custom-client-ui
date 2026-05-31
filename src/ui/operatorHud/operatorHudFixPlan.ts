/**
 * Operator HUD Fix Plan — v5.4.6
 *
 * 操作手 HUD 修复计划模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 * 不伪造 operator feedback。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

import type { OperatorHudIssue, OperatorHudIssueSeverity } from "./operatorHudIssueRegister";

export interface OperatorHudFixPlanItem {
  issueId: string;
  severity: OperatorHudIssueSeverity;
  description: string;
  proposedFix: string;
  targetVersion: string;
  status: "PLANNED" | "IN_PROGRESS" | "DONE";
}

export interface OperatorHudFixPlan {
  version: "v5.4.6";
  status: "WAITING_FOR_OPERATOR_FEEDBACK" | "PLAN_READY" | "IN_PROGRESS" | "DONE";
  items: OperatorHudFixPlanItem[];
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
 * 创建空修复计划。
 *
 * 如果没有 issue，fix plan 必须为空或 WAITING_FOR_OPERATOR_FEEDBACK。
 * 不执行网络操作。
 */
export function createEmptyOperatorHudFixPlan(): OperatorHudFixPlan {
  return {
    version: "v5.4.6",
    status: "WAITING_FOR_OPERATOR_FEEDBACK",
    items: [],
    safety: SAFETY,
  };
}

/**
 * 从问题列表创建修复计划。
 *
 * 不执行网络操作。
 */
export function createFixPlanFromIssues(issues: OperatorHudIssue[]): OperatorHudFixPlan {
  const items: OperatorHudFixPlanItem[] = issues.map((issue) => ({
    issueId: issue.id,
    severity: issue.severity,
    description: `${issue.category}: ${issue.proposedFix}`,
    proposedFix: issue.proposedFix,
    targetVersion: "v5.4.7",
    status: "PLANNED" as const,
  }));

  return {
    version: "v5.4.6",
    status: items.length > 0 ? "PLAN_READY" : "WAITING_FOR_OPERATOR_FEEDBACK",
    items,
    safety: SAFETY,
  };
}

/**
 * 总结修复计划。
 *
 * 不执行网络操作。
 */
export function summarizeOperatorHudFixPlan(plan: OperatorHudFixPlan): string {
  const lines: string[] = [];
  lines.push(`修复计划 (${plan.version})`);
  lines.push(`状态: ${plan.status}`);
  lines.push(`修复项数: ${plan.items.length}`);

  if (plan.items.length === 0) {
    lines.push("当前没有修复项（等待人工反馈）");
  } else {
    for (const item of plan.items) {
      lines.push(`  [${item.severity}] ${item.description} → ${item.targetVersion}`);
    }
  }

  lines.push(`\n安全状态:`);
  lines.push(`  canConnectOfficial: ${plan.safety.canConnectOfficial}`);
  lines.push(`  canUseInCompetition: ${plan.safety.canUseInCompetition}`);
  lines.push(`  noRealNetwork: ${plan.safety.noRealNetwork}`);
  return lines.join("\n");
}
