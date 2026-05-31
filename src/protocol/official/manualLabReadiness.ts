/**
 * Manual Lab Readiness — v5.2.1
 *
 * 实验室手动联调候选规划状态。
 * 这是规划模型，不是比赛认证，不是联网许可。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 *
 * 不导出任何真实联网函数。
 * 不导入 socket / mqtt / udp / tauri invoke。
 */

export type ManualLabMode =
  | "DISABLED"
  | "DRY_RUN_ONLY"
  | "MANUAL_LAB_PLANNED"
  | "MANUAL_LAB_REQUIRES_USER_CONFIRMATION"
  | "MANUAL_LAB_BLOCKED";

export interface ManualLabReadinessReport {
  version: "v5.2.1";
  mode: ManualLabMode;
  canUseInCompetition: false;
  canConnectOfficial: false;
  canOpenNetworkSockets: false;
  officialLocked: true;
  labVerified: false;
  mqtt: {
    server: "192.168.12.1";
    port: 3333;
    transport: "TCP_MQTT_DOC_EXAMPLE_CONFIRMED";
    topicRule: "INSTRUCTION_NAME";
    realConnectStatus: "LAB_UNVERIFIED";
    dryRunOnly: true;
  };
  udp: {
    videoPort: 3334;
    sourceUnknownPorts: number[];
    receiveStatus: "LAB_UNVERIFIED";
    bindAttemptAllowed: false;
    dryRunOnly: true;
  };
  hevc: {
    docConfirmed: true;
    decodeStatus: "NOT_ATTEMPTED";
    decodeAllowed: false;
  };
  blockers: string[];
  warnings: string[];
}

/**
 * 创建手动实验室就绪报告。
 *
 * 默认所有安全标志为 false/locked。
 * 不得让 canConnectOfficial 变 true。
 * 不得让 canOpenNetworkSockets 变 true。
 * 不得让 canUseInCompetition 变 true。
 */
export function createManualLabReadinessReport(): ManualLabReadinessReport {
  const blockers: string[] = [];
  const warnings: string[] = [];

  // 核心阻断原因
  blockers.push("real MQTT connect lab-unverified");
  blockers.push("real UDP receive lab-unverified");
  blockers.push("real HEVC decode not attempted");
  blockers.push("official standalone .proto not found");
  blockers.push("competition use not confirmed");

  // 警告
  warnings.push("v5.2 planning only");
  warnings.push("no real network execution");
  warnings.push("user confirmation required before any lab network");
  warnings.push("UDP 3334 doc-confirmed but no bind in this version");
  warnings.push("6001 source unknown");

  return {
    version: "v5.2.1",
    mode: "DRY_RUN_ONLY",
    canUseInCompetition: false,
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    officialLocked: true,
    labVerified: false,
    mqtt: {
      server: "192.168.12.1",
      port: 3333,
      transport: "TCP_MQTT_DOC_EXAMPLE_CONFIRMED",
      topicRule: "INSTRUCTION_NAME",
      realConnectStatus: "LAB_UNVERIFIED",
      dryRunOnly: true,
    },
    udp: {
      videoPort: 3334,
      sourceUnknownPorts: [6001],
      receiveStatus: "LAB_UNVERIFIED",
      bindAttemptAllowed: false,
      dryRunOnly: true,
    },
    hevc: {
      docConfirmed: true,
      decodeStatus: "NOT_ATTEMPTED",
      decodeAllowed: false,
    },
    blockers,
    warnings,
  };
}
