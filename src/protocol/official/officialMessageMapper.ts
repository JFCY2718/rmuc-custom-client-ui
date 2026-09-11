/**
 * 官方消息 -> GameState 映射
 *
 * ⚠️ 当前 mapper 包含 dev-only 的映射逻辑，不能用于真实比赛。
 * 真实比赛需要根据 2026 通信协议 V1.3.1 的 ProtoBuf 定义实现字段映射。
 *
 * v2.7 扩展：支持 13 个 dev-only 消息映射。
 * 使用 devMessageNormalizer 做 protobuf -> normalized 转换。
 *
 * TODO：mapperStatus 仍为 NOT_IMPLEMENTED，不代表官方实现。
 */

import type { GameState, RobotId, MatchPhase } from "../../state/game/gameState";
import { defaultGameState } from "../../state/game/defaultGameState";
import type { ProtoMessageName } from "../protobuf/protoCodec";
import type {
  DevGameStatusMsg,
  DevGlobalUnitStatusMsg,
  DevRobotDynamicStatusMsg,
  DevRobotPositionMsg,
  DevEventMsg,
  DevRobotStaticStatusMsg,
  DevGlobalLogisticsStatusMsg,
} from "./devNormalizedMessages";

const VALID_MATCH_PHASES = new Set<string>([
  "preparing",
  "self_check",
  "countdown",
  "running",
  "finished",
]);

const VALID_ROBOT_IDS = new Set<string>([
  "hero",
  "engineer",
  "infantry1",
  "infantry2",
  "infantry3",
  "sentry",
  "aerial",
]);

function isValidMatchPhase(phase: string | undefined): phase is MatchPhase {
  return phase !== undefined && VALID_MATCH_PHASES.has(phase);
}

function isValidRobotId(id: string | undefined): id is RobotId {
  return id !== undefined && VALID_ROBOT_IDS.has(id);
}

// --- DEV ONLY 映射函数 ---

function applyGameStatus(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevGameStatusMsg;
  if (typeof d !== "object" || d === null) return current;
  return {
    ...current,
    match: {
      ...current.match,
      ...(isValidMatchPhase(d.phase) ? { phase: d.phase } : {}),
      ...(typeof d.remainingSeconds === "number" ? { remainingSeconds: d.remainingSeconds } : {}),
      ...(typeof d.economy === "number" ? { economy: d.economy } : {}),
    },
    updatedAt: Date.now(),
  };
}

function applyGlobalUnitStatus(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevGlobalUnitStatusMsg;
  if (typeof d !== "object" || d === null) return current;

  const teamSide =
    d.teamSide === "red" || d.teamSide === "blue" ? d.teamSide : current.global.teamSide;
  const economy = typeof d.economy === "number" ? d.economy : current.global.economy;
  const baseHp = typeof d.baseHp === "number" ? d.baseHp : current.global.base.hp;
  const baseMaxHp = typeof d.baseMaxHp === "number" ? d.baseMaxHp : current.global.base.maxHp;
  const outpostHp = typeof d.outpostHp === "number" ? d.outpostHp : current.global.outpost.hp;
  const outpostMaxHp =
    typeof d.outpostMaxHp === "number" ? d.outpostMaxHp : current.global.outpost.maxHp;
  const baseShieldHp =
    typeof d.baseShieldHp === "number" ? d.baseShieldHp : current.global.base.shieldHp;

  const aerialStatus =
    d.aerialStatus === "ready" ||
    d.aerialStatus === "flying" ||
    d.aerialStatus === "cooldown" ||
    d.aerialStatus === "unavailable"
      ? d.aerialStatus
      : current.global.aerial.status;

  return {
    ...current,
    match: { ...current.match, economy },
    global: {
      teamSide,
      base: {
        ...current.global.base,
        hp: baseHp,
        maxHp: baseMaxHp,
        ...(baseShieldHp !== undefined ? { shieldHp: baseShieldHp } : {}),
        status: baseHp > baseMaxHp * 0.33 ? "normal" : baseHp > 0 ? "warning" : "destroyed",
      },
      outpost: {
        ...current.global.outpost,
        hp: outpostHp,
        maxHp: outpostMaxHp,
        status: outpostHp > outpostMaxHp * 0.4 ? "normal" : outpostHp > 0 ? "warning" : "destroyed",
      },
      aerial: {
        ...current.global.aerial,
        status: aerialStatus,
        available: aerialStatus !== "unavailable",
        ...(typeof d.remainingFlightSeconds === "number"
          ? { remainingFlightSeconds: d.remainingFlightSeconds }
          : {}),
        ...(typeof d.supportCount === "number" ? { supportCount: d.supportCount } : {}),
        ...(typeof d.maxSupportCount === "number" ? { maxSupportCount: d.maxSupportCount } : {}),
      },
      economy,
      updatedAt: Date.now(),
    },
    updatedAt: Date.now(),
  };
}

