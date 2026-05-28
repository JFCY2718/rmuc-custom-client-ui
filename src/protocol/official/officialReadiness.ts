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

  // 检查 topic 状态
  const unconfirmedTopics = items.filter(
    (item) => item.topicStatus !== "CONFIRMED"
  );
  if (unconfirmedTopics.length > 0) {
    blockingReasons.push(
      `${unconfirmedTopics.length} 个 topic 未确认 (status != CONFIRMED)`
    );
  }

  // 检查 proto 状态
  const unconfirmedProtos = items.filter(
    (item) => item.protoStatus !== "CONFIRMED"
  );
  if (unconfirmedProtos.length > 0) {
    blockingReasons.push(
      `${unconfirmedProtos.length} 个 ProtoBuf message 未确认`
    );
  }

  // 检查 mapper 状态
  const unimplementedMappers = items.filter(
    (item) => item.mapperStatus !== "CONFIRMED"
  );
  if (unimplementedMappers.length > 0) {
    warnings.push(
      `${unimplementedMappers.length} 个 message mapper 未实现`
    );
  }

  // UNVERIFIED 消息额外警告
  const unverifiedItems = items.filter(
    (item) =>
      item.topicStatus === "UNVERIFIED" ||
      item.protoStatus === "UNVERIFIED"
  );
  if (unverifiedItems.length > 0) {
    blockingReasons.push(
      `${unverifiedItems.length} 个消息为 UNVERIFIED 状态`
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
