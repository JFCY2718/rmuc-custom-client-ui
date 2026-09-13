import type {
  GameState,
  RobotId,
  RobotState,
  GameEvent,
  GlobalUnitState,
} from "../state/game/gameState";

const robotBaseData: Array<{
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
}> = [
  {
    id: "hero",
    name: "英雄",
    hp: 520,
    maxHp: 600,
    heat: 42,
    heatLimit: 120,
    energy: 260,
    ammo: 40,
    x: 18,
    y: 25,
    yaw: 20,
  },
  {
    id: "engineer",
    name: "工程",
    hp: 480,
    maxHp: 500,
    heat: 0,
    heatLimit: 120,
    energy: 210,
    ammo: 0,
    x: 28,
    y: 42,
    yaw: 80,
  },
  {
    id: "infantry1",
    name: "步兵 1",
    hp: 360,
    maxHp: 450,
    heat: 76,
    heatLimit: 120,
    energy: 180,
    ammo: 128,
    x: 46,
    y: 55,
    yaw: 160,
  },
  {
    id: "infantry2",
    name: "步兵 2",
    hp: 310,
    maxHp: 450,
    heat: 92,
    heatLimit: 120,
    energy: 155,
    ammo: 90,
    x: 58,
    y: 46,
    yaw: 230,
  },
  {
    id: "infantry3",
    name: "步兵 3",
    hp: 400,
    maxHp: 450,
    heat: 50,
    heatLimit: 120,
    energy: 200,
    ammo: 100,
    x: 35,
    y: 60,
    yaw: 120,
  },
  {
    id: "sentry",
    name: "哨兵",
    hp: 610,
    maxHp: 650,
    heat: 34,
    heatLimit: 120,
    energy: 300,
    ammo: 180,
    x: 74,
    y: 35,
    yaw: 310,
  },
  {
    id: "aerial",
    name: "空中",
    hp: 300,
    maxHp: 400,
    heat: 20,
    heatLimit: 80,
    energy: 250,
    ammo: 60,
    x: 50,
    y: 20,
    yaw: 270,
  },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function makeRobot(base: (typeof robotBaseData)[0], t: number, elapsed: number): RobotState {
  const index = robotBaseData.indexOf(base);
  const moveX = Math.sin(t * 0.7 + index * 1.4) * 4.5;
  const moveY = Math.cos(t * 0.55 + index * 1.1) * 4.5;
  const heatWave = Math.sin(t * 1.3 + index) * 22;
  const hpWave = Math.sin(t * 0.35 + index) * 18;

  const sentryOffline = base.id === "sentry" && elapsed % 20 > 15;

  return {
    id: base.id,
    name: base.name,
    hp: clamp(Math.round(base.hp + hpWave), 0, base.maxHp),
    maxHp: base.maxHp,
    heat: clamp(Math.round(base.heat + heatWave), 0, base.heatLimit),
    heatLimit: base.heatLimit,
    energy: clamp(Math.round(base.energy + Math.sin(t + index) * 18), 0, 300),
    ammo: clamp(Math.round(base.ammo + Math.cos(t * 0.5 + index) * 8), 0, 200),
    x: clamp(base.x + moveX, 6, 94),
    y: clamp(base.y + moveY, 8, 92),
    yaw: (base.yaw + elapsed * 7 + index * 13) % 360,
    online: sentryOffline ? false : true,
    level: base.id === "hero" || base.id.startsWith("infantry") ? 2 : 1,
    chassisPower: 40 + Math.floor(Math.sin(t + index) * 15),
    chassisEnergy: 200 + Math.floor(Math.sin(t * 0.8 + index) * 50),
    projectileAllowance: 100 + Math.floor(Math.cos(t * 0.3 + index) * 25),
    alive: true,
    connected: sentryOffline ? false : true,
    buffs: index % 2 === 0 ? ["补给区"] : [],
  };
}

function makeGlobal(_t: number, elapsed: number, economy: number): GlobalUnitState {
  const aerialCycle = elapsed % 30;
  let aerialStatus: GlobalUnitState["aerial"]["status"];
  if (aerialCycle < 10) aerialStatus = "ready";
  else if (aerialCycle < 20) aerialStatus = "flying";
  else aerialStatus = "cooldown";

  const baseHp = Math.max(0, 1500 - Math.floor(elapsed * 1.2));
  const outpostHp = Math.max(0, 750 - Math.floor(elapsed * 0.5));

  return {
    teamSide: "red",
    base: {
      hp: baseHp,
      maxHp: 1500,
      shieldHp: Math.max(0, 200 - Math.floor(elapsed * 0.3)),
      status: baseHp > 500 ? "normal" : baseHp > 0 ? "warning" : "destroyed",
    },
    outpost: {
      hp: outpostHp,
      maxHp: 750,
      status: outpostHp > 300 ? "normal" : outpostHp > 0 ? "warning" : "destroyed",
    },
    aerial: {
      available: true,
      remainingFlightSeconds: aerialStatus === "flying" ? Math.max(0, 10 - (aerialCycle - 10)) : 0,
      supportCount: Math.floor(elapsed / 30),
      maxSupportCount: 3,
      status: aerialStatus,
    },
    economy,
    updatedAt: Date.now(),
  };
}

function makeEvents(elapsed: number, now: number): GameEvent[] {
  const events: GameEvent[] = [
    { id: "evt-1", timestamp: now - 3000, level: "info", text: "比赛数据模拟运行中" },
  ];

  if (elapsed % 12 > 7) {
    events.push({
      id: "evt-2",
      timestamp: now - 1500,
      level: "warning",
      text: "步兵 2 热量接近上限",
    });
  }

  if (elapsed % 20 > 15) {
    events.push({ id: "evt-3", timestamp: now - 500, level: "critical", text: "哨兵通信短暂波动" });
  }

  if (elapsed % 30 > 24) {
    events.push({
      id: "evt-4",
      timestamp: now - 200,
      level: "info",
      text: "空中支援指令入口待接入",
    });
  }

  return events;
}

export function generateMockGameState(now = Date.now()): GameState {
  const elapsed = Math.floor((now / 1000) % 420);
  const remainingSeconds = Math.max(0, 420 - elapsed);
  const t = now / 1000;
  const unstableWindow = elapsed % 20 > 15;

  const robots = Object.fromEntries(
    robotBaseData.map((base) => [base.id, makeRobot(base, t, elapsed)])
  ) as GameState["robots"];

  const economy = 120 + Math.floor(elapsed / 3);

  return {
    match: {
      phase: "running",
      remainingSeconds,
      redBaseHp: Math.max(0, 1500 - Math.floor(elapsed * 1.2)),
      blueBaseHp: Math.max(0, 1500 - Math.floor(elapsed * 0.9)),
      redOutpostHp: Math.max(0, 750 - Math.floor(elapsed * 0.5)),
      blueOutpostHp: Math.max(0, 750 - Math.floor(elapsed * 0.7)),
      economy,
    },
    link: {
      mqtt: unstableWindow ? "connecting" : "online",
      video: elapsed % 26 > 21 ? "connecting" : "online",
      latencyMs: unstableWindow
        ? 120 + Math.floor(Math.random() * 80)
        : 35 + Math.floor(Math.random() * 20),
    },
    robots,
    events: makeEvents(elapsed, now),
    global: makeGlobal(t, elapsed, economy),
    updatedAt: now,
  };
}
