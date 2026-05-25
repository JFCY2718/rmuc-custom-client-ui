export type RobotId =
  | "hero"
  | "engineer"
  | "infantry1"
  | "infantry2"
  | "infantry3"
  | "sentry"
  | "aerial";

export type MatchPhase =
  | "preparing"
  | "self_check"
  | "countdown"
  | "running"
  | "finished";

export type RobotState = {
  id: RobotId;
  name: string;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  yaw: number;
  level: number;
  heat: number;
  heatLimit: number;
  chassisPower: number;
  chassisEnergy: number;
  projectileAllowance: number;
  alive: boolean;
  connected: boolean;
  buffs: string[];
};

export type MatchState = {
  phase: MatchPhase;
  remainingSeconds: number;
  redBaseHp: number;
  blueBaseHp: number;
  redOutpostHp: number;
  blueOutpostHp: number;
  economy: number;
};

export type GameEvent = {
  id: string;
  time: number;
  level: "info" | "warning" | "critical";
  message: string;
};

export type ConnectionState = {
  source: "mock" | "replay" | "backend";
  mqtt: "offline" | "connecting" | "online";
  video: "offline" | "online";
  latencyMs?: number;
};

export type GameState = {
  match: MatchState;
  robots: Record<RobotId, RobotState>;
  events: GameEvent[];
  connection: ConnectionState;
};
