/**
 * 官方协议核对状态表
 *
 * 本文件记录每条官方消息的 topic / ProtoBuf / mapper 核对状态。
 * 所有状态均为 TODO_VERIFY 或 UNVERIFIED，除非项目已有明确官方来源。
 *
 * 参照：docs/OFFICIAL_TOPIC_AUDIT.md
 * 参照：RoboMaster 2026 通信协议 V1.3.1
 */

export type VerificationStatus =
  | "CONFIRMED"
  | "TODO_VERIFY"
  | "UNVERIFIED"
  | "NOT_IMPLEMENTED";

export type OfficialProtocolItem = {
  name: string;
  direction: "server_to_client" | "client_to_server" | "bidirectional" | "unknown";
  transport: "mqtt" | "udp" | "local_only" | "unknown";
  topicStatus: VerificationStatus;
  protoStatus: VerificationStatus;
  mapperStatus: VerificationStatus;
  notes: string;
};

export const officialProtocolItems: OfficialProtocolItem[] = [
  {
    name: "GameStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.1 - 比赛状态消息。ProtoBuf message 已确认存在，但字段需完整核对；topic 名称未明确。",
  },
  {
    name: "GlobalUnitStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.2 - 全局单位状态。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "GlobalLogisticsStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.3 - 全局后勤状态（弹丸、金币等）。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "GlobalSpecialMechanism",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.4 - 全局特殊机关状态（前哨站、基地护盾等）。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "Event",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.5 - 比赛事件通知。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "RobotInjuryStat",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.6 - 机器人伤害统计。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "RobotRespawnStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.7 - 机器人复活状态。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "RobotStaticStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.8 - 机器人静态配置。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "RobotDynamicStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.9 - 机器人动态状态（血量、热量、等级、buff 等）。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "RobotModuleStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.10 - 机器人模块状态。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "RobotPosition",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.11 - 机器人坐标（x, y, yaw）。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "PenaltyInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.12 - 判罚信息。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "MapClickInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.13 - 地图点击信息（服务端 -> 客户端反馈）。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "MapClickCmd",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.14 - 地图点击命令（客户端 -> 服务端）。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "RobotPerformanceSelectionCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.15 - 机器人性能选择命令。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "DartCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.16 - 飞镖命令。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "SentryCtrlCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.17 - 哨兵控制命令。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "AirSupportCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "TODO_VERIFY",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.2.18 - 空中支援命令。ProtoBuf message 已确认存在；topic 名称未明确。",
  },
  {
    name: "ProjectileExchangeCommand_UNVERIFIED",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "UNVERIFIED",
    protoStatus: "UNVERIFIED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "⚠️ 命令名、topic、字段均需核对。Communication Protocol V1.3.1 未明确提及此消息。当前 topic 为 TODO_UNVERIFIED 占位，不得用于正式发送。",
  },
  {
    name: "UDP_HEVC_VIDEO_STREAM",
    direction: "server_to_client",
    transport: "udp",
    topicStatus: "NOT_IMPLEMENTED",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "Communication Protocol V1.3.1 section 2.3 - 不属于 MQTT/ProtoBuf。UDP 端口 6001 HEVC 视频流，当前未实现。",
  },
];
