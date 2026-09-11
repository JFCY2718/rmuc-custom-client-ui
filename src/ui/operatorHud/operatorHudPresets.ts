/**
 * Operator HUD Presets — v5.4.2
 *
 * 操作手 HUD 预设模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

import type { OperatorHudLayout } from "./operatorHudLayout";
import type { OperatorHudScene } from "./operatorHudScenes";

export interface OperatorHudPreset {
  id: string;
  name: string;
  description: string;
  scene: OperatorHudScene;
  layout: OperatorHudLayout;
}

const SAFETY = {
  canConnectOfficial: false as const,
  canOpenNetworkSockets: false as const,
  canUseInCompetition: false as const,
  officialLocked: true as const,
  noRealNetwork: true as const,
};

/**
 * 创建默认预设。
 */
export function createDefaultPreset(): OperatorHudPreset {
  return {
    id: "default",
    name: "默认布局",
    description: "通用布局，所有组件均匀分布",
    scene: "NORMAL_MATCH",
    layout: {
      version: "v5.4.2",
      name: "Default",
      description: "默认操作手 HUD 布局",
      canvasWidth: 1920,
      canvasHeight: 1080,
      components: [],
      safety: SAFETY,
    },
  };
}

/**
 * 创建视频优先预设。
 */
export function createVideoFirstPreset(): OperatorHudPreset {
  return {
    id: "video-first",
    name: "视频优先",
    description: "视频占主区域，状态卡缩小到角落",
    scene: "NORMAL_MATCH",
    layout: {
      version: "v5.4.2",
      name: "VideoFirst",
      description: "视频优先布局",
      canvasWidth: 1920,
      canvasHeight: 1080,
      components: [
        {
          id: "video-main",
          type: "VIDEO_OVERLAY_BOX",
          label: "主视频",
          x: 0,
          y: 0,
          width: 1920,
          height: 900,
          visible: true,
          locked: false,
        },
        {
          id: "status-mini",
          type: "STATUS_CARD",
          label: "状态",
          x: 10,
          y: 910,
          width: 300,
          height: 80,
          visible: true,
          locked: false,
        },
        {
          id: "alert-mini",
          type: "ALERT_BANNER",
          label: "告警",
          x: 320,
          y: 910,
          width: 600,
          height: 40,
          visible: true,
          locked: false,
        },
        {
          id: "lab-badge",
          type: "LAB_SAFETY_BADGE",
          label: "Lab Safe",
          x: 1700,
          y: 910,
          width: 200,
          height: 40,
          visible: true,
          locked: false,
        },
      ],
      safety: SAFETY,
    },
  };
}

/**
 * 创建雷达优先预设。
 */
export function createRadarFirstPreset(): OperatorHudPreset {
  return {
    id: "radar-first",
    name: "雷达优先",
    description: "小地图占主区域，机器人卡围绕地图",
    scene: "RADAR_WARNING",
    layout: {
      version: "v5.4.2",
      name: "RadarFirst",
      description: "雷达优先布局",
      canvasWidth: 1920,
      canvasHeight: 1080,
      components: [
        {
          id: "map-main",
          type: "MINI_MAP_PLACEHOLDER",
          label: "大地图",
          x: 300,
          y: 50,
          width: 1000,
          height: 800,
          visible: true,
          locked: false,
        },
        {
          id: "robot-left-1",
          type: "ROBOT_CARD",
          label: "英雄",
          x: 10,
          y: 50,
          width: 280,
          height: 120,
          visible: true,
          locked: false,
        },
        {
          id: "robot-left-2",
          type: "ROBOT_CARD",
          label: "工程",
          x: 10,
          y: 180,
          width: 280,
          height: 120,
          visible: true,
          locked: false,
        },
        {
          id: "robot-right-1",
          type: "ROBOT_CARD",
          label: "步兵",
          x: 1310,
          y: 50,
          width: 280,
          height: 120,
          visible: true,
          locked: false,
        },
        {
          id: "robot-right-2",
          type: "ROBOT_CARD",
          label: "哨兵",
          x: 1310,
          y: 180,
          width: 280,
          height: 120,
          visible: true,
          locked: false,
        },
        {
          id: "alert-top",
          type: "ALERT_BANNER",
          label: "告警",
          x: 300,
          y: 10,
          width: 1000,
          height: 40,
          visible: true,
          locked: false,
        },
        {
          id: "status-bottom",
          type: "STATUS_CARD",
          label: "状态",
          x: 300,
          y: 860,
          width: 1000,
          height: 80,
          visible: true,
          locked: false,
        },
        {
          id: "lab-badge",
          type: "LAB_SAFETY_BADGE",
          label: "Lab Safe",
          x: 1700,
          y: 10,
          width: 200,
          height: 40,
          visible: true,
          locked: false,
        },
      ],
      safety: SAFETY,
    },
  };
}

/**
 * 创建哨兵聚焦预设。
 */
