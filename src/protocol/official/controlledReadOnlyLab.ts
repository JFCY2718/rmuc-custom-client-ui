/**
 * Controlled Read-Only Lab — v5.3.0
 *
 * 受控只读实验室候选模型。
 * 只导出类型和纯函数。
 * 可以描述未来候选能力，但默认 disabled。
 * 不导入 socket / mqtt / udp / tauri invoke。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export type ControlledReadOnlyLabMode =
  | "DISABLED"
  | "DRY_RUN_ONLY"
  | "AWAITING_EXPLICIT_AUTHORIZATION"
  | "AUTHORIZED_BUT_NOT_EXECUTED"
  | "BLOCKED";

export interface ControlledReadOnlyLabReport {
  version: "v5.3.0";
  mode: ControlledReadOnlyLabMode;
  canUseInCompetition: false;
  canConnectOfficial: false;
  canOpenNetworkSockets: false;
  officialLocked: true;
  labVerified: false;
  requiresExplicitUserAuthorization: true;
  requiredUserAuthorizationText: string;
  mqttReadOnly: {
    prepared: true;
    enabledByDefault: false;
    server: "192.168.12.1";
    port: 3333;
    transport: "TCP_MQTT_DOC_EXAMPLE_CONFIRMED";
    firstTopic: "GameStatus";
    subscribeAllowedAfterAuthorization: true;
    publishAllowed: false;
    executedInThisVersion: false;
  };
  udpReceiveOnly: {
    prepared: true;
    enabledByDefault: false;
    port: 3334;
    sourceUnknownPorts: number[];
    bindAllowedAfterAuthorization: true;
    parseHeaderOnly: true;
    hevcDecodeAllowed: false;
    executedInThisVersion: false;
  };
  blockers: string[];
  warnings: string[];
}

/**
 * 创建受控只读实验室报告。
 *
 * 默认所有安全标志为 false/locked。
 * 不得让 canConnectOfficial 变 true。
 * 不得让 canOpenNetworkSockets 变 true。
 * 不得让 canUseInCompetition 变 true。
 *
 * subscribeAllowedAfterAuthorization / bindAllowedAfterAuthorization
 * 是"未来手动授权后候选能力"，不能导致当前 build 默认联网。
 */
export function createControlledReadOnlyLabReport(): ControlledReadOnlyLabReport {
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
  warnings.push("v5.3.0 controlled read-only candidate only");
  warnings.push("no real network execution in this version");
  warnings.push("user must provide explicit authorization text");
  warnings.push("publish not allowed in v5.3");
  warnings.push("HEVC decode not allowed in v5.3");
  warnings.push("6001 = SOURCE_UNKNOWN, not official port");

  return {
    version: "v5.3.0",
    mode: "AWAITING_EXPLICIT_AUTHORIZATION",
    canUseInCompetition: false,
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    officialLocked: true,
    labVerified: false,
    requiresExplicitUserAuthorization: true,
    requiredUserAuthorizationText:
      "我确认当前处于授权实验室环境，可以进行 manual lab-only MQTT/UDP receive 测试。允许在人工触发、dry-run 预检查通过、网络门禁开启的前提下，进行一次受控的 MQTT 只读订阅和 UDP 3334 receive-only 测试。不得 publish 控制指令，不得启用 HEVC 解码，不得用于比赛。",
    mqttReadOnly: {
      prepared: true,
      enabledByDefault: false,
      server: "192.168.12.1",
      port: 3333,
      transport: "TCP_MQTT_DOC_EXAMPLE_CONFIRMED",
      firstTopic: "GameStatus",
      subscribeAllowedAfterAuthorization: true,
      publishAllowed: false,
      executedInThisVersion: false,
    },
    udpReceiveOnly: {
      prepared: true,
      enabledByDefault: false,
      port: 3334,
      sourceUnknownPorts: [6001],
      bindAllowedAfterAuthorization: true,
      parseHeaderOnly: true,
      hevcDecodeAllowed: false,
      executedInThisVersion: false,
    },
    blockers,
    warnings,
  };
}
