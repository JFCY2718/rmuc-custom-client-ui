/**
 * Operator HUD Scenes — v5.4.2
 *
 * 操作手 HUD 场景模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export type OperatorHudScene =
  | "PRE_MATCH_CHECK"
  | "NORMAL_MATCH"
  | "RADAR_WARNING"
  | "LOW_HP_OR_OFFLINE"
  | "LAB_DRY_RUN"
  | "DIAGNOSTICS_REPLAY";

export interface OperatorHudSceneConfig {
  id: OperatorHudScene;
  name: string;
  description: string;
  suggestedComponents: string[];
  safety: {
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    canUseInCompetition: false;
    officialLocked: true;
    noRealNetwork: true;
  };
}

/**
 * 获取所有场景配置。
 *
 * 不执行网络操作。
 */
export function getAllSceneConfigs(): OperatorHudSceneConfig[] {
  return [
    {
      id: "PRE_MATCH_CHECK",
      name: "赛前检查",
      description: "显示设备状态、连接状态、校准状态",
      suggestedComponents: ["STATUS_CARD", "DIAGNOSTICS_BADGE", "LAB_SAFETY_BADGE"],
      safety: {
        canConnectOfficial: false,
        canOpenNetworkSockets: false,
        canUseInCompetition: false,
        officialLocked: true,
        noRealNetwork: true,
      },
    },
    {
      id: "NORMAL_MATCH",
      name: "正常比赛",
      description: "显示比赛状态、机器人状态、小地图",
      suggestedComponents: [
        "STATUS_CARD",
        "ROBOT_CARD",
        "MINI_MAP_PLACEHOLDER",
        "VIDEO_OVERLAY_BOX",
        "EVENT_TIMELINE",
      ],
      safety: {
        canConnectOfficial: false,
        canOpenNetworkSockets: false,
        canUseInCompetition: false,
        officialLocked: true,
        noRealNetwork: true,
      },
    },
    {
      id: "RADAR_WARNING",
      name: "雷达预警",
      description: "雷达信息突出显示，敌方位置标记",
      suggestedComponents: ["MINI_MAP_PLACEHOLDER", "ALERT_BANNER", "STATUS_CARD"],
      safety: {
        canConnectOfficial: false,
        canOpenNetworkSockets: false,
        canUseInCompetition: false,
        officialLocked: true,
        noRealNetwork: true,
      },
    },
    {
      id: "LOW_HP_OR_OFFLINE",
      name: "低血量/离线",
      description: "告警横幅突出显示，机器人状态卡变红",
      suggestedComponents: ["ALERT_BANNER", "ROBOT_CARD", "STATUS_CARD"],
      safety: {
        canConnectOfficial: false,
        canOpenNetworkSockets: false,
        canUseInCompetition: false,
        officialLocked: true,
        noRealNetwork: true,
      },
    },
    {
      id: "LAB_DRY_RUN",
      name: "实验室 Dry-Run",
      description: "LabSafetyBadge 突出显示，诊断信息全显，无真实网络",
      suggestedComponents: [
        "LAB_SAFETY_BADGE",
        "DIAGNOSTICS_BADGE",
        "STATUS_CARD",
        "EVENT_TIMELINE",
      ],
      safety: {
        canConnectOfficial: false,
        canOpenNetworkSockets: false,
        canUseInCompetition: false,
        officialLocked: true,
        noRealNetwork: true,
      },
    },
    {
      id: "DIAGNOSTICS_REPLAY",
      name: "诊断回放",
      description: "事件时间线突出显示，历史数据回放",
      suggestedComponents: ["EVENT_TIMELINE", "DIAGNOSTICS_BADGE", "STATUS_CARD"],
      safety: {
        canConnectOfficial: false,
        canOpenNetworkSockets: false,
        canUseInCompetition: false,
        officialLocked: true,
        noRealNetwork: true,
      },
    },
  ];
}

/**
 * 按 ID 获取场景配置。
 *
 * 不执行网络操作。
 */
export function getSceneConfigById(id: OperatorHudScene): OperatorHudSceneConfig | undefined {
  return getAllSceneConfigs().find((s) => s.id === id);
}
