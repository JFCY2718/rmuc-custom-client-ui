/**
 * Operator HUD Mock Scenarios — v5.4.3
 *
 * 操作手 HUD 模拟场景模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

import type { OperatorHudMockMatchState } from "./operatorHudMockState";
import type { OperatorHudScene } from "./operatorHudScenes";

const SAFETY = {
  canUseInCompetition: false as const,
  canConnectOfficial: false as const,
  canOpenNetworkSockets: false as const,
  labVerified: false as const,
  officialLocked: true as const,
  noRealNetwork: true as const,
};

/**
 * 创建赛前检查 mock 状态。
 */
export function createPreMatchCheckMockState(): OperatorHudMockMatchState {
  return {
    version: "v5.4.3",
    gameTimeRemaining: 0,
    matchPhase: "NOT_STARTED",
    blueTeam: { team: "blue", score: 0, baseHp: 5000, outpostHp: 1500, economy: 0 },
    redTeam: { team: "red", score: 0, baseHp: 5000, outpostHp: 1500, economy: 0 },
    ownRobots: [
      {
        id: "hero-1",
        name: "英雄",
        hp: 600,
        maxHp: 600,
        heat: 0,
        heatLimit: 240,
        level: 1,
        alive: true,
        online: true,
        position: { x: 100, y: 200 },
        team: "blue",
      },
      {
        id: "engineer-1",
        name: "工程",
        hp: 300,
        maxHp: 300,
        heat: 0,
        heatLimit: 0,
        level: 1,
        alive: true,
        online: true,
        position: { x: 150, y: 200 },
        team: "blue",
      },
      {
        id: "infantry-1",
        name: "步兵1",
        hp: 200,
        maxHp: 200,
        heat: 0,
        heatLimit: 180,
        level: 1,
        alive: true,
        online: true,
        position: { x: 200, y: 200 },
        team: "blue",
      },
      {
        id: "infantry-2",
        name: "步兵2",
        hp: 200,
        maxHp: 200,
        heat: 0,
        heatLimit: 180,
        level: 1,
        alive: true,
        online: true,
        position: { x: 250, y: 200 },
        team: "blue",
      },
      {
        id: "sentinel-1",
        name: "哨兵",
        hp: 400,
        maxHp: 400,
        heat: 0,
        heatLimit: 200,
        level: 1,
        alive: true,
        online: true,
        position: { x: 80, y: 300 },
        team: "blue",
      },
      {
        id: "aerial-1",
        name: "无人机",
        hp: 100,
        maxHp: 100,
        heat: 0,
        heatLimit: 0,
        level: 1,
        alive: true,
        online: true,
        position: { x: 150, y: 350 },
        team: "blue",
      },
    ],
    enemyRobots: [],
    radarWarning: { active: false, enemyPositions: [], warningLevel: "low" },
    buffZones: [
      { id: "buff-1", name: "增益区 A", active: false, owner: "neutral", type: "heal" },
      { id: "buff-2", name: "增益区 B", active: false, owner: "neutral", type: "attack" },
    ],
    miniMap: { width: 300, height: 300, robotPositions: [], buffZones: [] },
    videoOverlay: { connected: false, resolution: "1920x1080", fps: 0, source: "none (pre-match)" },
    diagnostics: {
      eventCount: 1,
      lastEventMessage: "赛前检查中 — 所有机器人在线",
      lastEventLevel: "info",
    },
    safety: SAFETY,
  };
}

/**
 * 创建正常比赛 mock 状态。
 */
