/**
 * v1.1 GameState 统一状态模型
 *
 * 为后续接入 Mock / Replay / MQTT+ProtoBuf / UDP 图传建立统一数据结构。
 * 当前 UI 原型仍可继续运行，此文件提供未来官方接入的状态骨架。
 */

export type RobotId =
  "hero" | "engineer" | "infantry1" | "infantry2" | "infantry3" | "sentry" | "aerial";

export type TeamSide = "red" | "blue" | "unknown";

export type BaseState = {
  hp: number;
  maxHp: number;
  shieldHp?: number;
  status: "normal" | "warning" | "destroyed" | "unknown";
};

export type OutpostState = {
  hp: number;
  maxHp: number;
  status: "normal" | "warning" | "destroyed" | "unknown";
};

export type AerialState = {
  available: boolean;
  remainingFlightSeconds: number;
  supportCount: number;
  maxSupportCount: number;
  status: "ready" | "flying" | "cooldown" | "unavailable" | "unknown";
};

export type GlobalUnitState = {
  teamSide: TeamSide;
  base: BaseState;
  outpost: OutpostState;
  aerial: AerialState;
  economy: number;
  updatedAt: number;
};

export type MatchPhase = "preparing" | "self_check" | "countdown" | "running" | "finished";

export type MatchState = {
  phase: MatchPhase;
  remainingSeconds: number;
  redBaseHp: number;
  blueBaseHp: number;
  redOutpostHp: number;
  blueOutpostHp: number;
  economy: number;
};

export type LinkState = {
  mqtt: "offline" | "connecting" | "online";
  video: "offline" | "connecting" | "online";
  latencyMs?: number;
};

export type RobotState = {
  id: RobotId;
  name: string;
  hp: number;
  maxHp: number;
  heat: number;
  heatLimit: number;
  energy: number;
  ammo: number;
  x: number;
  y: number;
  yaw: number;
  online: boolean;
  level: number;
  chassisPower: number;
  chassisEnergy: number;
  projectileAllowance: number;
  alive: boolean;
  connected: boolean;
  buffs: string[];
};

export type GameEvent = {
  id: string;
  timestamp: number;
  level: "info" | "warning" | "critical";
  text: string;
  /** Remaining match seconds when it happened. Absent outside a running match. */
  clock?: number;
};

export type GameState = {
  match: MatchState;
  link: LinkState;
  robots: Record<RobotId, RobotState>;
  events: GameEvent[];
  global: GlobalUnitState;
  updatedAt: number;
};
