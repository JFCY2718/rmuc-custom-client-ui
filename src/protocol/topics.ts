/**
 * MQTT Topic 常量。
 *
 * v5.5 起，topic 字符串已按官方确认更新：RoboMaster 2026 通信协议 V2.0.0
 * （20260626）§2 正文（约 p.44）"topic 为对应的指令名"，附录三示例代码
 * （约 p.82-83）Subscribe("KeyboardMouseControl") / Subscribe("CustomControl")
 * 直接以消息名作为 topic 字符串，两处独立证实 topic = message name。
 * 详见 docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md。
 *
 * ⚠️ 这只确认了 topic 命名规则，不代表可以真实连接官方服务器——
 * proto 字段、mapper、频率限制仍未逐条核对，`allowedInOfficial` 仍为 false
 * （见 topicRegistry.ts），OfficialLocked 模式不受本次更新影响。
 * ProjectileExchangeCommand_UNVERIFIED 不在官方 V2.0.0 指令表（2.2.1-2.2.36）
 * 中，仍是未核实的占位符。
 */

export const TOPICS = {
  /** 比赛状态 */
  GameStatus: "GameStatus",

  /** 机器人动态状态（血量、热量等） */
  RobotDynamicStatus: "RobotDynamicStatus",

  /** 机器人位置 */
  RobotPosition: "RobotPosition",

  /** 比赛事件 */
  Event: "Event",

  /** 判罚信息 */
  PenaltyInfo: "PenaltyInfo",

  /** 地图点击信息 */
  MapClickInfo: "MapClickInfo",

  /** 地图点击命令 */
  MapClickCmd: "MapClickCmd",

  /** 机器人性能选择命令 */
  RobotPerformanceSelectionCommand: "RobotPerformanceSelectionCommand",

  /** 飞镖命令 */
  DartCommand: "DartCommand",

  /** 哨兵控制命令 */
  SentryCtrlCommand: "SentryCtrlCommand",

  /** 空中支援命令 */
  AirSupportCommand: "AirSupportCommand",

  /** 全局单位状态 */
  GlobalUnitStatus: "GlobalUnitStatus",

  /**
   * 弹药兑换命令 — UNVERIFIED
   *
   * ⚠️ 此命令不在官方 V2.0.0 指令表（2.2.1-2.2.36）中，无法确认是否真实存在，
   * 更谈不上 topic 字符串。保留占位符，不得用于正式发送。
   */
  ProjectileExchangeCommand_UNVERIFIED: "TODO_UNVERIFIED/ProjectileExchangeCommand",
} as const;