export function createNormalMatchMockState(): OperatorHudMockMatchState {
  return {
    version: "v5.4.3",
    gameTimeRemaining: 285,
    matchPhase: "NORMAL",
    blueTeam: { team: "blue", score: 12, baseHp: 4800, outpostHp: 1200, economy: 350 },
    redTeam: { team: "red", score: 8, baseHp: 4500, outpostHp: 1000, economy: 280 },
    ownRobots: [
      {
        id: "hero-1",
        name: "英雄",
        hp: 450,
        maxHp: 600,
        heat: 120,
        heatLimit: 240,
        level: 3,
        alive: true,
        online: true,
        position: { x: 300, y: 250 },
        team: "blue",
      },
      {
        id: "engineer-1",
        name: "工程",
        hp: 280,
        maxHp: 300,
        heat: 0,
        heatLimit: 0,
        level: 2,
        alive: true,
        online: true,
        position: { x: 150, y: 180 },
        team: "blue",
      },
      {
        id: "infantry-1",
        name: "步兵1",
        hp: 180,
        maxHp: 200,
        heat: 90,
        heatLimit: 180,
        level: 2,
        alive: true,
        online: true,
        position: { x: 350, y: 300 },
        team: "blue",
      },
      {
        id: "infantry-2",
        name: "步兵2",
        hp: 50,
        maxHp: 200,
        heat: 150,
        heatLimit: 180,
        level: 1,
        alive: true,
        online: true,
        position: { x: 200, y: 350 },
        team: "blue",
      },
      {
        id: "sentinel-1",
        name: "哨兵",
        hp: 400,
        maxHp: 400,
        heat: 80,
        heatLimit: 200,
        level: 2,
        alive: true,
        online: true,
        position: { x: 80, y: 300 },
        team: "blue",
      },
      {
        id: "aerial-1",
        name: "无人机",
        hp: 80,
        maxHp: 100,
        heat: 0,
        heatLimit: 0,
        level: 1,
        alive: true,
        online: true,
        position: { x: 250, y: 400 },
        team: "blue",
      },
    ],
    enemyRobots: [
      {
        id: "enemy-hero-1",
        name: "敌方英雄",
        hp: 500,
        maxHp: 600,
        heat: 100,
        heatLimit: 240,
        level: 3,
        alive: true,
        online: true,
        position: { x: 500, y: 400 },
        team: "red",
      },
      {
        id: "enemy-infantry-1",
        name: "敌方步兵1",
        hp: 150,
        maxHp: 200,
        heat: 80,
        heatLimit: 180,
        level: 2,
        alive: true,
        online: true,
        position: { x: 450, y: 350 },
        team: "red",
      },
      {
        id: "enemy-infantry-2",
        name: "敌方步兵2",
        hp: 0,
        maxHp: 200,
        heat: 0,
        heatLimit: 180,
        level: 1,
        alive: false,
        online: false,
        position: { x: 400, y: 300 },
        team: "red",
      },
    ],
    radarWarning: { active: false, enemyPositions: [], warningLevel: "low" },
    buffZones: [
      { id: "buff-1", name: "增益区 A", active: true, owner: "blue", type: "heal" },
      { id: "buff-2", name: "增益区 B", active: true, owner: "red", type: "attack" },
    ],
    miniMap: {
      width: 300,
      height: 300,
      robotPositions: [
        { x: 300, y: 250, team: "blue", robotId: "hero-1" },
        { x: 500, y: 400, team: "red", robotId: "enemy-hero-1" },
      ],
      buffZones: [{ x: 150, y: 150, active: true }],
    },
    videoOverlay: { connected: true, resolution: "1920x1080", fps: 30, source: "mock-udp-3334" },
    diagnostics: {
      eventCount: 5,
      lastEventMessage: "步兵2 血量低 (50/200)",
      lastEventLevel: "warning",
    },
    safety: SAFETY,
  };
}

/**
 * 创建雷达预警 mock 状态。
 */
export function createRadarWarningMockState(): OperatorHudMockMatchState {
  const base = createNormalMatchMockState();
  return {
    ...base,
    radarWarning: {
      active: true,
      enemyPositions: [
        { x: 500, y: 400, robotId: "enemy-hero-1" },
        { x: 520, y: 420, robotId: "enemy-infantry-1" },
        { x: 540, y: 380, robotId: "enemy-sentinel-1" },
      ],
      warningLevel: "high",
    },
    diagnostics: {
      eventCount: 8,
      lastEventMessage: "⚠️ 雷达预警: 3 个敌方单位接近 (high)",
      lastEventLevel: "warning",
    },
  };
}

/**
 * 创建低血量/离线 mock 状态。
 */
export function createLowHpOrOfflineMockState(): OperatorHudMockMatchState {
  const base = createNormalMatchMockState();
  return {
    ...base,
    ownRobots: base.ownRobots.map((r) => {
      if (r.id === "infantry-2") return { ...r, hp: 10, online: false };
      if (r.id === "hero-1") return { ...r, hp: 30 };
      return r;
    }),
    diagnostics: {
      eventCount: 12,
      lastEventMessage: "⚠️ 英雄血量极低 (30/600) + 步兵2 离线",
      lastEventLevel: "error",
    },
  };
}

