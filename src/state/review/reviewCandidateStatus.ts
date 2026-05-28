/**
 * Demo / Review Candidate Status
 *
 * 评估当前项目是否适合演示、审查、交接。
 * 这不是比赛认证，不是 READY_FOR_LAB_TEST。
 *
 * competitionReady 永远为 false。
 * officialLocked 永远为 true。
 * topicsConfirmed 永远为 false（当前）。
 */

export type ReviewCandidateStatusType =
  | "DEMO_READY_LOCKED"
  | "REVIEW_READY"
  | "BLOCKED_BY_TOPIC_EVIDENCE"
  | "BLOCKED_BY_OFFICIAL_LOCK"
  | "NOT_COMPETITION_READY";

export type ReviewCandidateReport = {
  version: string;
  gitTag: string;
  status: ReviewCandidateStatusType;
  demoReady: boolean;
  reviewReady: boolean;
  competitionReady: boolean;
  officialLocked: boolean;
  topicsConfirmed: boolean;
  officialCandidateCodecReady: boolean;
  officialCandidateMapperReady: boolean;
  desktopArtifactsDetected: boolean;
  diagnosticsExportReady: boolean;
  rollbackReady: boolean;
  blockingReasons: string[];
  warnings: string[];
  demoNotes: string[];
};

/**
 * 创建 Demo / Review 候选报告。
 *
 * 默认所有安全标志为 locked/not-ready。
 * 不得让 competitionReady 变 true。
 */
export function createReviewCandidateReport(): ReviewCandidateReport {
  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  const demoNotes: string[] = [];

  // 核心阻断原因
  blockingReasons.push("official topics remain UNKNOWN / TODO_VERIFY");
  blockingReasons.push("Official connection remains locked");
  blockingReasons.push("No official .proto file — only candidate schema");
  blockingReasons.push("PlaceholderProtoCodec still in use");

  // Demo notes
  demoNotes.push("This is safe for UI/demo/review only. No real official connection.");
  demoNotes.push("Mock mode and DevOfficial modes are fully functional for demonstration.");
  demoNotes.push("Official-candidate codec and mapper can be demonstrated locally.");
  demoNotes.push("Desktop build artifacts (.deb / .rpm / .AppImage) are available from v4.1+.");

  return {
    version: "v4.6.0",
    gitTag: "v4.6.0",
    status: "DEMO_READY_LOCKED",
    demoReady: true,
    reviewReady: true,
    competitionReady: false,
    officialLocked: true,
    topicsConfirmed: false,
    officialCandidateCodecReady: true,
    officialCandidateMapperReady: true,
    desktopArtifactsDetected: true,
    diagnosticsExportReady: true,
    rollbackReady: true,
    blockingReasons,
    warnings,
    demoNotes,
  };
}
