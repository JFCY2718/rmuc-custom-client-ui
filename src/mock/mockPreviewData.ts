export type PreviewRobot = {
  id: string;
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
};

export type PreviewEvent = {
  level: "info" | "warning" | "critical";
  text: string;
};

export type PreviewFrame = {
  match: {
    phase: "准备中" | "比赛中" | "结算中";
    remainingSeconds: number;
    economy: number;
  };
  connection: {
    mqtt: "online" | "unstable" | "offline";
    video: "online" | "unstable" | "offline";
    latencyMs: number;
  };
  robots: PreviewRobot[];
  events: PreviewEvent[];
};

const baseRobots = [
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
    online: true,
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
    online: true,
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
    online: true,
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
    online: true,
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
    online: true,
  },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function makeEventList(elapsed: number): PreviewEvent[] {
  const events: PreviewEvent[] = [
    {
      level: "info",
      text: "比赛数据模拟运行中",
    },
  ];

  if (elapsed % 12 > 7) {
    events.push({
      level: "warning",
      text: "步兵 2 热量接近上限",
    });
  }

  if (elapsed % 20 > 15) {
    events.push({
      level: "critical",
      text: "哨兵通信短暂波动",
    });
  }

  if (elapsed % 30 > 24) {
    events.push({
      level: "info",
      text: "空中支援指令入口待接入",
    });
  }

  return events;
}

export function generatePreviewFrame(now = Date.now()): PreviewFrame {
  const elapsed = Math.floor((now / 1000) % 420);
  const remainingSeconds = Math.max(0, 420 - elapsed);

  const robots = baseRobots.map((robot, index) => {
    const t = now / 1000;
    const moveX = Math.sin(t * 0.7 + index * 1.4) * 4.5;
    const moveY = Math.cos(t * 0.55 + index * 1.1) * 4.5;
    const heatWave = Math.sin(t * 1.3 + index) * 22;
    const hpWave = Math.sin(t * 0.35 + index) * 18;

    const sentryOffline = robot.id === "sentry" && elapsed % 20 > 15;

    return {
      ...robot,
      x: clamp(robot.x + moveX, 6, 94),
      y: clamp(robot.y + moveY, 8, 92),
      yaw: (robot.yaw + elapsed * 7 + index * 13) % 360,
      hp: clamp(Math.round(robot.hp + hpWave), 0, robot.maxHp),
      heat: clamp(Math.round(robot.heat + heatWave), 0, robot.heatLimit),
      energy: clamp(
        Math.round(robot.energy + Math.sin(t + index) * 18),
        0,
        300
      ),
      ammo: clamp(
        Math.round(robot.ammo + Math.cos(t * 0.5 + index) * 8),
        0,
        200
      ),
      online: sentryOffline ? false : robot.online,
    };
  });

  const unstableWindow = elapsed % 20 > 15;

  return {
    match: {
      phase: "比赛中",
      remainingSeconds,
      economy: 120 + Math.floor(elapsed / 3),
    },
    connection: {
      mqtt: unstableWindow ? "unstable" : "online",
      video: elapsed % 26 > 21 ? "unstable" : "online",
      latencyMs: unstableWindow
        ? 120 + Math.floor(Math.random() * 80)
        : 35 + Math.floor(Math.random() * 20),
    },
    robots,
    events: makeEventList(elapsed),
  };
}
