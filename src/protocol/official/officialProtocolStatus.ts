/**
 * 官方协议核对状态表
 *
 * 本文件记录每条官方消息的 topic / ProtoBuf / mapper 核对状态。
 * 所有状态均为 TODO_VERIFY 或 UNVERIFIED，除非项目已有明确官方来源。
 *
 * 参照：docs/official/confirmation/OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md
 * 参照：RoboMaster 2026 通信协议 V1.3.1
 *
 * v4.2 更新：protoStatus 区分 FIELD_AUDITED / OFFICIAL_CANDIDATE / TODO_VERIFY
 * v4.3 更新：22 个有 official-candidate codec 的消息 protoStatus 升级为 OFFICIAL_CANDIDATE
 */

export type VerificationStatus =
  | "CONFIRMED"
  | "FIELD_AUDITED"
  | "OFFICIAL_CANDIDATE"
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
  // ======================================================================
  // Server-to-Client Messages (PDF V1.3.1 Section 2.2)
  // ======================================================================
  {
    name: "GameStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.3 — 8 fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。Ref: OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md",
  },
  {
    name: "GlobalUnitStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.4 — 14 fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "GlobalLogisticsStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.5 — 4 fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "GlobalSpecialMechanism",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.6 — 2 repeated fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "Event",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.7 — 2 fields, event_id 1-15. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotInjuryStat",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.8 — 10 fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotRespawnStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.9 — 6 fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotStaticStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.10 — 14 fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotDynamicStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.11 — 13 fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotModuleStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.12 — 11 module fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotPosition",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.13 — x,y,z,yaw,robot_id. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "PenaltyInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.15 — penalty_type 1-6. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "MapClickInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.17 — 8 fields. Topic 未确认。Official-candidate codec available。Mapper dev-only。",
  },
  // ======================================================================
  // Client-to-Server Messages (PDF V1.3.1 Section 2.2)
  // ======================================================================
  {
    name: "MapClickCmd",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.18 — same fields as MapClickInfo. Topic 未确认。Official-candidate codec available。Command dev-publish tested。",
  },
  {
    name: "RobotPerformanceSelectionCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.23 — shooter/chassis 1-4. Topic 未确认。Official-candidate codec available。Command dev-publish tested。",
  },
  {
    name: "DartCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.31 — target_id 1-5. Topic 未确认。Official-candidate codec available。Command dev-publish tested。",
  },
  {
    name: "SentryCtrlCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.33 — command_id 0-9. Topic 未确认。Official-candidate codec available。Command dev-publish tested。",
  },
  {
    name: "AirSupportCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.35 — command_id 0-2. Topic 未确认。Official-candidate codec available。Command dev-publish tested。",
  },
  // ======================================================================
  // S->C messages added in v2.3 field audit (not in original v1.5 set)
  // ======================================================================
  {
    name: "Buff",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.14 — buff_type 1-7. Topic 未确认。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "RobotPathPlanInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.16 — intention 1-3. Topic 未确认。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "RadarInfoToClient",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.19 — nested RadarSingleRobotInfo. Topic 未确认。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "TechCoreMotionStateSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.22. Topic 未确认。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "RobotPerformanceSelectionSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.24. Topic 未确认。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "DeployModeStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.27. Topic 未确认。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "RuneStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.29. Topic 未确认。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "SentryStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.30. Topic 未确认。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "DartSelectTargetStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.32. Topic 未确认。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "SentryCtrlResult",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.34. Topic 未确认。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "AirSupportStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.36. Topic 未确认。Official-candidate codec available。Mapper TODO。",
  },
  // ======================================================================
  // C->S messages added in v2.3 field audit (not in original v1.5 set)
  // ======================================================================
  {
    name: "KeyboardMouseControl",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.1. Topic 未确认。Proto field audit 完成。",
  },
  {
    name: "CustomControl",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.2. Topic 未确认。Proto field audit 完成。",
  },
  {
    name: "CustomByteBlock",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.20. Topic 未确认。Proto field audit 完成。",
  },
  {
    name: "AssemblyCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.21. Topic 未确认。Proto field audit 完成。",
  },
  {
    name: "CommonCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.25. Topic 未确认。Proto field audit 完成。",
  },
  {
    name: "HeroDeployModeEventCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.26. Topic 未确认。Proto field audit 完成。",
  },
  {
    name: "RuneActivateCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "TODO_VERIFY",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.2.28. Topic 未确认。Proto field audit 完成。",
  },
  // ======================================================================
  // Special items
  // ======================================================================
  {
    name: "ProjectileExchangeCommand_UNVERIFIED",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "UNVERIFIED",
    protoStatus: "UNVERIFIED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "⚠️ 无官方来源。PDF V1.3.1 未明确提及此消息。不得用于正式发送。",
  },
  {
    name: "UDP_HEVC_VIDEO_STREAM",
    direction: "server_to_client",
    transport: "udp",
    topicStatus: "NOT_IMPLEMENTED",
    protoStatus: "NOT_IMPLEMENTED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes: "PDF V1.3.1 section 2.3 — 不属于 MQTT/ProtoBuf。UDP 端口 6001 HEVC 视频流。当前未实现。",
  },
];