/**
 * 创建实验室 dry-run mock 状态。
 */
export function createLabDryRunMockState(): OperatorHudMockMatchState {
  return {
    version: "v5.4.3",
    gameTimeRemaining: 0,
    matchPhase: "NOT_STARTED",
    blueTeam: { team: "blue", score: 0, baseHp: 5000, outpostHp: 1500, economy: 0 },
    redTeam: { team: "red", score: 0, baseHp: 5000, outpostHp: 1500, economy: 0 },
    ownRobots: [
      {
        id: "hero-1",
        name: "英雄 (Mock)",
        hp: 600,
        maxHp: 600,
        heat: 0,
        heatLimit: 240,
        level: 1,
        alive: true,
        online: true,
        position: { x: 100, y: 200 },
        team: "blue",
      },
      {
        id: "engineer-1",
        name: "工程 (Mock)",
        hp: 300,
        maxHp: 300,
        heat: 0,
        heatLimit: 0,
        level: 1,
        alive: true,
        online: true,
        position: { x: 150, y: 200 },
        team: "blue",
      },
      {
        id: "infantry-1",
        name: "步兵1 (Mock)",
        hp: 200,
        maxHp: 200,
        heat: 0,
        heatLimit: 180,
        level: 1,
        alive: true,
        online: true,
        position: { x: 200, y: 200 },
        team: "blue",
      },
      {
        id: "infantry-2",
        name: "步兵2 (Mock)",
        hp: 200,
        maxHp: 200,
        heat: 0,
        heatLimit: 180,
        level: 1,
        alive: true,
        online: true,
        position: { x: 250, y: 200 },
        team: "blue",
      },
      {
        id: "sentinel-1",
        name: "哨兵 (Mock)",
        hp: 400,
        maxHp: 400,
        heat: 0,
        heatLimit: 200,
        level: 1,
        alive: true,
        online: true,
        position: { x: 80, y: 300 },
        team: "blue",
      },
      {
        id: "aerial-1",
        name: "无人机 (Mock)",
        hp: 100,
        maxHp: 100,
        heat: 0,
        heatLimit: 0,
        level: 1,
        alive: true,
        online: true,
        position: { x: 150, y: 350 },
        team: "blue",
      },
    ],
    enemyRobots: [],
    radarWarning: { active: false, enemyPositions: [], warningLevel: "low" },
    buffZones: [
      { id: "buff-1", name: "增益区 A (Mock)", active: false, owner: "neutral", type: "heal" },
      { id: "buff-2", name: "增益区 B (Mock)", active: false, owner: "neutral", type: "attack" },
    ],
    miniMap: { width: 300, height: 300, robotPositions: [], buffZones: [] },
    videoOverlay: { connected: false, resolution: "N/A", fps: 0, source: "none (lab dry-run)" },
    diagnostics: {
      eventCount: 3,
      lastEventMessage: "Lab Dry-Run: mock data only, no real network",
      lastEventLevel: "info",
    },
    safety: SAFETY,
  };
}

/**
 * 创建诊断回放 mock 状态。
 */
export function createDiagnosticsReplayMockState(): OperatorHudMockMatchState {
  const base = createNormalMatchMockState();
  return {
    ...base,
    matchPhase: "ENDED",
    gameTimeRemaining: 0,
    diagnostics: {
      eventCount: 20,
      lastEventMessage: "比赛结束 — 回放模式",
      lastEventLevel: "success",
    },
  };
}

/**
 * 按场景 ID 创建 mock 状态。
 */
export function createMockStateForScene(scene: OperatorHudScene): OperatorHudMockMatchState {
  switch (scene) {
    case "PRE_MATCH_CHECK":
      return createPreMatchCheckMockState();
    case "NORMAL_MATCH":
      return createNormalMatchMockState();
    case "RADAR_WARNING":
      return createRadarWarningMockState();
    case "LOW_HP_OR_OFFLINE":
      return createLowHpOrOfflineMockState();
    case "LAB_DRY_RUN":
      return createLabDryRunMockState();
    case "DIAGNOSTICS_REPLAY":
      return createDiagnosticsReplayMockState();
    default:
      return createLabDryRunMockState();
  }
}
