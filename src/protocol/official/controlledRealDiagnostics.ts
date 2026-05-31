/**
 * Controlled Real Diagnostics — v5.4.0
 *
 * 受控真实执行诊断导出模型。
 * 只导出类型和纯函数。
 * 不执行网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export interface ControlledRealDiagnostics {
  version: "v5.4.0";
  mode: "controlled-real" | "dry-run";
  authorizationPresent: boolean;
  authorizationTimestamp: string | null;
  networkActionRequested: boolean;
  networkActionExecuted: boolean;
  mqtt: {
    connected: boolean;
    subscribed: boolean;
    published: boolean;
    topic: string;
    payloadBytes: number;
    decodeResult: string;
    errors: string[];
  };
  udp: {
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
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    canUseInCompetition: false;
    officialLocked: true;
    labVerified: false;
  };
}

/**
 * 创建受控真实 dry-run 诊断。
 *
 * 默认所有网络操作为 false。
 * 不执行任何网络操作。
 */
export function createControlledRealDryRunDiagnostics(): ControlledRealDiagnostics {
  return {
    version: "v5.4.0",
    mode: "dry-run",
    authorizationPresent: false,
    authorizationTimestamp: null,
    networkActionRequested: false,
    networkActionExecuted: false,
    mqtt: {
      connected: false,
      subscribed: false,
      published: false,
      topic: "GameStatus",
      payloadBytes: 0,
      decodeResult: "NOT_ATTEMPTED",
      errors: [],
    },
    udp: {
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
 * 创建受控真实执行诊断模板。
 *
 * 供用户手动执行后填写。
 * 不执行任何网络操作。
 */
export function createControlledRealExecutionDiagnosticsTemplate(): ControlledRealDiagnostics {
  return {
    version: "v5.4.0",
    mode: "controlled-real",
    authorizationPresent: true,
    authorizationTimestamp: new Date().toISOString(),
    networkActionRequested: true,
    networkActionExecuted: false, // 用户手动执行后改为 true
    mqtt: {
      connected: false, // 用户手动连接后改为 true
      subscribed: false, // 用户手动订阅后改为 true
      published: false, // 永远为 false
      topic: "GameStatus",
      payloadBytes: 0, // 用户手动记录
      decodeResult: "NOT_ATTEMPTED", // 用户手动记录
      errors: [], // 用户手动记录
    },
    udp: {
      bindAttempted: false, // 用户手动 bind 后改为 true
      packetsReceived: 0, // 用户手动记录
      headerParsed: false, // 用户手动解析后改为 true
      frameId: 0, // 用户手动记录
      sliceId: 0, // 用户手动记录
      frameTotalBytes: 0, // 用户手动记录
      errors: [], // 用户手动记录
    },
    hevc: {
      decodeAttempted: false, // 永远为 false
      decodeResult: "NOT_ATTEMPTED", // 永远为 NOT_ATTEMPTED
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
