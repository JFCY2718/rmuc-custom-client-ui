/**
 * Official Evidence Status — v5.2.0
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
  version: "v5.2.0";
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
  // v5.2.0 新增
  topicRuleStatus: string;
  topicValueSource: string;
  qosFrequencyStatus: string;
  mqttTransportStatus: string;
  udpVideoPortStatus: string;
  udpVideoPort: number;
  sourceUnknownPorts: number[];
  officialStandaloneProtoStatus: string;
  pdfMessageDefinitionStatus: string;
  canEnterV5_1SchemaAlignmentOnly: boolean;
  canEnterManualNetworkLab: boolean;
  schemaAlignmentCompleted: boolean;
  manualLabPlanningCompleted: boolean;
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
    sourceKind: "OFFICIAL_PDF",
    verificationStatus: "CONFIRMED_BY_OFFICIAL_DOC",
    sourceFile: "docs/official/topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md",
    sourceVersion: "V1.3.1",
    sourceSection: "2.1 指令概览",
    notes: [
      "topic 为对应的指令名（CONFIRMED_BY_OFFICIAL_DOC）",
      "指令概览表已给出指令名列表",
      "topic values = GameStatus / RobotDynamicStatus / KeyboardMouseControl 等",
    ],
    risks: [
      "真实 MQTT 连接未验证",
      "subscribe/publish 未验证",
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
    sourceKind: "OFFICIAL_PDF",
    verificationStatus: "CONFIRMED_BY_OFFICIAL_DOC",
    sourceFile: "docs/official/topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md",
    sourceVersion: "V1.3.1",
    sourceSection: "2.1 指令概览",
    notes: [
      "指令概览表给出最高 QoS 等级",
      "指令概览表给出频率",
    ],
    risks: [
      "真实 MQTT 连接未验证",
    ],
  });

  // UDP / HEVC 证据
  items.push({
    id: "udp-hevc-evidence",
    name: "UDP HEVC Video Stream",
    sourceKind: "OFFICIAL_PDF",
    verificationStatus: "CONFIRMED_BY_OFFICIAL_DOC",
    sourceFile: "docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md",
    sourceVersion: "V1.3.1",
    sourceSection: "自定义客户端协议",
    notes: [
      "UDP 端口 3334（CONFIRMED_BY_OFFICIAL_DOC）",
      "编码：HEVC (H.265)（DOC_CONFIRMED_HEVC）",
      "包头：8 bytes（帧编号、分片序号、总字节数）",
      "6001 = SOURCE_UNKNOWN，不得作为官方端口",
    ],
    risks: [
      "真实 UDP 收包未验证",
      "真实 HEVC 解码未验证",
    ],
  });

  // 核心阻断原因
  blockers.push("Official standalone .proto file not found — only PDF message definitions");
  blockers.push("Real MQTT connection not tested — 需要实验室验证");
  blockers.push("Real UDP receive not tested — 需要实验室验证");
  blockers.push("Real HEVC decode not tested — 需要实验室验证");
  blockers.push("PlaceholderProtoCodec still in use — 无官方 codec");

  // 警告
  warnings.push("official-candidate schema is derived from PDF, not official .proto");
  warnings.push("6001 = SOURCE_UNKNOWN, not official port");
  warnings.push("Real MQTT / UDP / HEVC need lab verification");

  // v5.0.2 新增：证据状态
  const topicRuleStatus = "CONFIRMED_BY_OFFICIAL_DOC";
  const topicValueSource = "DERIVED_FROM_INSTRUCTION_NAMES";
  const qosFrequencyStatus = "CONFIRMED_BY_OFFICIAL_DOC";
  const mqttTransportStatus = "DOC_EXAMPLE_CONFIRMED_LAB_UNVERIFIED";
  const udpVideoPortStatus = "CONFIRMED_BY_OFFICIAL_DOC";
  const udpVideoPort = 3334;
  const sourceUnknownPorts = [6001];
  const officialStandaloneProtoStatus = "NOT_FOUND";
  const pdfMessageDefinitionStatus = "CONFIRMED_BY_OFFICIAL_DOC";
  const canEnterV5_1SchemaAlignmentOnly = true;
  const canEnterManualNetworkLab = false;

  // v5.1.0 新增：schema alignment 状态
  const schemaAlignmentCompleted = true;

  // v5.2.0 新增：manual lab planning 状态
  const manualLabPlanningCompleted = true;

  return {
    version: "v5.2.0",
    canUseInCompetition: false,
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    officialLocked: true,
    topicEvidenceStatus: "CONFIRMED_BY_OFFICIAL_DOC",
    protoEvidenceStatus: "DERIVED_FROM_OFFICIAL_DOC",
    labVerified: false,
    items,
    blockers,
    warnings,
    topicRuleStatus,
    topicValueSource,
    qosFrequencyStatus,
    mqttTransportStatus,
    udpVideoPortStatus,
    udpVideoPort,
    sourceUnknownPorts,
    officialStandaloneProtoStatus,
    pdfMessageDefinitionStatus,
    canEnterV5_1SchemaAlignmentOnly,
    canEnterManualNetworkLab,
    schemaAlignmentCompleted,
    manualLabPlanningCompleted,
  };
}
