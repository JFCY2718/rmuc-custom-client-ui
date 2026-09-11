/**
 * Operator HUD Scenario Playback — v5.4.4
 *
 * 操作手 HUD 场景播放控制模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 所有函数只改变 mock state，不得触发网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

import type { OperatorHudScene } from "./operatorHudScenes";

export type OperatorHudPlaybackStatus = "IDLE" | "PLAYING" | "PAUSED" | "ENDED";

export interface OperatorHudPlaybackControl {
  status: OperatorHudPlaybackStatus;
  currentSceneIndex: number;
  scenes: OperatorHudScene[];
  autoAdvanceMs: number;
  elapsedMs: number;
}

export interface OperatorHudScenarioPlaybackState {
  version: "v5.4.4";
  playback: OperatorHudPlaybackControl;
  safety: {
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    canUseInCompetition: false;
    officialLocked: true;
    noRealNetwork: true;
  };
}

const ALL_SCENES: OperatorHudScene[] = [
  "PRE_MATCH_CHECK",
  "NORMAL_MATCH",
  "RADAR_WARNING",
  "LOW_HP_OR_OFFLINE",
  "LAB_DRY_RUN",
  "DIAGNOSTICS_REPLAY",
];

const SAFETY = {
  canConnectOfficial: false as const,
  canOpenNetworkSockets: false as const,
  canUseInCompetition: false as const,
  officialLocked: true as const,
  noRealNetwork: true as const,
};

/**
 * 创建默认场景播放状态。
 *
 * 不执行网络操作。
 * 所有安全标志为 false/locked。
 */
export function createDefaultScenarioPlaybackState(): OperatorHudScenarioPlaybackState {
  return {
    version: "v5.4.4",
    playback: {
      status: "IDLE",
      currentSceneIndex: 0,
      scenes: [...ALL_SCENES],
      autoAdvanceMs: 3000,
      elapsedMs: 0,
    },
    safety: SAFETY,
  };
}

/**
 * 播放场景。
 *
 * 只改变 mock state，不触发网络。
 */
export function playScenarioPlayback(
  state: OperatorHudScenarioPlaybackState
): OperatorHudScenarioPlaybackState {
  return {
    ...state,
    playback: {
      ...state.playback,
      status: "PLAYING",
    },
  };
}

/**
 * 暂停场景。
 *
 * 只改变 mock state，不触发网络。
 */
export function pauseScenarioPlayback(
  state: OperatorHudScenarioPlaybackState
): OperatorHudScenarioPlaybackState {
  return {
    ...state,
    playback: {
      ...state.playback,
      status: "PAUSED",
    },
  };
}

/**
 * 重置场景播放。
 *
 * 只改变 mock state，不触发网络。
 */
export function resetScenarioPlayback(
  state: OperatorHudScenarioPlaybackState
): OperatorHudScenarioPlaybackState {
  return {
    ...state,
    playback: {
      ...state.playback,
      status: "IDLE",
      currentSceneIndex: 0,
      elapsedMs: 0,
    },
  };
}

/**
 * 下一个场景。
 *
 * 只改变 mock state，不触发网络。
 */
export function nextScenarioPlaybackScene(
  state: OperatorHudScenarioPlaybackState
): OperatorHudScenarioPlaybackState {
  const nextIndex = Math.min(
    state.playback.currentSceneIndex + 1,
    state.playback.scenes.length - 1
  );
  const isEnded = nextIndex === state.playback.scenes.length - 1;
  return {
    ...state,
    playback: {
      ...state.playback,
      currentSceneIndex: nextIndex,
      status: isEnded ? "ENDED" : state.playback.status,
    },
  };
}

/**
 * 上一个场景。
 *
 * 只改变 mock state，不触发网络。
 */
export function previousScenarioPlaybackScene(
  state: OperatorHudScenarioPlaybackState
): OperatorHudScenarioPlaybackState {
  const prevIndex = Math.max(state.playback.currentSceneIndex - 1, 0);
  return {
    ...state,
    playback: {
      ...state.playback,
      currentSceneIndex: prevIndex,
      status: "IDLE",
    },
  };
}

/**
 * 获取当前场景 ID。
 */
export function getCurrentPlaybackScene(state: OperatorHudScenarioPlaybackState): OperatorHudScene {
  return state.playback.scenes[state.playback.currentSceneIndex];
}
