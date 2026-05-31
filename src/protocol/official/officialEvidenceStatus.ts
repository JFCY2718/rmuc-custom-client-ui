/**
 * Official Evidence Status — v5.0.1
 *
 * 评估官方协议证据的当前状态。
 * 这是证据追踪，不是比赛认证，不是联网许可。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canUseInCompetition=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 */

export type OfficialEvidenceSourceKind =
  | "OFFICIAL_PDF"
  | "OFFICIAL_DOC_EXTRACT"
  | "OFFICIAL_PROTO_FILE"
  | "DERIVED_FROM_OFFICIAL_DOC"
  | "PROJECT_CANDIDATE"
  | "TODO_VERIFY";

export type OfficialEvidenceVerificationStatus =
  | "CONFIRMED_BY_OFFICIAL_DOC"
  | "DERIVED_FROM_OFFICIAL_DOC"
  | "PARTIALLY_CONFIRMED"
  | "LAB_UNVERIFIED"
  | "TODO_VERIFY"
  | "BLOCKED";

export interface OfficialEvidenceItem {
  id: string;
  name: string;
  sourceKind: OfficialEvidenceSourceKind;
  verificationStatus: OfficialEvidenceVerificationStatus;
  sourceFile: string;
  sourceVersion?: string;
  sourceSection?: string;
  notes: string[];
  risks: string[];
}

export interface OfficialEvidenceReport {
  version: "v5.0.1";
  canUseInCompetition: false;
  canConnectOfficial: false;
  canOpenNetworkSockets: false;
  officialLocked: true;
  topicEvidenceStatus: OfficialEvidenceVerificationStatus;
  protoEvidenceStatus: OfficialEvidenceVerificationStatus;
  labVerified: false;
  items: OfficialEvidenceItem[];
  blockers: string[];
  warnings: string[];
  // v5.0.1 新增
  evidenceGapStatus: string;
  v5_1EntryRecommended: boolean;
  v5_1EntryBlockers: string[];
  udpPortEvidenceItems: Array<{
    port: number;
    source: string;
    confidence: string;
    status: string;
  }>;
}

/**
 * 创建官方证据报告。
 *
 * 默认所有安全标志为 false/locked。
 * 不得让 canConnectOfficial 变 true。
 * 不得让 canUseInCompetition 变 true。
 * 不得让 canOpenNetworkSockets 变 true。
 */
export function createOfficialEvidenceReport(): OfficialEvidenceReport {
  const items: OfficialEvidenceItem[] = [];
  const blockers: string[] = [];
  const warnings: string[] = [];

  // Topic 证据
  items.push({
    id: "topic-evidence",
    name: "MQTT Topic Strings",
    sourceKind: "TODO_VERIFY",
    verificationStatus: "TODO_VERIFY",
    sourceFile: "docs/official/topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md",
    sourceVersion: "V1.3.1",
    sourceSection: "N/A",
    notes: [
      "PDF 未提供实际 MQTT topic 字符串",
      "所有 topic 为 DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED 或 TODO_VERIFY",
      "不能把 message name 直接当 topic",
    ],
    risks: [
      "不知道订阅哪个 topic",
      "无法连接官方 MQTT broker",
    ],
  });

  // Proto 证据
  items.push({
    id: "proto-evidence",
    name: "ProtoBuf Schema",
    sourceKind: "DERIVED_FROM_OFFICIAL_DOC",
    verificationStatus: "DERIVED_FROM_OFFICIAL_DOC",
    sourceFile: "docs/official/proto-source/OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md",
    sourceVersion: "V1.3.1",
    sourceSection: "Section 2.2",
    notes: [
      "PDF 提供了 36 个 ProtoBuf message 的字段定义",
      "字段类型、编号、枚举值完整",
      "但是 PDF 中的定义是文本格式，不是官方 .proto 文件",
      "official-candidate schema 是从 PDF 派生的候选实现",
    ],
    risks: [
      "字段号可能不正确",
      "可能存在字段遗漏或类型错误",
      "需要官方 .proto 文件确认",
    ],
  });

  // QoS / Frequency 证据
  items.push({
    id: "qos-frequency-evidence",
    name: "QoS / Frequency",
    sourceKind: "TODO_VERIFY",
    verificationStatus: "TODO_VERIFY",
    sourceFile: "N/A",
    notes: [
      "PDF 未提供 QoS 级别",
      "PDF 未提供消息频率",
    ],
    risks: [
      "无法正确配置 MQTT 客户端",
      "可能导致消息丢失或过载",
    ],
  });

  // UDP / HEVC 证据
  items.push({
    id: "udp-hevc-evidence",
    name: "UDP HEVC Video Stream",
    sourceKind: "OFFICIAL_PDF",
    verificationStatus: "LAB_UNVERIFIED",
    sourceFile: "docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md",
    sourceVersion: "V1.3.1",
    sourceSection: "Section 2.3",
    notes: [
      "PDF 确认 UDP HEVC 视频流存在",
      "端口 6001（注意：项目中使用 3334 是错误的）",
      "编码：HEVC (H.265)",
    ],
    risks: [
      "未实测验证",
      "端口号可能不正确（6001 vs 3334）",
      "HEVC 解码未实现",
    ],
  });

  // 核心阻断原因
  blockers.push("MQTT topic strings not confirmed — PDF 未提供");
  blockers.push("Official .proto file not obtained — 只有 PDF 派生 schema");
  blockers.push("QoS / frequency not confirmed — PDF 未提供");
  blockers.push("Real MQTT connection not tested — 未连接真实服务器");
  blockers.push("Real UDP/HEVC not tested — 未实测视频流");
  blockers.push("PlaceholderProtoCodec still in use — 无官方 codec");

  // 警告
  warnings.push("official-candidate schema is derived from PDF, not official .proto");
  warnings.push("UDP port in project (3334) may be incorrect (PDF says 6001)");
  warnings.push("All topic evidence is NONE or TODO_VERIFY");

  // v5.0.1 新增：证据缺口状态
  const evidenceGapStatus = "TOPIC_QOS_FREQUENCY_PROTO_UDP_UNVERIFIED";
  const v5_1EntryRecommended = false; // 需要人工确认
  const v5_1EntryBlockers = [
    "MQTT topic strings not confirmed",
    "QoS / frequency not confirmed",
    "Official .proto file not obtained",
    "UDP / HEVC not lab verified",
    "broker transport not confirmed",
  ];

  // v5.0.1 新增：UDP 端口证据
  const udpPortEvidenceItems = [
    {
      port: 6001,
      source: "PDF V1.3.1 Section 2.3",
      confidence: "HIGH",
      status: "OFFICIAL_EVIDENCE",
    },
    {
      port: 3334,
      source: "Early project planning",
      confidence: "LOW",
      status: "DEPRECATED_NO_OFFICIAL_EVIDENCE",
    },
  ];

  return {
    version: "v5.0.1",
    canUseInCompetition: false,
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    officialLocked: true,
    topicEvidenceStatus: "TODO_VERIFY",
    protoEvidenceStatus: "DERIVED_FROM_OFFICIAL_DOC",
    labVerified: false,
    items,
    blockers,
    warnings,
    evidenceGapStatus,
    v5_1EntryRecommended,
    v5_1EntryBlockers,
    udpPortEvidenceItems,
  };
}
