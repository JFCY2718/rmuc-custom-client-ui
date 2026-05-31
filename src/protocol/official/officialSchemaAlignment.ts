/**
 * Official Schema Alignment — v5.1.0
 *
 * 官方文档派生 schema 对齐状态。
 * 这是文档对齐，不是比赛认证，不是联网许可。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canUseInCompetition=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 *
 * 不导出任何真实联网函数。
 * 不导入 socket / mqtt / udp / tauri invoke。
 */

export type OfficialSchemaAlignmentStatus =
  | "ALIGNED"
  | "PARTIALLY_ALIGNED"
  | "MISSING_IN_CANDIDATE"
  | "EXTRA_IN_CANDIDATE"
  | "NEEDS_FIELD_REVIEW"
  | "NOT_APPLICABLE";

export type OfficialLabVerificationStatus =
  | "DOC_CONFIRMED"
  | "LAB_UNVERIFIED"
  | "LAB_VERIFIED"
  | "NOT_FOUND"
  | "SOURCE_UNKNOWN";

export interface OfficialInstructionEvidence {
  instructionName: string;
  topic: string;
  direction: string;
  sender: string;
  receiver: string;
  maxQos?: number;
  frequency?: string;
  schemaStatus: OfficialSchemaAlignmentStatus;
  labStatus: OfficialLabVerificationStatus;
  notes: string[];
}

export interface OfficialSchemaAlignmentReport {
  version: "v5.1.0";
  canUseInCompetition: false;
  canConnectOfficial: false;
  canOpenNetworkSockets: false;
  officialLocked: true;
  labVerified: false;
  canEnterManualNetworkLab: false;
  instructions: OfficialInstructionEvidence[];
  blockers: string[];
  warnings: string[];
}

/**
 * 创建官方 schema 对齐报告。
 *
 * 默认所有安全标志为 false/locked。
 * 不得让 canConnectOfficial 变 true。
 * 不得让 canUseInCompetition 变 true。
 * 不得让 canOpenNetworkSockets 变 true。
 */
export function createOfficialSchemaAlignmentReport(): OfficialSchemaAlignmentReport {
  const instructions: OfficialInstructionEvidence[] = [];
  const blockers: string[] = [];
  const warnings: string[] = [];

  // Server-to-Client Messages
  instructions.push({
    instructionName: "GameStatus",
    topic: "GameStatus",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["8 fields aligned", "PDF 2.2.3"],
  });

  instructions.push({
    instructionName: "GlobalUnitStatus",
    topic: "GlobalUnitStatus",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["14 fields aligned", "PDF 2.2.4"],
  });

  instructions.push({
    instructionName: "RobotDynamicStatus",
    topic: "RobotDynamicStatus",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["13 fields aligned", "PDF 2.2.11"],
  });

  instructions.push({
    instructionName: "RobotPosition",
    topic: "RobotPosition",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["5 fields aligned", "PDF 2.2.13"],
  });

  instructions.push({
    instructionName: "Buff",
    topic: "Buff",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["5 fields aligned", "PDF 2.2.14"],
  });

  instructions.push({
    instructionName: "PenaltyInfo",
    topic: "PenaltyInfo",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["3 fields aligned", "PDF 2.2.15"],
  });

  instructions.push({
    instructionName: "RadarInfoToClient",
    topic: "RadarInfoToClient",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["nested RadarSingleRobotInfo", "PDF 2.2.19"],
  });

  instructions.push({
    instructionName: "SentryStatusSync",
    topic: "SentryStatusSync",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["2 fields aligned", "PDF 2.2.30"],
  });

  instructions.push({
    instructionName: "DartSelectTargetStatusSync",
    topic: "DartSelectTargetStatusSync",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["2 fields aligned", "PDF 2.2.32"],
  });

  instructions.push({
    instructionName: "SentryCtrlResult",
    topic: "SentryCtrlResult",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["2 fields aligned", "PDF 2.2.34"],
  });

  instructions.push({
    instructionName: "AirSupportStatusSync",
    topic: "AirSupportStatusSync",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["5 fields aligned", "PDF 2.2.36"],
  });

  instructions.push({
    instructionName: "Event",
    topic: "Event",
    direction: "S→C",
    sender: "Server",
    receiver: "Custom Client",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["2 fields aligned", "PDF 2.2.7"],
  });

  // Client-to-Server Messages
  instructions.push({
    instructionName: "KeyboardMouseControl",
    topic: "KeyboardMouseControl",
    direction: "C→S",
    sender: "Custom Client",
    receiver: "Server",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["7 fields aligned", "PDF 2.2.1"],
  });

  instructions.push({
    instructionName: "CustomControl",
    topic: "CustomControl",
    direction: "C→S",
    sender: "Custom Client",
    receiver: "Server",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["1 field aligned", "PDF 2.2.2"],
  });

  instructions.push({
    instructionName: "MapClickInfo",
    topic: "MapClickInfo",
    direction: "C→S",
    sender: "Custom Client",
    receiver: "Server",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["8 fields aligned", "PDF 2.2.17"],
  });

  instructions.push({
    instructionName: "MapClickCmd",
    topic: "MapClickCmd",
    direction: "C→S",
    sender: "Custom Client",
    receiver: "Server",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["8 fields aligned", "PDF 2.2.18"],
  });

  instructions.push({
    instructionName: "RobotPerformanceSelectionCommand",
    topic: "RobotPerformanceSelectionCommand",
    direction: "C→S",
    sender: "Custom Client",
    receiver: "Server",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["3 fields aligned", "PDF 2.2.23"],
  });

  instructions.push({
    instructionName: "DartCommand",
    topic: "DartCommand",
    direction: "C→S",
    sender: "Custom Client",
    receiver: "Server",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["3 fields aligned", "PDF 2.2.31"],
  });

  instructions.push({
    instructionName: "SentryCtrlCommand",
    topic: "SentryCtrlCommand",
    direction: "C→S",
    sender: "Custom Client",
    receiver: "Server",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["1 field aligned", "PDF 2.2.33"],
  });

  instructions.push({
    instructionName: "AirSupportCommand",
    topic: "AirSupportCommand",
    direction: "C→S",
    sender: "Custom Client",
    receiver: "Server",
    schemaStatus: "ALIGNED",
    labStatus: "LAB_UNVERIFIED",
    notes: ["1 field aligned", "PDF 2.2.35"],
  });

  // 核心阻断原因
  blockers.push("Official standalone .proto file not found — only PDF message definitions");
  blockers.push("Real MQTT connect lab-unverified");
  blockers.push("Real UDP receive lab-unverified");
  blockers.push("Real HEVC decode lab-unverified");
  blockers.push("Competition use not confirmed");

  // 警告
  warnings.push("Schema is derived from official PDF message definitions");
  warnings.push("Topics are doc-confirmed but broker lab verification is pending");
  warnings.push("UDP 3334 is doc-confirmed but receive/decode lab verification is pending");
  warnings.push("6001 is source_unknown and must not be treated as official");

  return {
    version: "v5.1.0",
    canUseInCompetition: false,
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    officialLocked: true,
    labVerified: false,
    canEnterManualNetworkLab: false,
    instructions,
    blockers,
    warnings,
  };
}
