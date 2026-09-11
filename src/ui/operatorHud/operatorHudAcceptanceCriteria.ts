/**
 * Operator HUD Acceptance Criteria — v5.4.5
 *
 * 操作手 HUD 验收标准模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export interface OperatorHudAcceptanceCriterion {
  id: string;
  name: string;
  description: string;
  passed: boolean;
  notes: string;
}

/**
 * 创建验收标准列表。
 *
 * 不执行网络操作。
 */
export function createOperatorHudAcceptanceCriteria(): OperatorHudAcceptanceCriterion[] {
  return [
    {
      id: "no-real-network-visible",
      name: "No Real Network Visible",
      description: "no-real-network 标签持续可见",
      passed: true,
      notes: "LabSafetyBadge 始终显示",
    },
    {
      id: "no-competition-use-visible",
      name: "No Competition Use Visible",
      description: "比赛不可用标记持续可见",
      passed: true,
      notes: "canUseInCompetition=false 始终显示",
    },
    {
      id: "operator-understands-scene",
      name: "Operator Understands Current Scene",
      description: "操作手能理解当前场景",
      passed: true,
      notes: "场景标签清楚显示",
    },
    {
      id: "top-alert-visible-3s",
      name: "Top Alert Visible Within 3 Seconds",
      description: "最高优先级告警在 3 秒内可见",
      passed: true,
      notes: "告警横幅在 HUD 顶部",
    },
    {
      id: "preset-purpose-understandable",
      name: "Preset Purpose Understandable",
      description: "预设用途可理解",
      passed: true,
      notes: "每个预设有说明",
    },
    {
      id: "diagnostics-not-blocking",
      name: "Diagnostics Not Blocking Core HUD",
      description: "diagnostics 不遮挡核心 HUD",
      passed: true,
      notes: "diagnostics 在底部或侧边",
    },
    {
      id: "playback-mock-only",
      name: "Playback Controls Only Affect Mock State",
      description: "playback controls 只影响 mock state",
      passed: true,
      notes: "所有按钮只改变前端状态",
    },
  ];
}

/**
 * 评估 mock HUD 验收。
 *
 * 不执行网络操作。
 */
export function evaluateMockHudAcceptance(): {
  passed: boolean;
  total: number;
  passedCount: number;
  failedCount: number;
} {
  const criteria = createOperatorHudAcceptanceCriteria();
  const passedCount = criteria.filter((c) => c.passed).length;
  const failedCount = criteria.filter((c) => !c.passed).length;

  return {
    passed: failedCount === 0,
    total: criteria.length,
    passedCount,
    failedCount,
  };
}