function applyGlobalLogisticsStatus(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevGlobalLogisticsStatusMsg;
  if (typeof d !== "object" || d === null) return current;

  const economy = typeof d.economy === "number" ? d.economy : current.global.economy;

  return {
    ...current,
    match: { ...current.match, economy },
    global: {
      ...current.global,
      economy,
      updatedAt: Date.now(),
    },
    updatedAt: Date.now(),
  };
}

function applyRobotDynamicStatus(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevRobotDynamicStatusMsg;
  if (typeof d !== "object" || d === null || !isValidRobotId(d.robotId)) return current;

  const robot = current.robots[d.robotId];
  if (!robot) return current;

  return {
    ...current,
    robots: {
      ...current.robots,
      [d.robotId]: {
        ...robot,
        ...(typeof d.hp === "number" ? { hp: d.hp } : {}),
        ...(typeof d.maxHp === "number" ? { maxHp: d.maxHp } : {}),
        ...(typeof d.heat === "number" ? { heat: d.heat } : {}),
        ...(typeof d.heatLimit === "number" ? { heatLimit: d.heatLimit } : {}),
        ...(typeof d.energy === "number" ? { energy: d.energy } : {}),
        ...(typeof d.ammo === "number" ? { ammo: d.ammo } : {}),
        ...(typeof d.online === "boolean" ? { online: d.online, connected: d.online } : {}),
      },
    },
    updatedAt: Date.now(),
  };
}

function applyRobotPosition(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevRobotPositionMsg;
  if (typeof d !== "object" || d === null || !isValidRobotId(d.robotId)) return current;

  const robot = current.robots[d.robotId];
  if (!robot) return current;

  return {
    ...current,
    robots: {
      ...current.robots,
      [d.robotId]: {
        ...robot,
        ...(typeof d.x === "number" ? { x: d.x } : {}),
        ...(typeof d.y === "number" ? { y: d.y } : {}),
        ...(typeof d.yaw === "number" ? { yaw: d.yaw } : {}),
      },
    },
    updatedAt: Date.now(),
  };
}

function applyRobotStaticStatus(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevRobotStaticStatusMsg;
  if (typeof d !== "object" || d === null || !isValidRobotId(d.robotId)) return current;

  const robot = current.robots[d.robotId];
  if (!robot) return current;

  return {
    ...current,
    robots: {
      ...current.robots,
      [d.robotId]: {
        ...robot,
        ...(typeof d.maxHealth === "number" ? { maxHp: d.maxHealth } : {}),
        ...(typeof d.maxHeat === "number" ? { heatLimit: d.maxHeat } : {}),
        ...(typeof d.level === "number" ? { level: d.level } : {}),
        ...(typeof d.aliveState === "number"
          ? {
              alive: d.aliveState === 1,
              online: d.aliveState === 1,
            }
          : {}),
        ...(typeof d.connectionState === "number"
          ? {
              connected: d.connectionState === 1,
            }
          : {}),
      },
    },
    updatedAt: Date.now(),
  };
}

function appendEvent(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevEventMsg;
  if (typeof d !== "object" || d === null || typeof d.text !== "string") return current;

  const level: "info" | "warning" | "critical" =
    d.level === "warning" || d.level === "critical" ? d.level : "info";
  const event = {
    id: `dev-evt-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    timestamp: Date.now(),
    level,
    text: d.text,
  };

  const events = [event, ...current.events].slice(0, 20);

  return {
    ...current,
    events,
    updatedAt: Date.now(),
  };
}

/**
 * 官方消息 -> GameState 映射入口
 *
 * ⚠️ DEV ONLY：基于 messageName 分发到对应的映射函数。
 * decoded 参数应为 devMessageNormalizer 输出的 normalized 对象。
 */
export function applyOfficialMessageToGameState(params: {
  current: GameState;
  messageName: ProtoMessageName;
  decoded: unknown;
}): GameState {
  const { current, messageName, decoded } = params;
  const state = current ?? structuredClone(defaultGameState);

  switch (messageName) {
    // 直接映射到 GameState 结构
    case "GameStatus":
      return applyGameStatus(state, decoded);
    case "GlobalUnitStatus":
      return applyGlobalUnitStatus(state, decoded);
    case "GlobalLogisticsStatus":
      return applyGlobalLogisticsStatus(state, decoded);
    case "RobotDynamicStatus":
      return applyRobotDynamicStatus(state, decoded);
    case "RobotPosition":
      return applyRobotPosition(state, decoded);
    case "RobotStaticStatus":
      return applyRobotStaticStatus(state, decoded);

    // 映射到 events
    case "Event":
    case "PenaltyInfo":
    case "MapClickInfo":
    case "RobotModuleStatus":
    case "RobotInjuryStat":
    case "RobotRespawnStatus":
    case "GlobalSpecialMechanism":
      return appendEvent(state, decoded);

    // 未实现映射的消息
    case "MapClickCmd":
    case "RobotPerformanceSelectionCommand":
    case "DartCommand":
    case "SentryCtrlCommand":
    case "AirSupportCommand":
    case "ProjectileExchangeCommand_UNVERIFIED":
    default:
      return state;
  }
}
