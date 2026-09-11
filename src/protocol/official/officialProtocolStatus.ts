/**
 * 官方协议核对状态表
 *
 * 本文件记录每条官方消息的 topic / ProtoBuf / mapper 核对状态。
 * protoStatus / mapperStatus 仍为 TODO_VERIFY 或 UNVERIFIED，除非项目已有明确官方来源。
 *
 * 参照：docs/official/confirmation/OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md
 * 参照：RoboMaster 2026 通信协议 V2.0.0（20260626）
 *
 * v4.2 更新：protoStatus 区分 FIELD_AUDITED / OFFICIAL_CANDIDATE / TODO_VERIFY
 * v4.3 更新：22 个有 official-candidate codec 的消息 protoStatus 升级为 OFFICIAL_CANDIDATE
 * v5.5 更新：topicStatus 从 TODO_VERIFY 升级为 CONFIRMED（36 条真实消息，不含
 *   ProjectileExchangeCommand_UNVERIFIED 与 UDP_HEVC_VIDEO_STREAM）。
 *   证据：V2.0.0 PDF 第 2 章正文（约 p.44）——"topic 为对应的指令名"；
 *   附录三示例代码（约 p.82-83）——Subscribe("KeyboardMouseControl") /
 *   Subscribe("CustomControl") 直接把 topic 字符串写成消息名本身。
 *   详见 docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md。
 *   ⚠️ 这只确认了 topic 命名规则，不确认字段定义、不确认 mapper 正确性、
 *   不解锁 allowedInOfficial（仍为 false，见 topicRegistry.ts）。
 *   另外 V2.0.0 changelog 指出 GameStatus / SentryStatusSync / SentryCtrlCommand /
 *   AirSupportStatusSync / AirSupportCommand 这 5 条消息的字段定义在 V2.0.0
 *   有过修订，其 protoStatus 仍需重新核对，未随 topicStatus 一起升级。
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
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.3 — 8 fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。Ref: OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md",
  },
  {
    name: "GlobalUnitStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.4 — 14 fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "GlobalLogisticsStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.5 — 4 fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "GlobalSpecialMechanism",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.6 — 2 repeated fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "Event",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.7 — 2 fields, event_id 1-15. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotInjuryStat",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.8 — 10 fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotRespawnStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.9 — 6 fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotStaticStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.10 — 14 fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotDynamicStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.11 — 13 fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotModuleStatus",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.12 — 11 module fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "RobotPosition",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.13 — x,y,z,yaw,robot_id. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "PenaltyInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.15 — penalty_type 1-6. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  {
    name: "MapClickInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.17 — 8 fields. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper dev-only。",
  },
  // ======================================================================
  // Client-to-Server Messages (PDF V1.3.1 Section 2.2)
  // ======================================================================
  {
    name: "MapClickCmd",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.18 — same fields as MapClickInfo. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Command dev-publish tested。",
  },
  {
    name: "RobotPerformanceSelectionCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.23 — shooter/chassis 1-4. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Command dev-publish tested。",
  },
  {
    name: "DartCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.31 — target_id 1-5. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Command dev-publish tested。",
  },
  {
    name: "SentryCtrlCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.33 — command_id 0-9. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Command dev-publish tested。",
  },
  {
    name: "AirSupportCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.35 — command_id 0-2. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Command dev-publish tested。",
  },
  // ======================================================================
  // S->C messages added in v2.3 field audit (not in original v1.5 set)
  // ======================================================================
  {
    name: "Buff",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.14 — buff_type 1-7. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "RobotPathPlanInfo",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.16 — intention 1-3. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "RadarInfoToClient",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.19 — nested RadarSingleRobotInfo. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "TechCoreMotionStateSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.22. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "RobotPerformanceSelectionSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.24. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "DeployModeStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.27. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "RuneStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.29. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。Mapper TODO。",
  },
  {
    name: "SentryStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.30. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "DartSelectTargetStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.32. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "SentryCtrlResult",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.34. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper TODO。",
  },
  {
    name: "AirSupportStatusSync",
    direction: "server_to_client",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "OFFICIAL_CANDIDATE",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.36. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Official-candidate codec available。Mapper TODO。",
  },
  // ======================================================================
  // C->S messages added in v2.3 field audit (not in original v1.5 set)
  // ======================================================================
  {
    name: "KeyboardMouseControl",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.1. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。",
  },
  {
    name: "CustomControl",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.2. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。",
  },
  {
    name: "CustomByteBlock",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.20. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。",
  },
  {
    name: "AssemblyCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.21. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。",
  },
  {
    name: "CommonCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.25. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。",
  },
  {
    name: "HeroDeployModeEventCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.26. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。",
  },
  {
    name: "RuneActivateCommand",
    direction: "client_to_server",
    transport: "mqtt",
    topicStatus: "CONFIRMED",
    protoStatus: "FIELD_AUDITED",
    mapperStatus: "NOT_IMPLEMENTED",
    notes:
      "PDF V2.0.0 section 2.2.28. Topic CONFIRMED (= message name, V2.0.0 §2 正文 + 附录三示例代码)。Proto field audit 完成。",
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
    notes:
      "PDF V2.0.0 §2 正文（约 p.44）— 不属于 MQTT/ProtoBuf。UDP 端口 3334（非 6001，6001 SOURCE_UNKNOWN 已在 v5.0.2 更正，本条此前误写 6001，现已订正）。60fps 1920x1080 HEVC(H.265)，无重传，每包前 8 字节为帧编号(2B)+分片序号(2B)+总字节数(4B)大端头，单包最大 1400B(含 8B 头，负载 1392B)。当前未实现解码。",
  },
];
