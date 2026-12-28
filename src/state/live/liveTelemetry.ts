import { defaultGameState } from "../game/defaultGameState";
import type { GameState, RobotId } from "../game/gameState";
import {
  V2_STAGES,
  officialV2NormalizeMessage,
} from "../../protocol/official/officialV2MessageNormalizer";
import type { ProtoMessageName } from "../../protocol/protobuf/protoCodec";
import type { FieldData } from "./season27Telemetry";

export type SimulatorConfig = {
  /** Previously saved configurations without a season belong to the 2026 V2 client. */
  season?: 2026 | 2027;
  source?: "simulator" | "referee";
  /** 2027 §2.2.19. CN lists eight entries. EN adds #6 on each side. */
  radarSlots?: 8 | 10;
  port: number;
  team: "red" | "blue";
  robot: RobotId;
  mapWidth: number;
  mapHeight: number;
};
export const DEFAULT_SIMULATOR: SimulatorConfig = {
  source: "simulator",
  port: 1883,
  team: "red",
  robot: "hero",
  mapWidth: 28,
  mapHeight: 15,
};
export const TERMINAL_2027: SimulatorConfig = {
  ...DEFAULT_SIMULATOR,
  season: 2027,
  robot: "infantry1",
  port: 3333,
};
const IDS: Record<number, RobotId> = {
  1: "hero",
  2: "engineer",
  3: "infantry1",
  4: "infantry2",
  5: "infantry3",
  6: "aerial",
  7: "sentry",
};
export function refereeClientId(config: SimulatorConfig): string {
  const id = Object.entries(IDS).find(([, role]) => role === config.robot)?.[0];
  return id ? String(Number(id) + (config.team === "blue" ? 100 : 0)) : "";
}
/** Only the built-in loopback profile can be selected by a launch request. */
export function localTrainingConfig(id: unknown): SimulatorConfig | undefined {
  if (typeof id !== "number" || !Number.isInteger(id) || id <= 0 || id >= 200) return;
  const number = id % 100;
  if (![1, 3, 4, 6, 7].includes(number)) return;
  return {
    ...TERMINAL_2027,
    source: "simulator",
    port: 3333,
    team: id >= 100 ? "blue" : "red",
    robot: IDS[number],
  };
}
// PDF GlobalUnitStatus explicitly orders five allied ground robots, then five enemies.
const GLOBAL_ORDER: RobotId[] = ["hero", "engineer", "infantry1", "infantry2", "sentry"];
export const LIVE_TOPICS = [
  "GameStatus",
  "GlobalUnitStatus",
  "GlobalLogisticsStatus",
  "RobotStaticStatus",
  "RobotDynamicStatus",
  "RobotPosition",
  "Event",
  "PenaltyInfo",
  "SentryCtrlResult",
  "SentryStatusSync",
  "AirSupportStatusSync",
] as const;
export type LiveTelemetry = {
  game: GameState;
  seen: Record<string, number>;
  currentRobot: RobotId;
  field?: FieldData;
};
export function emptyTelemetry(config: SimulatorConfig): LiveTelemetry {
  const game = structuredClone(defaultGameState);
  game.global.teamSide = config.team;
  return { game, seen: {}, currentRobot: config.robot };
}
export function validSimulatorConfig(value: SimulatorConfig): boolean {
  return (
    (value.season === undefined || value.season === 2026 || value.season === 2027) &&
    (value.radarSlots === undefined ||
      (value.season === 2027 && (value.radarSlots === 8 || value.radarSlots === 10))) &&
    (value.season !== 2027 || (value.robot !== "engineer" && value.robot !== "infantry3")) &&
    (value.source === undefined || value.source === "simulator" || value.source === "referee") &&
    (value.source !== "referee" || value.port === 3333) &&
    Number.isInteger(value.port) &&
    value.port > 0 &&
    value.port <= 65535 &&
    ["red", "blue"].includes(value.team) &&
    Object.values(IDS).includes(value.robot) &&
    Number.isFinite(value.mapWidth) &&
    value.mapWidth > 0 &&
    value.mapWidth <= 1000 &&
    Number.isFinite(value.mapHeight) &&
    value.mapHeight > 0 &&
    value.mapHeight <= 1000
  );
}
export function applyLiveMessage(
  previous: LiveTelemetry,
  topic: ProtoMessageName,
  decoded: unknown,
  config: SimulatorConfig,
  at: number
): LiveTelemetry {
  if (!decoded || typeof decoded !== "object" || Array.isArray(decoded))
    throw new Error("消息不是对象");
  const d = decoded as Record<string, unknown>;
  for (const value of Object.values(d))
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error("消息包含非有限数值");
  const next = {
    game: structuredClone(previous.game),
    seen: { ...previous.seen },
    currentRobot: previous.currentRobot,
  };
  const game = next.game;
  const number = (key: string) => (typeof d[key] === "number" ? (d[key] as number) : undefined);
  const touch = (key: string) => {
    next.seen[key] = at;
  };
  const resolveId = (raw: number | undefined) =>
    raw === undefined
      ? next.currentRobot
      : config.team === "blue" && raw >= 101 && raw <= 107
        ? IDS[raw - 100]
        : config.team === "red" && raw < 100
          ? IDS[raw]
          : undefined;
  const assignRobot = (
    id: RobotId,
    field: "hp" | "maxHp" | "heat" | "heatLimit" | "ammo" | "energy" | "chassisEnergy" | "level",
    key: string
  ) => {
    const value = number(key);
    if (value === undefined) return;
    game.robots[id][field] = Math.max(0, value);
    touch(`${id}.${field}`);
  };
  switch (topic) {
    case "GameStatus": {
      const stage = number("current_stage");
      if (stage !== undefined && V2_STAGES[stage]) {
        game.match.phase = V2_STAGES[stage];
        touch("phase");
      }
      const seconds = number("stage_countdown_sec");
      if (seconds !== undefined) {
        game.match.remainingSeconds = seconds;
        touch("clock");
      }
      break;
    }
    case "GlobalUnitStatus": {
      for (const [wire, field] of Object.entries(
        config.team === "red"
          ? {
              base_health: "redBaseHp",
              enemy_base_health: "blueBaseHp",
              outpost_health: "redOutpostHp",
              enemy_outpost_health: "blueOutpostHp",
            }
          : {
              base_health: "blueBaseHp",
              enemy_base_health: "redBaseHp",
              outpost_health: "blueOutpostHp",
              enemy_outpost_health: "redOutpostHp",
            }
      )) {
        const value = number(wire);
        if (value !== undefined) {
          game.match[field as "redBaseHp"] = value;
          touch(field);
        }
      }
      if (Array.isArray(d.robot_health))
        GLOBAL_ORDER.forEach((id, index) => {
          const value = d.robot_health as unknown[];
          if (typeof value[index] === "number" && Number.isFinite(value[index])) {
            game.robots[id].hp = Math.max(0, value[index] as number);
            touch(`${id}.hp`);
          }
        });
      break;
    }
    case "GlobalLogisticsStatus": {
      const value = number("remaining_economy");
      if (value !== undefined) {
        game.match.economy = value;
        game.global.economy = value;
        touch("economy");
      }
      break;
    }
    case "RobotStaticStatus": {
      const id = resolveId(number("robot_id"));
      if (!id) break;
      next.currentRobot = id;
      assignRobot(id, "maxHp", "max_health");
      assignRobot(id, "heatLimit", "max_heat");
      assignRobot(id, "level", "level");
      if (number("connection_state") !== undefined) {
        game.robots[id].online = d.connection_state === 1;
        touch(`${id}.online`);
      }
      break;
    }
    case "RobotDynamicStatus": {
      const id = next.currentRobot;
      assignRobot(id, "hp", "current_health");
      assignRobot(id, "heat", "current_heat");
      assignRobot(id, "ammo", "remaining_ammo");
      assignRobot(id, "chassisEnergy", "current_chassis_energy");
      break;
    }
    case "RobotPosition": {
      const id = resolveId(number("robot_id"));
      if (!id) break;
      const x = number("x"),
        y = number("y"),
        yaw = number("yaw");
      if (x !== undefined && y !== undefined) {
        game.robots[id].x = Math.max(0, Math.min(100, (x / config.mapWidth) * 100));
        game.robots[id].y = Math.max(0, Math.min(100, (1 - y / config.mapHeight) * 100));
        touch(`${id}.position`);
      }
      if (yaw !== undefined) {
        game.robots[id].yaw = yaw;
        touch(id + ".yaw");
      }
      break;
    }
    default: {
      const result = officialV2NormalizeMessage(topic, d) as {
        text?: string;
        level?: "info" | "warning" | "critical";
      } | null;
      const periodicUnchanged =
        (topic === "SentryStatusSync" || topic === "AirSupportStatusSync") &&
        game.events.find((event) => event.id.startsWith(topic + "-"))?.text === result?.text;
      if (
        result?.text &&
        !periodicUnchanged &&
        !game.events.some((event) => event.text === result.text && at - event.timestamp < 1000)
      ) {
        game.events.unshift({
          id: `${topic}-${at}-${game.events.length}`,
          timestamp: at,
          text: result.text,
          level: result.level ?? "info",
        });
        game.events = game.events.slice(0, 100);
      }
    }
  }
  game.updatedAt = at;
  game.link.mqtt = "online";
  return next;
}
