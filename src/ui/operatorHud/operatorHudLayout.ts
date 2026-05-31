/**
 * Operator HUD Layout — v5.4.2
 *
 * 操作手 HUD 布局模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 * 不保存真实授权状态。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export type OperatorHudComponentType =
  | "STATUS_CARD"
  | "ROBOT_CARD"
  | "MINI_MAP_PLACEHOLDER"
  | "ALERT_BANNER"
  | "VIDEO_OVERLAY_BOX"
  | "DIAGNOSTICS_BADGE"
  | "LAB_SAFETY_BADGE"
  | "EVENT_TIMELINE";

export interface OperatorHudComponent {
  id: string;
  type: OperatorHudComponentType;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  locked: boolean;
}

export interface OperatorHudLayout {
  version: "v5.4.2";
  name: string;
  description: string;
  canvasWidth: number;
  canvasHeight: number;
  components: OperatorHudComponent[];
  safety: {
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    canUseInCompetition: false;
    officialLocked: true;
    noRealNetwork: true;
  };
}

/**
 * 创建默认 HUD 布局。
 *
 * 不执行网络操作。
 * 所有安全标志为 false/locked。
 */
export function createDefaultOperatorHudLayout(): OperatorHudLayout {
  return {
    version: "v5.4.2",
    name: "Default HUD Layout",
    description: "默认操作手 HUD 布局预览",
    canvasWidth: 1920,
    canvasHeight: 1080,
    components: [
      {
        id: "status-card-1",
        type: "STATUS_CARD",
        label: "比赛状态",
        x: 10,
        y: 10,
        width: 300,
        height: 80,
        visible: true,
        locked: false,
      },
      {
        id: "robot-card-1",
        type: "ROBOT_CARD",
        label: "英雄",
        x: 10,
        y: 100,
        width: 200,
        height: 120,
        visible: true,
        locked: false,
      },
      {
        id: "robot-card-2",
        type: "ROBOT_CARD",
        label: "工程",
        x: 220,
        y: 100,
        width: 200,
        height: 120,
        visible: true,
        locked: false,
      },
      {
        id: "mini-map-1",
        type: "MINI_MAP_PLACEHOLDER",
        label: "小地图",
        x: 10,
        y: 230,
        width: 300,
        height: 300,
        visible: true,
        locked: false,
      },
      {
        id: "alert-banner-1",
        type: "ALERT_BANNER",
        label: "告警",
        x: 320,
        y: 10,
        width: 600,
        height: 40,
        visible: true,
        locked: false,
      },
      {
        id: "video-overlay-1",
        type: "VIDEO_OVERLAY_BOX",
        label: "视频叠加",
        x: 320,
        y: 60,
        width: 800,
        height: 450,
        visible: true,
        locked: false,
      },
      {
        id: "diagnostics-badge-1",
        type: "DIAGNOSTICS_BADGE",
        label: "诊断",
        x: 1700,
        y: 10,
        width: 200,
        height: 40,
        visible: true,
        locked: false,
      },
      {
        id: "lab-safety-badge-1",
        type: "LAB_SAFETY_BADGE",
        label: "Lab Safe",
        x: 1700,
        y: 60,
        width: 200,
        height: 40,
        visible: true,
        locked: false,
      },
      {
        id: "event-timeline-1",
        type: "EVENT_TIMELINE",
        label: "事件时间线",
        x: 320,
        y: 520,
        width: 800,
        height: 200,
        visible: true,
        locked: false,
      },
    ],
    safety: {
      canConnectOfficial: false,
      canOpenNetworkSockets: false,
      canUseInCompetition: false,
      officialLocked: true,
      noRealNetwork: true,
    },
  };
}

/**
 * 验证 HUD 布局安全性。
 *
 * 检查所有安全标志是否正确。
 * 不执行网络操作。
 */
export function validateOperatorHudLayoutSafety(layout: OperatorHudLayout): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (layout.safety.canConnectOfficial !== false) {
    errors.push("canConnectOfficial must be false");
  }
  if (layout.safety.canOpenNetworkSockets !== false) {
    errors.push("canOpenNetworkSockets must be false");
  }
  if (layout.safety.canUseInCompetition !== false) {
    errors.push("canUseInCompetition must be false");
  }
  if (layout.safety.officialLocked !== true) {
    errors.push("officialLocked must be true");
  }
  if (layout.safety.noRealNetwork !== true) {
    errors.push("noRealNetwork must be true");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
