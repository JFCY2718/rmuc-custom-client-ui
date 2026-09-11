/**
 * Manual Lab Authorization — v5.2.1
 *
 * 实验室手动联调授权门禁模型。
 * 这是授权模型，不是比赛认证，不是联网许可。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 *
 * 不导出任何真实联网函数。
 * 不导入 socket / mqtt / udp / tauri invoke。
 */

export type ManualLabAuthorizationLevel =
  | "NO_AUTHORIZATION"
  | "DRY_RUN_AUTHORIZED"
  | "MANUAL_LAB_READ_ONLY_AUTHORIZED"
  | "MANUAL_LAB_PUBLISH_AUTHORIZED"
  | "COMPETITION_AUTHORIZED";

export interface ManualLabAuthorizationReport {
  version: "v5.3.0";
  authorizationLevel: ManualLabAuthorizationLevel;
  canUseInCompetition: false;
  canConnectOfficial: false;
  canOpenNetworkSockets: false;
  officialLocked: true;
  labVerified: false;
  readOnlyLabPrepared: boolean;
  publishAllowed: false;
  hevcDecodeAllowed: false;
  requiresExplicitUserAuthorization: true;
  requiredUserAuthorizationText: string;
  allowedFutureActions: string[];
  forbiddenActions: string[];
  // v5.3.0 新增
  combinedReadOnlyCandidatePrepared: boolean;
  dryRunPreviewAvailable: boolean;
  controlledReadOnlyMode: string;
  blockers: string[];
  warnings: string[];
}

/**
 * 创建手动实验室授权报告。
 *
 * 默认所有安全标志为 false/locked。
 * 不得让 canConnectOfficial 变 true。
 * 不得让 canOpenNetworkSockets 变 true。
 * 不得让 canUseInCompetition 变 true。
 */
export function createManualLabAuthorizationReport(): ManualLabAuthorizationReport {
  const blockers: string[] = [];
  const warnings: string[] = [];

  // 核心阻断原因
  blockers.push("user explicit lab authorization required");
  blockers.push("real MQTT connect lab-unverified");
  blockers.push("real UDP receive lab-unverified");
  blockers.push("real HEVC decode not attempted");
  blockers.push("official standalone .proto not found");
  blockers.push("competition use not confirmed");

  // 警告
  warnings.push("v5.2.1 authorization gate only");
  warnings.push("no real network execution");
  warnings.push("user must provide explicit authorization text");
  warnings.push("publish not allowed in v5.2.1");
  warnings.push("HEVC decode not allowed in v5.2.1");

  return {
    version: "v5.3.0",
    authorizationLevel: "NO_AUTHORIZATION",
    canUseInCompetition: false,
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    officialLocked: true,
    labVerified: false,
    readOnlyLabPrepared: true,
    publishAllowed: false,
    hevcDecodeAllowed: false,
    requiresExplicitUserAuthorization: true,
    requiredUserAuthorizationText:
      "我确认当前处于授权实验室环境，可以进行 manual lab-only MQTT/UDP receive 测试。允许在人工触发、dry-run 预检查通过、网络门禁开启的前提下，进行一次受控的 MQTT 只读订阅和 UDP 3334 receive-only 测试。不得 publish 控制指令，不得启用 HEVC 解码，不得用于比赛。",
    allowedFutureActions: [
      "MQTT subscribe (read-only, with explicit authorization)",
      "UDP 3334 receive-only (with explicit authorization)",
      "diagnostics export",
    ],
    forbiddenActions: [
      "real MQTT connect without explicit authorization",
      "MQTT publish",
      "UDP bind without explicit authorization",
      "UDP 6001",
      "HEVC decode",
      "competition use",
    ],
    // v5.3.0 新增
    combinedReadOnlyCandidatePrepared: true,
    dryRunPreviewAvailable: true,
    controlledReadOnlyMode: "AWAITING_EXPLICIT_AUTHORIZATION",
    blockers,
    warnings,
  };
}
