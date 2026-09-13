/**
 * Lab Dry-Run Preview — v5.3.0
 *
 * 实验室 dry-run 预览模型。
 * 只导出类型和纯函数。
 * 不导入 socket / mqtt / udp / tauri invoke。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export interface LabDryRunChecklistPreview {
  version: "v5.3.0";
  authorizationLevel: "NO_AUTHORIZATION";
  mode: "DRY_RUN_ONLY";
  checklistItems: { category: string; item: string; completed: boolean }[];
}

export interface LabDryRunSessionManifestPreview {
  version: "v5.3.0";
  authorizationLevel: "NO_AUTHORIZATION";
  mode: "DRY_RUN_ONLY";
  sessionId: string;
  mqtt: {
    server: "192.168.12.1";
    port: 3333;
    connected: false;
    subscribed: false;
    published: false;
    firstTopic: "GameStatus";
  };
  udp: {
    port: 3334;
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

export interface LabDryRunDiagnosticsPreview {
  version: "v5.3.0";
  mode: "DRY_RUN_ONLY";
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
  sourceUnknownPorts: number[];
}

/**
 * 创建 dry-run checklist 预览。
 *
 * 默认所有检查项为未完成。
 * 不执行任何网络操作。
 */
export function createLabDryRunChecklistPreview(): LabDryRunChecklistPreview {
  return {
    version: "v5.3.0",
    authorizationLevel: "NO_AUTHORIZATION",
    mode: "DRY_RUN_ONLY",
    checklistItems: [
      { category: "实验室环境", item: "确认当前处于授权实验室环境", completed: false },
      {
        category: "实验室环境",
        item: "确认赛事引擎 / 裁判系统环境由队伍或官方授权",
        completed: false,
      },
      { category: "实验室环境", item: "确认不在比赛现场", completed: false },
      { category: "设备网络", item: "确认本机 IP 可设置为 192.168.12.2", completed: false },
      { category: "设备网络", item: "确认普通启动路径不会打开网络", completed: false },
      { category: "Broker", item: "确认 broker 地址 192.168.12.1:3333 可达", completed: false },
      { category: "Broker", item: "确认只读 subscribe 优先", completed: false },
      { category: "Broker", item: "确认不会 publish 控制指令", completed: false },
      { category: "UDP", item: "确认 UDP 3334 视频流来源", completed: false },
      { category: "UDP", item: "确认 receive-only 优先", completed: false },
      { category: "UDP", item: "确认不会监听 6001", completed: false },
      { category: "操作员", item: "确认操作人员知道 MQTT/UDP 行为风险", completed: false },
      { category: "操作员", item: "确认操作人员知道回滚方式", completed: false },
      { category: "诊断导出", item: "确认 diagnostics export 可用", completed: false },
      { category: "回滚", item: "确认有回滚方式", completed: false },
      { category: "禁止事项", item: "确认不会 publish 控制指令", completed: false },
      { category: "禁止事项", item: "确认不会启用 HEVC 解码", completed: false },
      { category: "禁止事项", item: "确认不会用于比赛", completed: false },
    ],
  };
}

/**
 * 创建 dry-run session manifest 预览。
 *
 * 默认所有网络操作为 false。
 * 不执行任何网络操作。
 */
export function createLabDryRunSessionManifestPreview(): LabDryRunSessionManifestPreview {
  return {
    version: "v5.3.0",
    authorizationLevel: "NO_AUTHORIZATION",
    mode: "DRY_RUN_ONLY",
    sessionId: "dry-run-preview",
    mqtt: {
      server: "192.168.12.1",
      port: 3333,
      connected: false,
      subscribed: false,
      published: false,
      firstTopic: "GameStatus",
    },
    udp: {
      port: 3334,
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

/**
 * 创建 dry-run diagnostics 预览。
 *
 * 默认所有网络操作为 false。
 * 不执行任何网络操作。
 */
export function createLabDryRunDiagnosticsPreview(): LabDryRunDiagnosticsPreview {
  return {
    version: "v5.3.0",
    mode: "DRY_RUN_ONLY",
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
    sourceUnknownPorts: [6001],
  };
}
