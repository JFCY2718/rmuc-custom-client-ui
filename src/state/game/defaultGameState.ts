import type { GameState, RobotId } from "./gameState";

function defaultRobot(id: RobotId) {
  return {
    id,
    name: id,
    hp: 0,
    maxHp: 500,
    heat: 0,
    heatLimit: 120,
    energy: 0,
    ammo: 0,
    x: 0,
    y: 0,
    yaw: 0,
    online: false,
    level: 1,
    chassisPower: 0,
    chassisEnergy: 0,
    projectileAllowance: 0,
    alive: false,
    connected: false,
    buffs: [],
  };
}

export const defaultGameState: GameState = {
  match: {
    phase: "preparing",
    remainingSeconds: 0,
    redBaseHp: 0,
    blueBaseHp: 0,
    redOutpostHp: 0,
    blueOutpostHp: 0,
    economy: 0,
  },
  link: {
    mqtt: "offline",
    video: "offline",
    latencyMs: undefined,
  },
  robots: {
    hero: defaultRobot("hero"),
    engineer: defaultRobot("engineer"),
    infantry1: defaultRobot("infantry1"),
    infantry2: defaultRobot("infantry2"),
    infantry3: defaultRobot("infantry3"),
    sentry: defaultRobot("sentry"),
    aerial: defaultRobot("aerial"),
  },
  events: [],
  updatedAt: 0,
};