export function createSentinelFocusPreset(): OperatorHudPreset {
  return {
    id: "sentinel-focus",
    name: "哨兵聚焦",
    description: "哨兵状态突出显示，哨兵控制命令区域",
    scene: "NORMAL_MATCH",
    layout: {
      version: "v5.4.2",
      name: "SentinelFocus",
      description: "哨兵聚焦布局",
      canvasWidth: 1920,
      canvasHeight: 1080,
      components: [
        {
          id: "sentinel-main",
          type: "ROBOT_CARD",
          label: "哨兵",
          x: 10,
          y: 10,
          width: 400,
          height: 200,
          visible: true,
          locked: false,
        },
        {
          id: "sentinel-hp",
          type: "STATUS_CARD",
          label: "哨兵血量",
          x: 10,
          y: 220,
          width: 400,
          height: 80,
          visible: true,
          locked: false,
        },
        {
          id: "video-main",
          type: "VIDEO_OVERLAY_BOX",
          label: "哨兵视角",
          x: 420,
          y: 10,
          width: 1000,
          height: 600,
          visible: true,
          locked: false,
        },
        {
          id: "mini-map",
          type: "MINI_MAP_PLACEHOLDER",
          label: "小地图",
          x: 420,
          y: 620,
          width: 500,
          height: 400,
          visible: true,
          locked: false,
        },
        {
          id: "event-timeline",
          type: "EVENT_TIMELINE",
          label: "事件",
          x: 930,
          y: 620,
          width: 490,
          height: 400,
          visible: true,
          locked: false,
        },
        {
          id: "alert-banner",
          type: "ALERT_BANNER",
          label: "告警",
          x: 1430,
          y: 10,
          width: 480,
          height: 40,
          visible: true,
          locked: false,
        },
        {
          id: "diagnostics",
          type: "DIAGNOSTICS_BADGE",
          label: "诊断",
          x: 1430,
          y: 60,
          width: 240,
          height: 40,
          visible: true,
          locked: false,
        },
        {
          id: "lab-badge",
          type: "LAB_SAFETY_BADGE",
          label: "Lab Safe",
          x: 1680,
          y: 60,
          width: 230,
          height: 40,
          visible: true,
          locked: false,
        },
      ],
      safety: SAFETY,
    },
  };
}

/**
 * 创建实验室 dry-run 预设。
 */
export function createLabDryRunPreset(): OperatorHudPreset {
  return {
    id: "lab-dry-run",
    name: "实验室 Dry-Run",
    description: "LabSafetyBadge 突出显示，诊断信息全显，无真实网络",
    scene: "LAB_DRY_RUN",
    layout: {
      version: "v5.4.2",
      name: "LabDryRun",
      description: "实验室 dry-run 布局",
      canvasWidth: 1920,
      canvasHeight: 1080,
      components: [
        {
          id: "lab-safety-main",
          type: "LAB_SAFETY_BADGE",
          label: "⚠️ LAB DRY-RUN MODE",
          x: 10,
          y: 10,
          width: 400,
          height: 60,
          visible: true,
          locked: false,
        },
        {
          id: "diagnostics-main",
          type: "DIAGNOSTICS_BADGE",
          label: "诊断",
          x: 420,
          y: 10,
          width: 400,
          height: 60,
          visible: true,
          locked: false,
        },
        {
          id: "status-card",
          type: "STATUS_CARD",
          label: "比赛状态 (Mock)",
          x: 10,
          y: 80,
          width: 300,
          height: 80,
          visible: true,
          locked: false,
        },
        {
          id: "robot-1",
          type: "ROBOT_CARD",
          label: "英雄 (Mock)",
          x: 10,
          y: 170,
          width: 200,
          height: 120,
          visible: true,
          locked: false,
        },
        {
          id: "robot-2",
          type: "ROBOT_CARD",
          label: "工程 (Mock)",
          x: 220,
          y: 170,
          width: 200,
          height: 120,
          visible: true,
          locked: false,
        },
        {
          id: "video-placeholder",
          type: "VIDEO_OVERLAY_BOX",
          label: "视频 (Disabled)",
          x: 320,
          y: 80,
          width: 800,
          height: 450,
          visible: true,
          locked: false,
        },
        {
          id: "event-timeline",
          type: "EVENT_TIMELINE",
          label: "事件时间线 (Mock)",
          x: 320,
          y: 540,
          width: 800,
          height: 200,
          visible: true,
          locked: false,
        },
        {
          id: "alert-banner",
          type: "ALERT_BANNER",
          label: "⚠️ No Real Network",
          x: 830,
          y: 10,
          width: 600,
          height: 40,
          visible: true,
          locked: false,
        },
      ],
      safety: SAFETY,
    },
  };
}

/**
 * 创建诊断回放预设。
 */
export function createDiagnosticsReplayPreset(): OperatorHudPreset {
  return {
    id: "diagnostics-replay",
    name: "诊断回放",
    description: "事件时间线突出显示，历史数据回放",
    scene: "DIAGNOSTICS_REPLAY",
    layout: {
      version: "v5.4.2",
      name: "DiagnosticsReplay",
      description: "诊断回放布局",
      canvasWidth: 1920,
      canvasHeight: 1080,
      components: [
        {
          id: "event-timeline-main",
          type: "EVENT_TIMELINE",
          label: "事件时间线",
          x: 10,
          y: 10,
          width: 1900,
          height: 300,
          visible: true,
          locked: false,
        },
        {
          id: "diagnostics-badge",
          type: "DIAGNOSTICS_BADGE",
          label: "诊断回放",
          x: 10,
          y: 320,
          width: 300,
          height: 60,
          visible: true,
          locked: false,
        },
        {
          id: "status-card",
          type: "STATUS_CARD",
          label: "回放状态",
          x: 320,
          y: 320,
          width: 300,
          height: 80,
          visible: true,
          locked: false,
        },
        {
          id: "lab-safety",
          type: "LAB_SAFETY_BADGE",
          label: "Lab Safe",
          x: 630,
          y: 320,
          width: 200,
          height: 40,
          visible: true,
          locked: false,
        },
        {
          id: "alert-banner",
          type: "ALERT_BANNER",
          label: "回放模式",
          x: 840,
          y: 320,
          width: 400,
          height: 40,
          visible: true,
          locked: false,
        },
      ],
      safety: SAFETY,
    },
  };
}
