import type { GameState, RobotId, RobotState } from "../state/gameState";

const robotIds: RobotId[] = [
  "hero",
  "engineer",
  "infantry1",
  "infantry2",
  "infantry3",
  "sentry",
  "aerial",
];

const robotNames: Record<RobotId, string> = {
  hero: "英雄",
  engineer: "工程",
  infantry1: "步兵 1",
  infantry2: "步兵 2",
  infantry3: "步兵 3",
  sentry: "哨兵",
  aerial: "空中",
};

function makeRobot(id: RobotId, index: number, t: number): RobotState {
  const hpBase = 400 + index * 50;
  const hpWave = Math.floor(Math.sin(t / 1500 + index) * 40);

  return {
    id,
    name: robotNames[id],
    hp: Math.max(0, hpBase + hpWave),
    maxHp: hpBase + 100,
    x: 10 + index * 11 + Math.sin(t / 1200 + index) * 4,
    y: 20 + (index % 3) * 20 + Math.cos(t / 1400 + index) * 4,
    yaw: (t / 20 + index * 35) % 360,
    level: id === "hero" || id.startsWith("infantry") ? 2 : 1,
    heat: Math.floor((Math.sin(t / 800 + index) + 1) * 40),
    heatLimit: 120,
    chassisPower: Math.floor(40 + Math.random() * 30),
    chassisEnergy: Math.floor(200 + Math.random() * 100),
    projectileAllowance: Math.floor(100 + Math.random() * 50),
    alive: true,
    connected: Math.random() > 0.03,
    buffs: index % 2 === 0 ? ["补给区"] : [],
  };
}

export function generateMockGameState(): GameState {
  const now = Date.now();
  const elapsed = Math.floor((now / 1000) % 420);
  const remainingSeconds = Math.max(0, 420 - elapsed);

  const robots = Object.fromEntries(
    robotIds.map((id, index) => [id, makeRobot(id, index, now)])
  ) as GameState["robots"];

  return {
    match: {
      phase: "running",
      remainingSeconds,
      redBaseHp: Math.max(0, 1500 - Math.floor(elapsed * 1.2)),
      blueBaseHp: Math.max(0, 1500 - Math.floor(elapsed * 0.9)),
      redOutpostHp: Math.max(0, 750 - Math.floor(elapsed * 0.5)),
      blueOutpostHp: Math.max(0, 750 - Math.floor(elapsed * 0.7)),
      economy: 120 + Math.floor(elapsed / 3),
    },
    robots,
    events: [
      {
        id: "evt-1",
        time: now - 3000,
        level: "info",
        message: "比赛进行中",
      },
      {
        id: "evt-2",
        time: now - 1500,
        level: "warning",
        message: "步兵热量接近上限",
      },
      {
        id: "evt-3",
        time: now - 500,
        level: "critical",
        message: "检测到短暂通信波动",
      },
    ],
    connection: {
      source: "mock",
      mqtt: "online",
      video: "offline",
      latencyMs: 35 + Math.floor(Math.random() * 20),
    },
  };
}
