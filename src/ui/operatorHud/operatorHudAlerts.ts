/**
 * Operator HUD Alerts — v5.4.3
 *
 * 操作手 HUD 告警模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export type OperatorHudAlertLevel = "info" | "warning" | "error" | "critical";

export interface OperatorHudAlert {
  id: string;
  level: OperatorHudAlertLevel;
  category: string;
  message: string;
  timestamp: number;
  active: boolean;
}

/**
 * 创建低血量告警。
 */
export function createLowHpAlert(robotName: string, hp: number, maxHp: number): OperatorHudAlert {
  return {
    id: `low-hp-${robotName}-${Date.now()}`,
    level: hp < maxHp * 0.1 ? "critical" : "warning",
    category: "robot",
    message: `${robotName} 血量低: ${hp}/${maxHp}`,
    timestamp: Date.now(),
    active: true,
  };
}

/**
 * 创建离线告警。
 */
export function createOfflineAlert(robotName: string): OperatorHudAlert {
  return {
    id: `offline-${robotName}-${Date.now()}`,
    level: "error",
    category: "network",
    message: `${robotName} 离线`,
    timestamp: Date.now(),
    active: true,
  };
}

/**
 * 创建雷达预警。
 */
export function createRadarWarningAlert(enemyCount: number, warningLevel: "low" | "medium" | "high"): OperatorHudAlert {
  return {
    id: `radar-warning-${Date.now()}`,
    level: warningLevel === "high" ? "critical" : warningLevel === "medium" ? "warning" : "info",
    category: "radar",
    message: `雷达预警: ${enemyCount} 个敌方单位 (${warningLevel})`,
    timestamp: Date.now(),
    active: true,
  };
}

/**
 * 创建无真实网络告警。
 */
export function createNoRealNetworkAlert(): OperatorHudAlert {
  return {
    id: `no-real-network-${Date.now()}`,
    level: "info",
    category: "safety",
    message: "No real network — mock data only",
    timestamp: Date.now(),
    active: true,
  };
}

/**
 * 总结活跃告警。
 */
export function summarizeActiveAlerts(alerts: OperatorHudAlert[]): string {
  const active = alerts.filter((a) => a.active);
  if (active.length === 0) return "无活跃告警";

  const lines: string[] = [];
  lines.push(`活跃告警: ${active.length}`);
  for (const alert of active) {
    lines.push(`  [${alert.level.toUpperCase()}] ${alert.category}: ${alert.message}`);
  }
  return lines.join("\n");
}
