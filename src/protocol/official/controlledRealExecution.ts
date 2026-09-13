/**
 * Controlled Real Execution — v5.4.0
 *
 * 受控真实只读执行模型。
 * 提供执行计划和验证，但不执行真实网络操作。
 * 真实网络操作必须由用户手动触发。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export type ControlledExecutionPhase =
  | "NOT_STARTED"
  | "AUTHORIZATION_VERIFIED"
  | "DRY_RUN_PASSED"
  | "READY_FOR_MANUAL_EXECUTION"
  | "MANUAL_EXECUTION_IN_PROGRESS"
  | "COMPLETED"
  | "FAILED"
  | "ROLLED_BACK";

export interface MqttReadOnlyExecutionPlan {
  version: "v5.4.0";
  phase: ControlledExecutionPhase;
  server: "192.168.12.1";
  port: 3333;
  transport: "TCP_MQTT";
  topic: "GameStatus";
  qos: 1;
  subscribeOnly: true;
  publishAllowed: false;
  requiresManualTrigger: true;
  requiresLabToken: true;
  requiresDryRunPassed: true;
  executionSteps: string[];
  rollbackSteps: string[];
  diagnosticsFields: string[];
}

export interface UdpReceiveOnlyExecutionPlan {
  version: "v5.4.0";
  phase: ControlledExecutionPhase;
  port: 3334;
  receiveOnly: true;
  parseHeaderOnly: true;
  hevcDecodeAllowed: false;
  sourceUnknownPorts: number[];
  requiresManualTrigger: true;
  requiresLabToken: true;
  requiresDryRunPassed: true;
  executionSteps: string[];
  rollbackSteps: string[];
  diagnosticsFields: string[];
}

export interface ControlledRealExecutionReport {
  version: "v5.4.0";
  phase: ControlledExecutionPhase;
  authorizationVerified: boolean;
  dryRunPassed: boolean;
  mqtt: MqttReadOnlyExecutionPlan;
  udp: UdpReceiveOnlyExecutionPlan;
  canConnectOfficial: false;
  canOpenNetworkSockets: false;
  canUseInCompetition: false;
  officialLocked: true;
  labVerified: false;
  blockers: string[];
  warnings: string[];
}

/**
 * 创建 MQTT 只读执行计划。
 *
 * 不执行真实连接。只提供执行计划。
 * 真实连接必须由用户手动触发。
 */
export function createMqttReadOnlyExecutionPlan(): MqttReadOnlyExecutionPlan {
  return {
    version: "v5.4.0",
    phase: "READY_FOR_MANUAL_EXECUTION",
    server: "192.168.12.1",
    port: 3333,
    transport: "TCP_MQTT",
    topic: "GameStatus",
    qos: 1,
    subscribeOnly: true,
    publishAllowed: false,
    requiresManualTrigger: true,
    requiresLabToken: true,
    requiresDryRunPassed: true,
    executionSteps: [
      "1. 确认 RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY 已设置",
      "2. 确认本机 IP = 192.168.12.2",
      "3. 确认 broker 192.168.12.1:3333 可达",
      "4. 执行 dry-run preflight 检查",
      "5. 用户手动触发 MQTT connect",
      "6. 用户手动触发 subscribe GameStatus",
      "7. 记录 topic、QoS、payload bytes、decode result、timestamp",
      "8. 导出 diagnostics",
      "9. 用户手动断开连接",
    ],
    rollbackSteps: [
      "1. 断开 MQTT 连接",
      "2. 清除 RMUC_ALLOW_LAB_NETWORK",
      "3. 恢复默认配置",
      "4. 导出 diagnostics",
    ],
    diagnosticsFields: [
      "sessionId",
      "timestamp",
      "server",
      "port",
      "topic",
      "qos",
      "connected",
      "subscribed",
      "published",
      "payloadBytes",
      "decodeResult",
      "errors",
    ],
  };
}

/**
 * 创建 UDP receive-only 执行计划。
 *
 * 不执行真实 bind。只提供执行计划。
 * 真实 bind 必须由用户手动触发。
 */
export function createUdpReceiveOnlyExecutionPlan(): UdpReceiveOnlyExecutionPlan {
  return {
    version: "v5.4.0",
    phase: "READY_FOR_MANUAL_EXECUTION",
    port: 3334,
    receiveOnly: true,
    parseHeaderOnly: true,
    hevcDecodeAllowed: false,
    sourceUnknownPorts: [6001],
    requiresManualTrigger: true,
    requiresLabToken: true,
    requiresDryRunPassed: true,
    executionSteps: [
      "1. 确认 RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY 已设置",
      "2. 确认 UDP 3334 视频流来源",
      "3. 执行 dry-run preflight 检查",
      "4. 用户手动触发 UDP bind 3334",
      "5. 收到包后只解析前 8 字节包头",
      "6. 记录 frame_id、slice_id、frame_total_bytes、packet_size、timestamp",
      "7. 不解码 HEVC",
      "8. 导出 diagnostics",
      "9. 用户手动关闭 socket",
    ],
    rollbackSteps: [
      "1. 关闭 UDP socket",
      "2. 清除 RMUC_ALLOW_LAB_NETWORK",
      "3. 恢复默认配置",
      "4. 导出 diagnostics",
    ],
    diagnosticsFields: [
      "sessionId",
      "timestamp",
      "port",
      "bindAttempted",
      "packetsReceived",
      "headerParsed",
      "frameId",
      "sliceId",
      "frameTotalBytes",
      "errors",
    ],
  };
}

/**
 * 创建受控真实执行报告。
 *
 * 不执行真实网络。只提供执行计划和验证。
 * 真实执行必须由用户手动触发。
 */
export function createControlledRealExecutionReport(
  authorizationVerified: boolean,
  dryRunPassed: boolean
): ControlledRealExecutionReport {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!authorizationVerified) {
    blockers.push("authorization not verified");
  }
  if (!dryRunPassed) {
    blockers.push("dry-run not passed");
  }

  blockers.push("real MQTT connect lab-unverified");
  blockers.push("real UDP receive lab-unverified");
  blockers.push("real HEVC decode not attempted");

  warnings.push("real network requires manual trigger by user");
  warnings.push("publish not allowed");
  warnings.push("HEVC decode not allowed");
  warnings.push("competition use not allowed");
  warnings.push("6001 = SOURCE_UNKNOWN, not official port");

  const phase: ControlledExecutionPhase =
    authorizationVerified && dryRunPassed
      ? "READY_FOR_MANUAL_EXECUTION"
      : authorizationVerified
        ? "AUTHORIZATION_VERIFIED"
        : "NOT_STARTED";

  return {
    version: "v5.4.0",
    phase,
    authorizationVerified,
    dryRunPassed,
    mqtt: createMqttReadOnlyExecutionPlan(),
    udp: createUdpReceiveOnlyExecutionPlan(),
    canConnectOfficial: false,
    canOpenNetworkSockets: false,
    canUseInCompetition: false,
    officialLocked: true,
    labVerified: false,
    blockers,
    warnings,
  };
}
