/**
 * Topic Registry — 官方 topic 注册表
 *
 * 从 officialProtocolStatus.ts 导出受控 topic 表。
 * topicStatus 为 CONFIRMED 时，topic = 消息名本身（见下方证据说明）；
 * 未确认时 topic 仍为 "UNKNOWN"。allowedInOfficial 恒为 false——
 * 知道 topic 字符串不等于可以安全对接真实官方服务器，proto 字段、mapper
 * 正确性、频率限制都还没有走完确认流程，这个开关只有在那些也确认之后才
 * 应该变。
 *
 * v4.4: 增加 evidenceStatus / evidenceSource 字段。
 * v5.5: topicStatus CONFIRMED 时 topic 从占位 "UNKNOWN" 改为消息名本身。
 *   证据来自 RoboMaster 2026 通信协议 V2.0.0（20260626）：
 *   §2 正文（约 p.44）"topic 为对应的指令名"；
 *   附录三示例代码（约 p.82-83）Subscribe("KeyboardMouseControl") /
 *   Subscribe("CustomControl") 直接使用消息名作为 topic 字符串。
 *   QoS 同样来自官方表 2-1（全部消息均为 QoS 1），frequency 取表 2-1 对应值。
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

// 从 topics.ts 占位值获取 dev topic（topicStatus 未 CONFIRMED 时的回退值）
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

// 官方通信协议 V2.0.0 表 2-1 指令概览的发送频率（原文摘录，未做数值归一化）
const OFFICIAL_FREQUENCY_MAP: Record<string, string> = {
  KeyboardMouseControl: "75Hz",
  CustomControl: "75Hz",
  GameStatus: "5Hz",
  GlobalUnitStatus: "1Hz",
  GlobalLogisticsStatus: "1Hz",
  GlobalSpecialMechanism: "1Hz",
  Event: "触发式发送",
  RobotInjuryStat: "1Hz",
  RobotRespawnStatus: "1Hz",
  RobotStaticStatus: "1Hz",
  RobotDynamicStatus: "10Hz",
  RobotModuleStatus: "1Hz",
  RobotPosition: "1Hz",
  Buff: "获得增益时触发发送，此后 1Hz 定频发送直到失去增益",
  PenaltyInfo: "触发式发送",
  RobotPathPlanInfo: "触发式发送",
  MapClickInfo: "触发式发送，频率限制与「1.3.1 选手端下发数据」一致",
  MapClickCmd: "触发式发送，频率限制与「1.3.1 选手端下发数据」一致",
  RadarInfoToClient: "触发式发送",
  CustomByteBlock: "50Hz",
  AssemblyCommand: "触发式发送，最高 10Hz",
  TechCoreMotionStateSync: "1Hz",
  RobotPerformanceSelectionCommand: "触发式发送，最高 10Hz",
  RobotPerformanceSelectionSync: "1Hz",
  CommonCommand: "触发式发送，最高 10Hz",
  HeroDeployModeEventCommand: "触发式发送，最高 10Hz",
  DeployModeStatusSync: "1Hz",
  RuneActivateCommand: "触发式发送，最高 10Hz",
  RuneStatusSync: "1Hz",
  SentryStatusSync: "1Hz",
  DartCommand: "触发式发送，最高 10Hz",
  DartSelectTargetStatusSync: "1Hz",
  SentryCtrlCommand: "触发式发送，最高 10Hz",
  SentryCtrlResult: "触发式发送",
  AirSupportCommand: "触发式发送",
  AirSupportStatusSync: "1Hz",
};

/**
 * 从 officialProtocolItems 构建 TopicRegistry。
 * topicStatus 为 CONFIRMED 时 topic = 消息名；否则回退到 dev 占位符或 "UNKNOWN"。
 */
export function buildTopicRegistry(): TopicRegistryItem[] {
  return officialProtocolItems
    .filter((item) => item.transport === "mqtt")
    .map((item) => {
      const topicConfirmed = item.topicStatus === "CONFIRMED";
      const devTopic = DEV_TOPIC_MAP[item.name];

      const evidenceStatus = topicConfirmed ? "CONFIRMED" : "UNKNOWN";
      const evidenceSource = topicConfirmed
        ? "RoboMaster 2026 通信协议 V2.0.0（20260626）§2 正文 + 附录三示例代码；见 OFFICIAL_TOPIC_EVIDENCE_REGISTER.md"
        : "docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md";

      return {
        name: item.name,
        direction: item.direction as TopicDirection,
        transport: item.transport as TopicTransport,
        topic: topicConfirmed ? item.name : devTopic || "UNKNOWN",
        topicStatus: item.topicStatus,
        qos: 1, // 官方表 2-1：全部消息均为 QoS 1（已确认，非默认猜测）
        frequency: OFFICIAL_FREQUENCY_MAP[item.name] ?? "TODO_VERIFY",
        source:
          "RoboMaster 2026 通信协议 V2.0.0（20260626）表 2-1；ref: OFFICIAL_TOPIC_EVIDENCE_REGISTER.md",
        allowedInDev: !!devTopic && item.topicStatus !== "UNVERIFIED",
        allowedInOfficial: false, // topic 确认不等于允许真实发送，恒为 false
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
