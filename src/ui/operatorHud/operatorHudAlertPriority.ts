/**
 * Operator HUD Alert Priority — v5.4.4
 *
 * 操作手 HUD 告警优先级模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

import type { OperatorHudAlert } from "./operatorHudAlerts";

export type OperatorHudAlertPriority = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

const PRIORITY_ORDER: Record<OperatorHudAlertPriority, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
  INFO: 4,
};

const PRIORITY_COLORS: Record<OperatorHudAlertPriority, string> = {
  CRITICAL: "#e74c3c",
  HIGH: "#e67e22",
  MEDIUM: "#f39c12",
  LOW: "#3498db",
  INFO: "#95a5a6",
};

const PRIORITY_LABELS: Record<OperatorHudAlertPriority, string> = {
  CRITICAL: "严重",
  HIGH: "高",
  MEDIUM: "中",
  LOW: "低",
  INFO: "信息",
};

/**
 * 排序告警列表。
 *
 * 按优先级从高到低排序。
 * 不执行网络操作。
 */
export function rankOperatorHudAlerts(alerts: OperatorHudAlert[]): OperatorHudAlert[] {
  return [...alerts]
    .filter((a) => a.active)
    .sort((a, b) => {
      const pa = mapAlertLevelToPriority(a.level);
      const pb = mapAlertLevelToPriority(b.level);
      return PRIORITY_ORDER[pa] - PRIORITY_ORDER[pb];
    });
}

/**
 * 获取最高优先级告警。
 *
 * 不执行网络操作。
 */
export function getTopPriorityAlert(alerts: OperatorHudAlert[]): OperatorHudAlert | null {
  const ranked = rankOperatorHudAlerts(alerts);
  return ranked.length > 0 ? ranked[0] : null;
}

/**
 * 总结告警优先级。
 *
 * 不执行网络操作。
 */
export function summarizeAlertPriority(alerts: OperatorHudAlert[]): string {
  const ranked = rankOperatorHudAlerts(alerts);
  if (ranked.length === 0) return "无活跃告警";

  const lines: string[] = [];
  lines.push(`告警优先级排序 (${ranked.length} 个):`);
  for (const alert of ranked) {
    const priority = mapAlertLevelToPriority(alert.level);
    lines.push(`  [${priority}] ${alert.category}: ${alert.message}`);
  }
  return lines.join("\n");
}

/**
 * 创建告警优先级图例。
 *
 * 不执行网络操作。
 */
export function createAlertPriorityLegend(): {
  priority: OperatorHudAlertPriority;
  label: string;
  color: string;
  description: string;
}[] {
  return [
    {
      priority: "CRITICAL",
      label: PRIORITY_LABELS.CRITICAL,
      color: PRIORITY_COLORS.CRITICAL,
      description: "机器人掉线 / safety gate broken",
    },
    {
      priority: "HIGH",
      label: PRIORITY_LABELS.HIGH,
      color: PRIORITY_COLORS.HIGH,
      description: "雷达预警 / 低血量",
    },
    {
      priority: "MEDIUM",
      label: PRIORITY_LABELS.MEDIUM,
      color: PRIORITY_COLORS.MEDIUM,
      description: "buff zone / diagnostics warning",
    },
    {
      priority: "LOW",
      label: PRIORITY_LABELS.LOW,
      color: PRIORITY_COLORS.LOW,
      description: "mock replay note",
    },
    {
      priority: "INFO",
      label: PRIORITY_LABELS.INFO,
      color: PRIORITY_COLORS.INFO,
      description: "no real network / dry-run",
    },
  ];
}

/**
 * 映射告警级别到优先级。
 */
function mapAlertLevelToPriority(level: OperatorHudAlert["level"]): OperatorHudAlertPriority {
  switch (level) {
    case "critical":
      return "CRITICAL";
    case "error":
      return "HIGH";
    case "warning":
      return "MEDIUM";
    case "info":
      return "INFO";
    default:
      return "INFO";
  }
}

/**
 * 获取告警级别对应的颜色。
 *
 * 此前 OperatorHudPreview 在多处用 alert.level 三元表达式重复推导颜色，
 * 其中一处把 "error" 写成了 #c0392b，与本模块 HIGH 优先级的 #e67e22 不一致
 * （同一级别在同一屏幕的不同位置显示成两种颜色）。统一走这个函数，颜色只有
 * PRIORITY_COLORS 一个来源。
 */
export function getAlertLevelColor(level: OperatorHudAlert["level"]): string {
  return PRIORITY_COLORS[mapAlertLevelToPriority(level)];
}

export { PRIORITY_COLORS, PRIORITY_LABELS };
