/**
 * Topic Registry — 官方 topic 注册表
 *
 * 从 officialProtocolStatus.ts 导出受控 topic 表。
 * 对 topic 未确认项，topic = "UNKNOWN"，allowedInOfficial = false。
 * 不要把占位 topic 当 official topic。
 *
 * v4.4: 增加 evidenceStatus / evidenceSource 字段。
 * 参照：docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md
 */

import type { VerificationStatus } from "./officialProtocolStatus";
import { officialProtocolItems } from "./officialProtocolStatus";
import { TOPICS } from "../topics";

export type TopicDirection = "server_to_client" | "client_to_server" | "bidirectional";
export type TopicTransport = "mqtt" | "udp" | "local_only";

export type TopicRegistryItem = {
  name: string;
  direction: TopicDirection;
  transport: TopicTransport;
  topic: string;
  topicStatus: VerificationStatus;
  qos: number;
  frequency: string;
  source: string;
  allowedInDev: boolean;
  allowedInOfficial: boolean;
  evidenceStatus: string;
  evidenceSource: string;
};

// 从 topics.ts 占位值获取 dev topic
const DEV_TOPIC_MAP: Record<string, string> = {
  GameStatus: TOPICS.GameStatus,
  GlobalUnitStatus: TOPICS.GlobalUnitStatus,
  RobotDynamicStatus: TOPICS.RobotDynamicStatus,
  RobotPosition: TOPICS.RobotPosition,
  Event: TOPICS.Event,
  PenaltyInfo: TOPICS.PenaltyInfo,
  MapClickInfo: TOPICS.MapClickInfo,
  MapClickCmd: TOPICS.MapClickCmd,
  RobotPerformanceSelectionCommand: TOPICS.RobotPerformanceSelectionCommand,
  DartCommand: TOPICS.DartCommand,
  SentryCtrlCommand: TOPICS.SentryCtrlCommand,
  AirSupportCommand: TOPICS.AirSupportCommand,
  ProjectileExchangeCommand_UNVERIFIED: TOPICS.ProjectileExchangeCommand_UNVERIFIED,
};

/**
 * 从 officialProtocolItems 构建 TopicRegistry。
 * topic 未确认时设为 "UNKNOWN"，allowedInOfficial = false。
 */
export function buildTopicRegistry(): TopicRegistryItem[] {
  return officialProtocolItems
    .filter((item) => item.transport === "mqtt")
    .map((item) => {
      const topicConfirmed = item.topicStatus === "CONFIRMED";
      const devTopic = DEV_TOPIC_MAP[item.name];

      // v4.4: evidence status — 当前全部 UNKNOWN（无官方 topic 字符串）
      const evidenceStatus = topicConfirmed ? "CONFIRMED" : "UNKNOWN";
      const evidenceSource = topicConfirmed
        ? "official source"
        : "docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md";

      return {
        name: item.name,
        direction: item.direction as TopicDirection,
        transport: item.transport as TopicTransport,
        topic: topicConfirmed ? "UNKNOWN" : (devTopic || "UNKNOWN"),
        topicStatus: item.topicStatus,
        qos: 1, // 默认 QoS 1，待确认
        frequency: "TODO_VERIFY",
        source: "Communication Protocol V1.3.1; ref: OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md",
        allowedInDev: !!devTopic && item.topicStatus !== "UNVERIFIED",
        allowedInOfficial: false, // 当前全部不允许 official
        evidenceStatus,
        evidenceSource,
      };
    });
}

export const topicRegistry: TopicRegistryItem[] = buildTopicRegistry();

/**
 * 按名称查找 topic。
 */
export function getTopicByName(name: string): TopicRegistryItem | undefined {
  return topicRegistry.find((item) => item.name === name);
}
