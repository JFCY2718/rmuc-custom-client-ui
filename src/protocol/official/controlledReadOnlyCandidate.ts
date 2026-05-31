/**
 * Controlled Read-Only Candidate — v5.3.0
 *
 * 受控只读候选实现。
 * 只提供 dry-run candidate function。
 * 不真实连接。
 * 不导入真实 MQTT client。
 * 不导入 UDP socket。
 * 不调用 tauri invoke。
 * 不调用 Rust command。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export interface MqttReadOnlyDryRunPlan {
  version: "v5.3.0";
  executable: false;
  futureManualExecutionRequired: true;
  server: "192.168.12.1";
  port: 3333;
  transport: "TCP_MQTT_DOC_EXAMPLE_CONFIRMED";
  firstTopic: "GameStatus";
  subscribeOnly: true;
  publishAllowed: false;
  blockers: string[];
  warnings: string[];
}

export interface UdpReceiveOnlyDryRunPlan {
  version: "v5.3.0";
  executable: false;
  futureManualExecutionRequired: true;
  port: 3334;
  receiveOnly: true;
  parseHeaderOnly: true;
  hevcDecodeAllowed: false;
  sourceUnknownPorts: number[];
  blockers: string[];
  warnings: string[];
}

export interface ControlledReadOnlyExecutionPlan {
  version: "v5.3.0";
  executable: false;
  futureManualExecutionRequired: true;
  authorizationTextValid: boolean;
  mqtt: MqttReadOnlyDryRunPlan;
  udp: UdpReceiveOnlyDryRunPlan;
  canConnectOfficial: false;
  canOpenNetworkSockets: false;
  canUseInCompetition: false;
  blockers: string[];
  warnings: string[];
}

/**
 * 验证手动实验室授权语句。
 *
 * 只验证字符串，不打开网络。
 * 返回 true 表示语句匹配，false 表示不匹配。
 */
export function validateManualLabAuthorizationText(text: string): boolean {
  const required = "我确认当前处于授权实验室环境";
  return text.includes(required);
}

/**
 * 创建 MQTT 只读 dry-run 计划。
 *
 * 不真实连接。不导入 MQTT client。
 * 返回 executable=false, futureManualExecutionRequired=true。
 */
export function createMqttReadOnlyDryRunPlan(): MqttReadOnlyDryRunPlan {
  const blockers: string[] = [];
  const warnings: string[] = [];

  blockers.push("real MQTT connect lab-unverified");
  blockers.push("user explicit authorization required");
  blockers.push("v5.3 does not execute real network");

  warnings.push("this is a dry-run plan, not real execution");
  warnings.push("publish not allowed in v5.3");
  warnings.push("first topic is GameStatus (low risk)");

  return {
    version: "v5.3.0",
    executable: false,
    futureManualExecutionRequired: true,
    server: "192.168.12.1",
    port: 3333,
    transport: "TCP_MQTT_DOC_EXAMPLE_CONFIRMED",
    firstTopic: "GameStatus",
    subscribeOnly: true,
    publishAllowed: false,
    blockers,
    warnings,
  };
}

/**
 * 创建 UDP receive-only dry-run 计划。
 *
 * 不真实 bind。不导入 UDP socket。
 * 返回 executable=false, futureManualExecutionRequired=true。
 */
export function createUdpReceiveOnlyDryRunPlan(): UdpReceiveOnlyDryRunPlan {
  const blockers: string[] = [];
  const warnings: string[] = [];

  blockers.push("real UDP receive lab-unverified");
  blockers.push("user explicit authorization required");
  blockers.push("v5.3 does not execute real network");

  warnings.push("this is a dry-run plan, not real execution");
  warnings.push("HEVC decode not allowed in v5.3");
  warnings.push("6001 = SOURCE_UNKNOWN, not official port");
  warnings.push("parse header only (8 bytes)");

  return {
    version: "v5.3.0",
    executable: false,
    futureManualExecutionRequired: true,
    port: 3334,
    receiveOnly: true,
    parseHeaderOnly: true,
    hevcDecodeAllowed: false,
    sourceUnknownPorts: [6001],
    blockers,
    warnings,
  };
}

/**
 * 创建受控只读执行计划。
 *
 * 即使授权语句正确，也只返回 futureManualExecutionRequired=true，不自动执行。
 * 不得让 canConnectOfficial 变 true。
 * 不得让 canOpenNetworkSockets 变 true。
 * 不得让 canUseInCompetition 变 true。
 */
export function createControlledReadOnlyExecutionPlan(
  authorizationText?: string
): ControlledReadOnlyExecutionPlan {
  const blockers: string[] = [];
  const warnings: string[] = [];

  const authorizationTextValid = authorizationText
    ? validateManualLabAuthorizationText(authorizationText)
    : false;

  if (!authorizationTextValid) {
    blockers.push("user explicit authorization text not provided or invalid");
  }

  blockers.push("real MQTT connect lab-unverified");
  blockers.push("real UDP receive lab-unverified");
  blockers.push("real HEVC decode not attempted");
  blockers.push("v5.3 does not execute real network");

  warnings.push("this is a dry-run plan, not real execution");
  warnings.push("even with valid authorization, execution requires future manual trigger");
  warnings.push("publish not allowed in v5.3");
  warnings.push("HEVC decode not allowed in v5.3");
  warnings.push("competition use not allowed");

  return {
    version: "v5.3.0",
    executable: false,
    futureManualExecutionRequired: true,
    authorizationTextValid,
    mqtt: createMqttReadOnlyDryRunPlan(),
    udp: createUdpReceiveOnlyDryRunPlan(),
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    canUseInCompetition: false,
    blockers,
    warnings,
  };
}
