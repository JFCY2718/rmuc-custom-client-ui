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

// --- v4.4: Unlock Criteria ---

export type UnlockCriterion = {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
};

export type UnlockCriteriaReport = {
  criteria: UnlockCriterion[];
  passedCount: number;
  totalCount: number;
  blockingReasons: string[];
  warnings: string[];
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

/**
 * v4.4: 获取 Official 解锁条件报告。
 *
 * 返回每项解锁条件的当前状态。
 * 大多数条件当前为 false 或 candidate-only。
 * 不得让 canConnectOfficial 变 true。
 */
export function getOfficialUnlockCriteriaReport(
  items: OfficialProtocolItem[] = officialProtocolItems
): UnlockCriteriaReport {
  const mqttItems = items.filter((item) => item.transport === "mqtt");
  const confirmedTopics = mqttItems.filter((item) => item.topicStatus === "CONFIRMED");
  const candidateProtos = items.filter(
    (item) => (item.protoStatus === "OFFICIAL_CANDIDATE" || item.protoStatus === "CONFIRMED") && item.transport === "mqtt"
  );

  const criteria: UnlockCriterion[] = [
    {
      id: "officialTopicsConfirmed",
      label: "Official topics confirmed",
      passed: confirmedTopics.length === mqttItems.length && mqttItems.length > 0,
      detail: `${confirmedTopics.length}/${mqttItems.length} MQTT topics confirmed`,
    },
    {
      id: "officialQoSConfirmed",
      label: "Official QoS confirmed",
      passed: false,
      detail: "QoS 未确认 — PDF 未提供",
    },
    {
      id: "officialFrequencyConfirmed",
      label: "Official frequency confirmed",
      passed: false,
      detail: "频率未确认 — PDF 未提供",
    },
    {
      id: "officialProtoAttachedOrCandidateAccepted",
      label: "Official proto attached or candidate accepted",
      passed: candidateProtos.length > 0,
      detail: `${candidateProtos.length} messages have OFFICIAL_CANDIDATE proto (not official .proto)`,
    },
    {
      id: "officialCodecCandidateReady",
      label: "Official codec candidate ready",
      passed: true,
      detail: "v4.3 official-candidate codec passes 22-message smoke test",
    },
    {
      id: "officialMapperCandidateReady",
      label: "Official mapper candidate ready",
      passed: true,
      detail: "v4.3 official-candidate mapper passes 19-message coverage test",
    },
    {
      id: "labGateReady",
      label: "Lab gate ready",
      passed: false,
      detail: "OfficialLabGate default enabled=false",
    },
    {
      id: "manualLabHarnessReady",
      label: "Manual lab harness ready",
      passed: true,
      detail: "docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md exists",
    },
    {
      id: "diagnosticsReady",
      label: "Diagnostics ready",
      passed: true,
      detail: "DiagnosticsPanel export available",
    },
    {
      id: "rollbackReady",
      label: "Rollback plan ready",
      passed: true,
      detail: "docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md exists",
    },
  ];

  const passedCount = criteria.filter((c) => c.passed).length;
  const blockingReasons: string[] = [];

  if (confirmedTopics.length < mqttItems.length) {
    blockingReasons.push(`missing official topic — ${mqttItems.length - confirmedTopics.length} topics unconfirmed`);
  }
  blockingReasons.push("official QoS not confirmed");
  blockingReasons.push("official frequency not confirmed");
  blockingReasons.push("official proto not attached — only candidate available");
  blockingReasons.push("PlaceholderProtoCodec still in use");

  return {
    criteria,
    passedCount,
    totalCount: criteria.length,
    blockingReasons,
    warnings: [],
  };
}

// --- v5.0: Evidence Status Reference ---
//
// v5.0.0 建立了 officialEvidenceStatus.ts，用于追踪官方协议证据状态。
// 由于 TypeScript 循环依赖风险，不在这里直接 import。
// 证据状态详见：docs/official/topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md
// 证据报告详见：docs/official/proto-source/OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md
//
// v5.0.0 安全声明：
// - canConnectOfficial 仍为 false
// - canUseInCompetition 仍为 false
// - canOpenNetworkSockets 仍为 false
// - OfficialLocked 仍锁定
// - 不允许真实联网
// - 不允许比赛使用
