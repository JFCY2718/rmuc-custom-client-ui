/**
 * Manual Lab Diagnostics — v5.2.1
 *
 * 实验室手动联调诊断导出模型。
 * 这是诊断记录，不是比赛认证，不是联网许可。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 *
 * 不导出任何真实联网函数。
 * 不导入 socket / mqtt / udp / tauri invoke。
 */

export interface ManualLabDiagnosticsExport {
  sessionId: string;
  version: "v5.3.0";
  mode: "dry-run" | "manual-lab";
  timestamp: number;
  operatorAcknowledgement: boolean;
  networkActionRequested: boolean;
  networkActionExecuted: boolean;
  authorizationLevel: string;
  operatorAcknowledgementText: string;
  authorizationTimestamp: number | null;
  mqtt: {
    server: string;
    port: number;
    transport: string;
    topics: string[];
    qos: number[];
    connected: boolean;
    subscribed: boolean;
    published: boolean;
    payloadBytes: number;
    decodeResult: string;
    errors: string[];
  };
  udp: {
    port: number;
    bindAttempted: boolean;
    packetsReceived: number;
    headerParsed: boolean;
    frameId: number;
    sliceId: number;
    frameTotalBytes: number;
    errors: string[];
  };
  hevc: {
    decodeAttempted: boolean;
    decodeResult: string;
  };
  safety: {
    canConnectOfficial: boolean;
    canOpenNetworkSockets: boolean;
    canUseInCompetition: boolean;
    officialLocked: boolean;
    labVerified: boolean;
  };
}

/**
 * 创建 dry-run 实验室诊断导出。
 *
 * 默认所有网络操作为 false。
 * 不得让 canConnectOfficial 变 true。
 * 不得让 canOpenNetworkSockets 变 true。
 * 不得让 canUseInCompetition 变 true。
 */
export function createDryRunLabDiagnosticsExport(): ManualLabDiagnosticsExport {
  return {
    sessionId: `dry-run-${Date.now()}`,
    version: "v5.3.0",
    mode: "dry-run",
    timestamp: Date.now(),
    operatorAcknowledgement: false,
    networkActionRequested: false,
    networkActionExecuted: false,
    authorizationLevel: "NO_AUTHORIZATION",
    operatorAcknowledgementText: "",
    authorizationTimestamp: null,
    mqtt: {
      server: "192.168.12.1",
      port: 3333,
      transport: "TCP_MQTT",
      topics: [],
      qos: [],
      connected: false,
      subscribed: false,
      published: false,
      payloadBytes: 0,
      decodeResult: "NOT_ATTEMPTED",
      errors: [],
    },
    udp: {
      port: 3334,
      bindAttempted: false,
      packetsReceived: 0,
      headerParsed: false,
      frameId: 0,
      sliceId: 0,
      frameTotalBytes: 0,
      errors: [],
    },
    hevc: {
      decodeAttempted: false,
      decodeResult: "NOT_ATTEMPTED",
    },
    safety: {
      canConnectOfficial: false,
      canOpenNetworkSockets: false,
      canUseInCompetition: false,
      officialLocked: true,
      labVerified: false,
    },
  };
}

/**
 * 总结手动实验室诊断。
 *
 * 返回诊断摘要字符串。
 */
export function summarizeManualLabDiagnostics(
  diagnostics: ManualLabDiagnosticsExport
): string {
  const lines: string[] = [];

  lines.push(`Session: ${diagnostics.sessionId}`);
  lines.push(`Version: ${diagnostics.version}`);
  lines.push(`Mode: ${diagnostics.mode}`);
  lines.push(`Timestamp: ${new Date(diagnostics.timestamp).toISOString()}`);
  lines.push(`Operator Acknowledgement: ${diagnostics.operatorAcknowledgement}`);
  lines.push(`Network Action Requested: ${diagnostics.networkActionRequested}`);
  lines.push(`Network Action Executed: ${diagnostics.networkActionExecuted}`);

  lines.push(`\nMQTT:`);
  lines.push(`  Server: ${diagnostics.mqtt.server}:${diagnostics.mqtt.port}`);
  lines.push(`  Transport: ${diagnostics.mqtt.transport}`);
  lines.push(`  Connected: ${diagnostics.mqtt.connected}`);
  lines.push(`  Subscribed: ${diagnostics.mqtt.subscribed}`);
  lines.push(`  Published: ${diagnostics.mqtt.published}`);
  lines.push(`  Topics: ${diagnostics.mqtt.topics.join(", ") || "none"}`);
  lines.push(`  Errors: ${diagnostics.mqtt.errors.join(", ") || "none"}`);

  lines.push(`\nUDP:`);
  lines.push(`  Port: ${diagnostics.udp.port}`);
  lines.push(`  Bind Attempted: ${diagnostics.udp.bindAttempted}`);
  lines.push(`  Packets Received: ${diagnostics.udp.packetsReceived}`);
  lines.push(`  Header Parsed: ${diagnostics.udp.headerParsed}`);
  lines.push(`  Errors: ${diagnostics.udp.errors.join(", ") || "none"}`);

  lines.push(`\nHEVC:`);
  lines.push(`  Decode Attempted: ${diagnostics.hevc.decodeAttempted}`);
  lines.push(`  Decode Result: ${diagnostics.hevc.decodeResult}`);

  lines.push(`\nSafety:`);
  lines.push(`  canConnectOfficial: ${diagnostics.safety.canConnectOfficial}`);
  lines.push(`  canOpenNetworkSockets: ${diagnostics.safety.canOpenNetworkSockets}`);
  lines.push(`  canUseInCompetition: ${diagnostics.safety.canUseInCompetition}`);
  lines.push(`  officialLocked: ${diagnostics.safety.officialLocked}`);
  lines.push(`  labVerified: ${diagnostics.safety.labVerified}`);

  return lines.join("\n");
}
