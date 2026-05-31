/**
 * Controlled Read-Only Diagnostics — v5.3.0
 *
 * 受控只读实验室诊断导出模型。
 * 只导出类型和纯函数。
 * 不执行网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export interface ControlledReadOnlyDryRunDiagnostics {
  version: "v5.3.0";
  mode: "dry-run";
  authorizationPresent: false;
  networkActionRequested: false;
  networkActionExecuted: false;
  mqtt: {
    connected: false;
    subscribed: false;
    published: false;
  };
  udp: {
    bindAttempted: false;
    packetsReceived: 0;
  };
  hevc: {
    decodeAttempted: false;
  };
  safety: {
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    canUseInCompetition: false;
    officialLocked: true;
  };
}

/**
 * 创建受控只读 dry-run 诊断导出。
 *
 * 默认所有网络操作为 false。
 * 不得让 canConnectOfficial 变 true。
 * 不得让 canOpenNetworkSockets 变 true。
 * 不得让 canUseInCompetition 变 true。
 */
export function createControlledReadOnlyDryRunDiagnostics(): ControlledReadOnlyDryRunDiagnostics {
  return {
    version: "v5.3.0",
    mode: "dry-run",
    authorizationPresent: false,
    networkActionRequested: false,
    networkActionExecuted: false,
    mqtt: {
      connected: false,
      subscribed: false,
      published: false,
    },
    udp: {
      bindAttempted: false,
      packetsReceived: 0,
    },
    hevc: {
      decodeAttempted: false,
    },
    safety: {
      canConnectOfficial: false,
      canOpenNetworkSockets: false,
      canUseInCompetition: false,
      officialLocked: true,
    },
  };
}
