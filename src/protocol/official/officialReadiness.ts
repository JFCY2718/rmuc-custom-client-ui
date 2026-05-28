/**
 * Official Readiness 评估器
 *
 * 评估当前协议栈是否满足官方连接条件。
 * 这是安全守卫，不是比赛认证。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 */

import type { VerificationStatus, OfficialProtocolItem } from "./officialProtocolStatus";
import { officialProtocolItems } from "./officialProtocolStatus";

export type OfficialReadinessStatus =
  | "LOCKED"
  | "DEV_ONLY"
  | "PARTIAL_READY"
  | "READY_FOR_LAB_TEST";

export type OfficialReadinessReport = {
  status: OfficialReadinessStatus;
  canConnectOfficial: boolean;
  canPublishCommands: boolean;
  canSubscribeState: boolean;
  blockingReasons: string[];
  warnings: string[];
};

export type ReadinessCheckItem = {
  topicStatus: VerificationStatus;
  protoStatus: VerificationStatus;
  mapperStatus: VerificationStatus;
};

/**
 * 评估官方连接就绪状态。
 *
 * 默认返回 LOCKED + canConnectOfficial=false。
 * 只有所有 topic CONFIRMED + proto official + mapper 实现 才可能进入 READY_FOR_LAB_TEST。
 */
export function evaluateOfficialReadiness(
  items: OfficialProtocolItem[] = officialProtocolItems
): OfficialReadinessReport {
  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  // v4.2: 更精细的阻断原因

  // 1. missing official topic — 所有 MQTT 消息的 topic 未确认
  const mqttItems = items.filter((item) => item.transport === "mqtt");
  const unconfirmedTopics = mqttItems.filter(
    (item) => item.topicStatus !== "CONFIRMED"
  );
  if (unconfirmedTopics.length > 0) {
    blockingReasons.push(
      `missing official topic — ${unconfirmedTopics.length} 个 MQTT topic 未确认`
    );
  }

  // 2. official proto not attached — 无官方 .proto 文件
  const unconfirmedProtos = items.filter(
    (item) => item.protoStatus !== "CONFIRMED" && item.transport === "mqtt"
  );
  if (unconfirmedProtos.length > 0) {
    blockingReasons.push(
      `official proto not attached — ${unconfirmedProtos.length} 个 ProtoBuf message 未确认`
    );
  }

  // 3. official codec not implemented
  blockingReasons.push("official codec not implemented — PlaceholderProtoCodec 仍为占位");

  // 4. official mapper not implemented
  const unimplementedMappers = items.filter(
    (item) => item.mapperStatus !== "CONFIRMED" && item.transport === "mqtt"
  );
  if (unimplementedMappers.length > 0) {
    blockingReasons.push(
      `official mapper not implemented — ${unimplementedMappers.length} 个 mapper 未实现`
    );
  }

  // 5. UDP/HEVC not implemented
  const udpItems = items.filter((item) => item.transport === "udp");
  if (udpItems.length > 0) {
    blockingReasons.push("UDP/HEVC not implemented — 视频流未实现");
  }

  // UNVERIFIED 消息额外阻断
  const unverifiedItems = items.filter(
    (item) =>
      item.topicStatus === "UNVERIFIED" ||
      item.protoStatus === "UNVERIFIED"
  );
  if (unverifiedItems.length > 0) {
    blockingReasons.push(
      `no official source — ${unverifiedItems.length} 个消息为 UNVERIFIED`
    );
  }

  // 确定状态
  let status: OfficialReadinessStatus;
  if (blockingReasons.length > 0) {
    status = "LOCKED";
  } else if (warnings.length > 0) {
    status = "PARTIAL_READY";
  } else {
    status = "READY_FOR_LAB_TEST";
  }

  return {
    status,
    canConnectOfficial: false, // 当前永远为 false
    canPublishCommands: false, // 当前永远为 false
    canSubscribeState: false, // 当前永远为 false
    blockingReasons,
    warnings,
  };
}
