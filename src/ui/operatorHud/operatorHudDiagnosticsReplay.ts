/**
 * Operator HUD Diagnostics Replay — v5.4.2
 *
 * 操作手 HUD 诊断回放模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

export interface DiagnosticsReplayEvent {
  id: string;
  timestamp: number;
  level: "info" | "warning" | "error" | "success";
  category: string;
  message: string;
  details?: string;
}

export interface DiagnosticsReplayState {
  version: "v5.4.2";
  mode: "dry-run" | "replay";
  events: DiagnosticsReplayEvent[];
  currentIndex: number;
  isPlaying: boolean;
  playbackSpeed: number;
  safety: {
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    canUseInCompetition: false;
    officialLocked: true;
    noRealNetwork: true;
  };
}

/**
 * 创建 dry-run 诊断回放状态。
 *
 * 不执行网络操作。
 * 所有安全标志为 false/locked。
 */
export function createDryRunDiagnosticsReplayState(): DiagnosticsReplayState {
  return {
    version: "v5.4.2",
    mode: "dry-run",
    events: [
      {
        id: "evt-001",
        timestamp: Date.now() - 60000,
        level: "info",
        category: "system",
        message: "HUD 初始化完成",
        details: "v5.4.2 Operator HUD Layout Preview",
      },
      {
        id: "evt-002",
        timestamp: Date.now() - 50000,
        level: "info",
        category: "safety",
        message: "LabSafetyBadge 显示",
        details: "canConnectOfficial=false, noRealNetwork=true",
      },
      {
        id: "evt-003",
        timestamp: Date.now() - 40000,
        level: "warning",
        category: "network",
        message: "MQTT 未连接",
        details: "dry-run 模式，不执行真实连接",
      },
      {
        id: "evt-004",
        timestamp: Date.now() - 30000,
        level: "warning",
        category: "network",
        message: "UDP 未绑定",
        details: "dry-run 模式，不执行真实 bind",
      },
      {
        id: "evt-005",
        timestamp: Date.now() - 20000,
        level: "info",
        category: "layout",
        message: "布局预设已加载",
        details: "LabDryRun preset",
      },
      {
        id: "evt-006",
        timestamp: Date.now() - 10000,
        level: "success",
        category: "safety",
        message: "安全检查通过",
        details: "所有安全标志正确",
      },
    ],
    currentIndex: 0,
    isPlaying: false,
    playbackSpeed: 1,
    safety: {
      canConnectOfficial: false,
      canOpenNetworkSockets: false,
      canUseInCompetition: false,
      officialLocked: true,
      noRealNetwork: true,
    },
  };
}

/**
 * 总结诊断回放状态。
 *
 * 不执行网络操作。
 */
export function summarizeDiagnosticsReplayState(state: DiagnosticsReplayState): string {
  const lines: string[] = [];

  lines.push(`Version: ${state.version}`);
  lines.push(`Mode: ${state.mode}`);
  lines.push(`Events: ${state.events.length}`);
  lines.push(`Current Index: ${state.currentIndex}`);
  lines.push(`Playing: ${state.isPlaying}`);
  lines.push(`Speed: ${state.playbackSpeed}x`);
  lines.push(`\nSafety:`);
  lines.push(`  canConnectOfficial: ${state.safety.canConnectOfficial}`);
  lines.push(`  canOpenNetworkSockets: ${state.safety.canOpenNetworkSockets}`);
  lines.push(`  canUseInCompetition: ${state.safety.canUseInCompetition}`);
  lines.push(`  officialLocked: ${state.safety.officialLocked}`);
  lines.push(`  noRealNetwork: ${state.safety.noRealNetwork}`);

  return lines.join("\n");
}
