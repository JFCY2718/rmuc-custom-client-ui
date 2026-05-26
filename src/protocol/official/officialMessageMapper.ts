/**
 * 官方消息 -> GameState 映射
 *
 * ⚠️ 当前 mapper 包含 dev-only 的 normalized payload 映射，不能用于真实比赛。
 * 真实比赛需要根据 2026 通信协议 V1.3.1 的 ProtoBuf 定义实现字段映射。
 *
 * TODO 列表（按优先级）：
 *
 * 1. GameStatus -> match
 *    - phase（比赛阶段）
 *    - remainingSeconds（剩余时间）
 *
 * 2. GlobalUnitStatus -> GameState.global
 *    - redBaseHp / blueBaseHp -> global.base.hp（己方）/ 对手基地
 *    - redOutpostHp / blueOutpostHp -> global.outpost.hp（己方）/ 对手前哨站
 *    - economy -> global.economy（必要时同步 match.economy）
 *    - aerial 相关字段 -> global.aerial
 *    - teamSide -> global.teamSide
 *    - 其他队伍全局状态待核对
 *
 *    注意：economy 同时存在于 match 和 global 是过渡状态。
 *    match.economy 保留兼容现有 UI；global.economy 作为官方映射目标。
 *    后续官方接入时统一到 global.economy。
 *
 * 3. RobotDynamicStatus -> robot hp / heat / level / buffs
 *    - hp -> robots[id].hp
 *    - heat -> robots[id].heat
 *    - level -> robots[id].level
 *    - buffs -> robots[id].buffs
 *
 * 4. RobotPosition -> robot coordinates
 *    - x / y / yaw -> robots[id].x / y / yaw
 *
 * 5. Event / PenaltyInfo -> event stream
 *    - 事件追加到 events 数组
 *    - 判罚信息映射为 warning / critical 级别事件
 */

import type { GameState, RobotId, MatchPhase } from "../../state/game/gameState";
import { defaultGameState } from "../../state/game/defaultGameState";
import type { ProtoMessageName } from "../protobuf/protoCodec";

// DEV ONLY：normalized payload 字段定义，用于本地调试，不代表官方字段。
type DevGameStatusPayload = {
  phase?: string;
  remainingSeconds?: number;
  economy?: number;
};

type DevGlobalUnitStatusPayload = {
  teamSide?: string;
  economy?: number;
  baseHp?: number;
  baseMaxHp?: number;
  outpostHp?: number;
  outpostMaxHp?: number;
  aerialStatus?: string;
  remainingFlightSeconds?: number;
  supportCount?: number;
  maxSupportCount?: number;
};

type DevRobotPositionPayload = {
  robotId?: string;
  x?: number;
  y?: number;
  yaw?: number;
};

type DevRobotDynamicStatusPayload = {
  robotId?: string;
  hp?: number;
  maxHp?: number;
  heat?: number;
  heatLimit?: number;
  energy?: number;
  ammo?: number;
  online?: boolean;
};

type DevEventPayload = {
  level?: string;
  text?: string;
};

const VALID_ROBOT_IDS = new Set<string>([
  "hero", "engineer", "infantry1", "infantry2", "infantry3", "sentry", "aerial",
]);

const VALID_MATCH_PHASES = new Set<string>([
  "preparing", "self_check", "countdown", "running", "finished",
]);

function isValidRobotId(id: string | undefined): id is RobotId {
  return id !== undefined && VALID_ROBOT_IDS.has(id);
}

function isValidMatchPhase(phase: string | undefined): phase is MatchPhase {
  return phase !== undefined && VALID_MATCH_PHASES.has(phase);
}

// DEV ONLY：GameStatus normalized payload -> match 映射
function applyGameStatus(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevGameStatusPayload;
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

// DEV ONLY：GlobalUnitStatus normalized payload -> global 映射
function applyGlobalUnitStatus(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevGlobalUnitStatusPayload;
  if (typeof d !== "object" || d === null) return current;

  const teamSide = d.teamSide === "red" || d.teamSide === "blue" ? d.teamSide : current.global.teamSide;
  const economy = typeof d.economy === "number" ? d.economy : current.global.economy;

  const baseHp = typeof d.baseHp === "number" ? d.baseHp : current.global.base.hp;
  const baseMaxHp = typeof d.baseMaxHp === "number" ? d.baseMaxHp : current.global.base.maxHp;
  const outpostHp = typeof d.outpostHp === "number" ? d.outpostHp : current.global.outpost.hp;
  const outpostMaxHp = typeof d.outpostMaxHp === "number" ? d.outpostMaxHp : current.global.outpost.maxHp;

  const aerialStatus = d.aerialStatus === "ready" || d.aerialStatus === "flying" || d.aerialStatus === "cooldown" || d.aerialStatus === "unavailable"
    ? d.aerialStatus
    : current.global.aerial.status;

  return {
    ...current,
    match: {
      ...current.match,
      economy, // 同步到 match.economy 保持兼容
    },
    global: {
      teamSide,
      base: {
        ...current.global.base,
        hp: baseHp,
        maxHp: baseMaxHp,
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
        ...(typeof d.remainingFlightSeconds === "number" ? { remainingFlightSeconds: d.remainingFlightSeconds } : {}),
        ...(typeof d.supportCount === "number" ? { supportCount: d.supportCount } : {}),
        ...(typeof d.maxSupportCount === "number" ? { maxSupportCount: d.maxSupportCount } : {}),
      },
      economy,
      updatedAt: Date.now(),
    },
    updatedAt: Date.now(),
  };
}

// DEV ONLY：RobotPosition normalized payload -> robot position 映射
function applyRobotPosition(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevRobotPositionPayload;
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

// DEV ONLY：RobotDynamicStatus normalized payload -> robot state 映射
function applyRobotDynamicStatus(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevRobotDynamicStatusPayload;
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

// DEV ONLY：Event / PenaltyInfo normalized payload -> events 映射
function applyEvent(current: GameState, decoded: unknown): GameState {
  const d = decoded as DevEventPayload;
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

export function applyOfficialMessageToGameState(params: {
  current: GameState;
  messageName: ProtoMessageName;
  decoded: unknown;
}): GameState {
  const { current, messageName, decoded } = params;
  const state = current ?? structuredClone(defaultGameState);

  // DEV ONLY：基于 messageName 分发到对应的 normalized payload 映射。
  // 这些映射假设 decoded 是 DevJsonProtoCodec 解码的 JSON 对象，
  // 不代表官方 ProtoBuf 的真实字段结构。
  switch (messageName) {
    case "GameStatus":
      return applyGameStatus(state, decoded);
    case "GlobalUnitStatus":
      return applyGlobalUnitStatus(state, decoded);
    case "RobotPosition":
      return applyRobotPosition(state, decoded);
    case "RobotDynamicStatus":
      return applyRobotDynamicStatus(state, decoded);
    case "Event":
    case "PenaltyInfo":
      return applyEvent(state, decoded);
    default:
      return state;
  }
}
