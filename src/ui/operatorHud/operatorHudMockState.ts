/**
 * Operator HUD Mock Match State — v5.4.3
 *
 * 操作手 HUD 模拟比赛状态模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 * 不保存真实授权状态。
 *
 * 当前默认必须返回 canUseInCompetition=false。
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 */

export type MatchPhase =
  "NOT_STARTED" | "PREPARATION" | "NORMAL" | "OVERTIME" | "SUDDEN_DEATH" | "ENDED";

export interface RobotDisplayState {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  heat: number;
  heatLimit: number;
  level: number;
  alive: boolean;
  online: boolean;
  position: { x: number; y: number };
  team: "blue" | "red";
}

export interface TeamDisplayState {
  team: "blue" | "red";
  score: number;
  baseHp: number;
  outpostHp: number;
  economy: number;
}

export interface RadarWarningState {
  active: boolean;
  enemyPositions: { x: number; y: number; robotId: string }[];
  warningLevel: "low" | "medium" | "high";
}

export interface BuffZoneState {
  id: string;
  name: string;
  active: boolean;
  owner: "blue" | "red" | "neutral";
  type: string;
}

export interface MiniMapDisplayState {
  width: number;
  height: number;
  robotPositions: { x: number; y: number; team: "blue" | "red"; robotId: string }[];
  buffZones: { x: number; y: number; active: boolean }[];
}

export interface VideoOverlayDisplayState {
  connected: boolean;
  resolution: string;
  fps: number;
  source: string;
}

export interface OperatorHudMockMatchState {
  version: "v5.4.3";
  gameTimeRemaining: number;
  matchPhase: MatchPhase;
  blueTeam: TeamDisplayState;
  redTeam: TeamDisplayState;
  ownRobots: RobotDisplayState[];
  enemyRobots: RobotDisplayState[];
  radarWarning: RadarWarningState;
  buffZones: BuffZoneState[];
  miniMap: MiniMapDisplayState;
  videoOverlay: VideoOverlayDisplayState;
  diagnostics: {
    eventCount: number;
    lastEventMessage: string;
    lastEventLevel: string;
  };
  safety: {
    canUseInCompetition: false;
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    labVerified: false;
    officialLocked: true;
    noRealNetwork: true;
  };
}

const SAFETY = {
  canUseInCompetition: false as const,
  canConnectOfficial: false as const,
  canOpenNetworkSockets: false as const,
  labVerified: false as const,
  officialLocked: true as const,
  noRealNetwork: true as const,
};

/**
 * 创建默认 mock 比赛状态。
 *
 * 不执行网络操作。
 * 所有安全标志为 false/locked。
 */
export function createDefaultMockMatchState(): OperatorHudMockMatchState {
  return {
    version: "v5.4.3",
    gameTimeRemaining: 420,
    matchPhase: "NOT_STARTED",
    blueTeam: {
      team: "blue",
      score: 0,
      baseHp: 5000,
      outpostHp: 1500,
      economy: 0,
    },
    redTeam: {
      team: "red",
      score: 0,
      baseHp: 5000,
      outpostHp: 1500,
      economy: 0,
    },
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
    enemyRobots: [
      {
        id: "enemy-hero-1",
        name: "敌方英雄",
        hp: 600,
        maxHp: 600,
        heat: 0,
        heatLimit: 240,
        level: 1,
        alive: true,
        online: true,
        position: { x: 500, y: 400 },
        team: "red",
      },
      {
        id: "enemy-infantry-1",
        name: "敌方步兵1",
        hp: 200,
        maxHp: 200,
        heat: 0,
        heatLimit: 180,
        level: 1,
        alive: true,
        online: true,
        position: { x: 450, y: 400 },
        team: "red",
      },
    ],
    radarWarning: {
      active: false,
      enemyPositions: [],
      warningLevel: "low",
    },
    buffZones: [
      { id: "buff-1", name: "增益区 A", active: false, owner: "neutral", type: "heal" },
      { id: "buff-2", name: "增益区 B", active: false, owner: "neutral", type: "attack" },
    ],
    miniMap: {
      width: 300,
      height: 300,
      robotPositions: [],
      buffZones: [],
    },
    videoOverlay: {
      connected: false,
      resolution: "1920x1080",
      fps: 0,
      source: "none (mock)",
    },
    diagnostics: {
      eventCount: 0,
      lastEventMessage: "No events",
      lastEventLevel: "info",
    },
    safety: SAFETY,
  };
}
