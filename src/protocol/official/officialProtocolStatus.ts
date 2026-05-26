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
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "比赛状态消息。topic 名称需对照协议核对；ProtoBuf message 名和字段未实现。",
  },
  {
    name: "GlobalUnitStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "基地血量、前哨站血量、经济等全局状态。当前 GameState 已有字段但未建立映射。",
  },
  {
    name: "RobotDynamicStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "机器人血量、热量、等级、buff 等动态状态。",
  },
  {
    name: "RobotPosition",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "机器人坐标（x, y, yaw）。",
  },
  {
    name: "Event",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "比赛事件（击杀、占点等）。",
  },
  {
    name: "PenaltyInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "判罚信息。",
  },
  {
    name: "MapClickInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "地图点击信息（服务端 -> 客户端反馈）。",
  },
  {
    name: "MapClickCmd",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "地图点击命令（客户端 -> 服务端）。",
  },
  {
    name: "RobotPerformanceSelectionCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "机器人性能选择命令。",
  },
  {
    name: "DartCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "飞镖命令。",
  },
  {
    name: "SentryCtrlCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "哨兵控制命令。",
  },
  {
    name: "AirSupportCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "空中支援命令。",
  },
  {
    name: "ProjectileExchangeCommand_UNVERIFIED",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "UNVERIFIED",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "⚠️ 命令名、topic、字段均需核对。当前 topic 为 TODO_UNVERIFIED 占位，不得用于正式发送。",
  },
  {
    name: "UDP_HEVC_VIDEO_STREAM",
    direction: "server_to_client",
    transport: "udp",
    topicStatus: "NOT_IMPLEMENTED",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "不属于 MQTT topic。需要 UDP 3334 端口 HEVC 视频流接收与解码，当前未实现。",
  },
];
