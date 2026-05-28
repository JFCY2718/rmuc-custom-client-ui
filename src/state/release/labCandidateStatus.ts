/**
 * Locked Desktop Lab Candidate Status
 *
 * 评估当前项目是否可以作为锁定版桌面实验候选交付。
 * 这不是比赛认证，不是 READY_FOR_LAB_TEST。
 *
 * canUseInCompetition 永远为 false。
 * canConnectOfficial 永远为 false。
 * canOpenNetworkSockets 永远为 false。
 */

import { evaluateOfficialReadiness } from "../../protocol/official/officialReadiness";

export type LabCandidateStatusType =
  | "LOCKED_CANDIDATE"
  | "DESKTOP_BUILD_READY"
  | "QC_READY"
  | "READY_FOR_MANUAL_REVIEW"
  | "BLOCKED"
  | "NOT_COMPETITION_READY";

export type LabCandidateReport = {
  version: string;
  gitTag: string;
  status: LabCandidateStatusType;
  canUseInCompetition: boolean;
  canConnectOfficial: boolean;
  canOpenNetworkSockets: boolean;
  desktopBuildStatus: string;
  officialReadinessStatus: string;
  topicEvidenceStatus: string;
  protoCandidateStatus: string;
  mapperCandidateStatus: string;
  diagnosticsExportAvailable: boolean;
  rollbackPlanAvailable: boolean;
  blockingReasons: string[];
  warnings: string[];
  notes: string[];
};

/**
 * 创建锁定版桌面实验候选报告。
 *
 * 默认所有安全标志为 false/locked。
 * 不得让 canUseInCompetition 变 true。
 */
export function createLockedLabCandidateReport(): LabCandidateReport {
  const readiness = evaluateOfficialReadiness();

  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  const notes: string[] = [];

  // 核心阻断原因
  blockingReasons.push("Official remains locked because official topic evidence is incomplete");
  blockingReasons.push("All MQTT topics are UNKNOWN — cannot connect to official broker");
  blockingReasons.push("No official .proto file — only official-candidate schema available");
  blockingReasons.push("PlaceholderProtoCodec still in use — no official codec");
  blockingReasons.push("UDP/HEVC video stream not implemented");

  // 能力说明
  notes.push("Mock mode fully functional");
  notes.push("DevOfficial JSON / protobuf-dev / official-candidate codec modes available");
  notes.push("Official-candidate mapper covers 19 messages");
  notes.push("Tauri desktop shell builds successfully (.deb / .rpm / .AppImage)");
  notes.push("Diagnostics export available");
  notes.push("Video dry-run panel available");
  notes.push("Gated Rust networking scaffold exists (disabled by default)");

  // 状态判断
  let status: LabCandidateStatusType = "LOCKED_CANDIDATE";
  if (readiness.blockingReasons.length > 5) {
    status = "NOT_COMPETITION_READY";
  }

  return {
    version: "v4.5.0",
    gitTag: "v4.5.0",
    status,
    canUseInCompetition: false,
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    desktopBuildStatus: "BUILD_PASSED (v4.1 verified .deb / .rpm / .AppImage)",
    officialReadinessStatus: readiness.status,
    topicEvidenceStatus: "ALL_UNKNOWN — no official topic strings available",
    protoCandidateStatus: "OFFICIAL_CANDIDATE — 22 messages, not official .proto",
    mapperCandidateStatus: "CANDIDATE_READY — 19 messages mapped, not official mapper",
    diagnosticsExportAvailable: true,
    rollbackPlanAvailable: true,
    blockingReasons,
    warnings,
    notes,
  };
}
