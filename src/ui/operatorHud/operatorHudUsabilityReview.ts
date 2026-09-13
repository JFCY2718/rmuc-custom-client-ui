/**
 * Operator HUD Usability Review — v5.4.5
 *
 * 操作手 HUD 可用性评审模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export type OperatorHudUsabilityCategory =
  | "LAYOUT_CLARITY"
  | "ALERT_VISIBILITY"
  | "SCENARIO_PLAYBACK_CLARITY"
  | "PRESET_SUITABILITY"
  | "SAFETY_VISIBILITY"
  | "DIAGNOSTICS_READABILITY";

export interface OperatorHudUsabilityReviewItem {
  category: OperatorHudUsabilityCategory;
  question: string;
  rating: 1 | 2 | 3 | 4 | 5;
  notes: string;
}

/**
 * 创建可用性评审列表。
 *
 * 不执行网络操作。
 */
export function createOperatorHudUsabilityReview(): OperatorHudUsabilityReviewItem[] {
  return [
    {
      category: "LAYOUT_CLARITY",
      question: "HUD 布局是否清晰易读？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "LAYOUT_CLARITY",
      question: "组件位置是否合理？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "ALERT_VISIBILITY",
      question: "CRITICAL 告警是否在 3 秒内可见？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "ALERT_VISIBILITY",
      question: "告警颜色是否一致且醒目？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "ALERT_VISIBILITY",
      question: "告警是否遮挡核心 HUD 信息？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "SCENARIO_PLAYBACK_CLARITY",
      question: "Play/Pause/Reset 按钮是否清楚？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "SCENARIO_PLAYBACK_CLARITY",
      question: "场景切换是否可理解？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "SCENARIO_PLAYBACK_CLARITY",
      question: "timeline 事件是否清楚？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "PRESET_SUITABILITY",
      question: "预设是否符合操作习惯？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "PRESET_SUITABILITY",
      question: "预设说明是否清楚？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "SAFETY_VISIBILITY",
      question: "no-real-network 标签是否持续可见？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "SAFETY_VISIBILITY",
      question: "是否可能误以为可以比赛？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "DIAGNOSTICS_READABILITY",
      question: "diagnostics 是否不遮挡核心 HUD？",
      rating: 3,
      notes: "待操作手评审",
    },
    {
      category: "DIAGNOSTICS_READABILITY",
      question: "diagnostics 信息是否易读？",
      rating: 3,
      notes: "待操作手评审",
    },
  ];
}

/**
 * 总结可用性评审。
 *
 * 不执行网络操作。
 */
export function summarizeUsabilityReview(items: OperatorHudUsabilityReviewItem[]): string {
  const lines: string[] = [];
  lines.push(`可用性评审 (${items.length} 项):`);

  const categories = [...new Set(items.map((i) => i.category))];
  for (const cat of categories) {
    const catItems = items.filter((i) => i.category === cat);
    const avg = catItems.reduce((sum, i) => sum + i.rating, 0) / catItems.length;
    lines.push(`  ${cat}: 平均 ${avg.toFixed(1)}/5`);
  }

  return lines.join("\n");
}
