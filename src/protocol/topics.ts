/**
 * ⚠️ MQTT Topic 占位 — 全部 topic 当前仍为占位符，不能用于真实官方连接。
 *
 * 后续必须逐项对照 RoboMaster 2026 通信协议 V1.3.1 进行核对。
 * 任何带 UNVERIFIED 后缀的 topic 尤其需要确认，不得直接用于正式发送。
 */

export const TOPICS = {
  /** 比赛状态 */
  GameStatus: "rmuc/game/status",

  /** 机器人动态状态（血量、热量等） */
  RobotDynamicStatus: "rmuc/robot/dynamic",

  /** 机器人位置 */
  RobotPosition: "rmuc/robot/position",

  /** 比赛事件 */
  Event: "rmuc/event",

  /** 判罚信息 */
  PenaltyInfo: "rmuc/penalty",

  /** 地图点击信息 */
  MapClickInfo: "rmuc/map/click/info",

  /** 地图点击命令 */
  MapClickCmd: "rmuc/map/click/cmd",

  /** 机器人性能选择命令 */
  RobotPerformanceSelectionCommand: "rmuc/cmd/performance",

  /** 飞镖命令 */
  DartCommand: "rmuc/cmd/dart",

  /** 哨兵控制命令 */
  SentryCtrlCommand: "rmuc/cmd/sentry",

  /** 空中支援命令 */
  AirSupportCommand: "rmuc/cmd/airsupport",

  /** 全局单位状态 — DEV ONLY: 占位 topic，用于本地调试 */
  GlobalUnitStatus: "rmuc/global/status",

  /**
   * 弹药兑换命令 — UNVERIFIED
   *
   * ⚠️ 此 topic 为占位符，需要根据 2026 通信协议 V1.3.1 进一步核对。
   * 不得用于正式发送。
   */
  ProjectileExchangeCommand_UNVERIFIED: "TODO_UNVERIFIED/ProjectileExchangeCommand",
} as const;
