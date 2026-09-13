/**
 * Operator HUD Timeline — v5.4.4
 *
 * 操作手 HUD 时间线模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

import type { OperatorHudScene } from "./operatorHudScenes";

export interface OperatorHudTimelineEvent {
  id: string;
  timestamp: number;
  scene: OperatorHudScene;
  category: string;
  message: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
}

export interface OperatorHudTimelineTrack {
  events: OperatorHudTimelineEvent[];
  currentIndex: number;
}

/**
 * 创建 mock 比赛时间线。
 *
 * 不执行网络操作。
 */
export function createMockMatchTimeline(): OperatorHudTimelineTrack {
  return {
    events: [
      {
        id: "tl-001",
        timestamp: 0,
        scene: "PRE_MATCH_CHECK",
        category: "match",
        message: "比赛开始 — 赛前检查",
        priority: "INFO",
      },
      {
        id: "tl-002",
        timestamp: 10,
        scene: "PRE_MATCH_CHECK",
        category: "system",
        message: "所有机器人在线，设备校准完成",
        priority: "LOW",
      },
      {
        id: "tl-003",
        timestamp: 30,
        scene: "NORMAL_MATCH",
        category: "match",
        message: "倒计时结束，比赛正式开始",
        priority: "MEDIUM",
      },
      {
        id: "tl-004",
        timestamp: 60,
        scene: "NORMAL_MATCH",
        category: "score",
        message: "蓝方得分: 4 — 红方得分: 2",
        priority: "LOW",
      },
      {
        id: "tl-005",
        timestamp: 90,
        scene: "NORMAL_MATCH",
        category: "buff",
        message: "增益区 A 被蓝方占领",
        priority: "MEDIUM",
      },
      {
        id: "tl-006",
        timestamp: 120,
        scene: "RADAR_WARNING",
        category: "radar",
        message: "⚠️ 雷达预警: 3 个敌方单位接近 (high)",
        priority: "HIGH",
      },
      {
        id: "tl-007",
        timestamp: 130,
        scene: "RADAR_WARNING",
        category: "radar",
        message: "敌方英雄进入攻击范围",
        priority: "HIGH",
      },
      {
        id: "tl-008",
        timestamp: 150,
        scene: "NORMAL_MATCH",
        category: "combat",
        message: "步兵2 击毁敌方步兵2",
        priority: "MEDIUM",
      },
      {
        id: "tl-009",
        timestamp: 180,
        scene: "LOW_HP_OR_OFFLINE",
        category: "robot",
        message: "⚠️ 英雄血量极低 (30/600)",
        priority: "CRITICAL",
      },
      {
        id: "tl-010",
        timestamp: 185,
        scene: "LOW_HP_OR_OFFLINE",
        category: "robot",
        message: "⚠️ 步兵2 离线",
        priority: "CRITICAL",
      },
      {
        id: "tl-011",
        timestamp: 200,
        scene: "NORMAL_MATCH",
        category: "score",
        message: "蓝方得分: 12 — 红方得分: 8",
        priority: "LOW",
      },
      {
        id: "tl-012",
        timestamp: 240,
        scene: "NORMAL_MATCH",
        category: "buff",
        message: "增益区 B 被红方占领",
        priority: "MEDIUM",
      },
      {
        id: "tl-013",
        timestamp: 285,
        scene: "DIAGNOSTICS_REPLAY",
        category: "match",
        message: "比赛结束 — 蓝方胜利",
        priority: "MEDIUM",
      },
      {
        id: "tl-014",
        timestamp: 290,
        scene: "DIAGNOSTICS_REPLAY",
        category: "diagnostics",
        message: "诊断回放开始 — 20 个事件",
        priority: "INFO",
      },
      {
        id: "tl-015",
        timestamp: 300,
        scene: "LAB_DRY_RUN",
        category: "safety",
        message: "Lab Dry-Run: mock data only, no real network",
        priority: "INFO",
      },
    ],
    currentIndex: 0,
  };
}

/**
 * 获取指定场景的时间线事件。
 *
 * 不执行网络操作。
 */
export function getTimelineEventsForScene(
  timeline: OperatorHudTimelineTrack,
  scene: OperatorHudScene
): OperatorHudTimelineEvent[] {
  return timeline.events.filter((e) => e.scene === scene);
}

/**
 * 总结时间线事件。
 *
 * 不执行网络操作。
 */
export function summarizeTimelineEvent(event: OperatorHudTimelineEvent): string {
  return `[${event.priority}] ${event.category}: ${event.message}`;
}
