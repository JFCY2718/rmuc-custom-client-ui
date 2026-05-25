/**
 * MQTT Topic 占位
 *
 * 实际 topic 名称后续以 2026 通信协议 V1.3.1 为准核对。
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
} as const;
