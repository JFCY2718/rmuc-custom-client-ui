import { DEFAULT_DISPLAY, type Alerts } from "./preferences";
import type { LiveTelemetry, SimulatorConfig } from "../../state/live/liveTelemetry";
import {
  fieldPacket,
  GROUND,
  numeric,
  otherSide,
  positionOf,
  routePoints,
  STAGES,
  RESULTS,
  type Alliance,
  type MapPoint,
} from "../../state/live/season27Telemetry";
import { PHASE_NAMES, ROBOT_ROLES } from "./operatorModel";
import type { useLocalVideo } from "../../platform/tauri/video/useLocalVideo";
export type VideoController = Omit<ReturnType<typeof useLocalVideo>, "canvas">;
/** A short gap keeps the camera in place. After this the map takes the main area back. */
export const PICTURE_HOLD_MS = 3000;
export function pictureOnStage(video: Pick<VideoController, "status" | "running" | "stats">) {
  if (video.status === "playing") return true;
  return (
    video.running &&
    (video.status === "stalled" || video.status === "waiting") &&
    (video.stats.frameAgeMs ?? Infinity) < PICTURE_HOLD_MS
  );
}
/** Pictures and telemetry from two different links must never be read as one robot. */
export function sourceMismatch(
  frame: Pick<StationFrame, "source" | "sourceLive" | "config">,
  video: Pick<VideoController, "status" | "source">
) {
  return (
    (frame.source === "demo" && video.status === "playing") ||
    (frame.sourceLive && video.source !== frame.config.source && video.status !== "idle")
  );
}
export type Source = "demo" | "live" | "camera" | "replay" | "locked" | "development";
export type StationRole = (typeof ROBOT_ROLES)[number];
export const LINEUP_27: StationRole[] = [
  { id: "hero", name: "重装", number: "01", icon: "heavy" },
  { id: "infantry1", name: "步兵 1", number: "03", icon: "infantry" },
  { id: "infantry2", name: "步兵 2", number: "04", icon: "infantry" },
  { id: "sentry", name: "哨兵", number: "07", icon: "sentry" },
  { id: "aerial", name: "空中系统", number: "06", icon: "drone" },
];
export function roleList(config: SimulatorConfig) {
  return config.season === 2027 ? LINEUP_27 : ROBOT_ROLES;
}
export type Unit = StationRole & {
  hp?: number;
  maxHp?: number;
  level?: number;
  ammo?: number;
  heat?: number;
  limit?: number;
  energy?: number;
  maxEnergy?: number;
  yaw?: number;
  position?: MapPoint;
  online?: boolean;
  target?: MapPoint;
  enemyHp?: number;
  highlight?: number;
};
export type Control = { owner: Alliance; temporary: boolean };
function control(value: number | undefined, ally: Alliance): Control | undefined {
  if (value === undefined || value < 1 || value > 4) return;
  return { owner: value <= 2 ? ally : otherSide(ally), temporary: value === 2 || value === 3 };
}
export const display = (value: number | undefined) =>
  value === undefined ? "—" : String(Math.round(value));
export const BASE_DEFENSE = ["100% 防御增益", "护甲未展开", "护甲已展开"];
export function postureEffect(data: Record<string, unknown> | undefined) {
  if (data?.is_powered && data.is_weakened) return "强化 · 弱化";
  if (data?.is_powered) return "强化";
  if (data?.is_weakened) return "弱化";
  return data?.is_powered === false && data.is_weakened === false ? "常规" : "—";
}
export function buffLevel(id: number, level: number | undefined) {
  if (level === undefined) return "—";
  const unit = id === 3 ? "/s" : [1, 2, 4, 5].includes(id) ? "%" : "";
  return display(level) + unit;
}
export function asFrame(t: LiveTelemetry, config: SimulatorConfig, now: number, source: Source) {
  const modern = config.season === 2027;
  const ally = config.team;
  const { game, seen } = t;
  const isDemo = source === "demo" || source === "development";
  const stale =
    source !== "locked" && !isDemo && game.updatedAt > 0 && now - game.updatedAt >= 3000;
  const available =
    !stale &&
    source !== "locked" &&
    (isDemo || Object.keys(seen).length > 0 || !!t.field?.lastSequence);
  const fresh = (key: string, ttl = 3000) =>
    available &&
    (source === "development" ||
      (seen[key] !== undefined && now >= seen[key] && now - seen[key] < ttl));
  const read = (key: string, value: number, ttl?: number) => (fresh(key, ttl) ? value : undefined);
  const limit = (n: number | undefined) => (n !== undefined && n > 0 ? n : undefined);
  const match = game.match;
  const round = fieldPacket(t, "GameStatus", now, 1500);
  const status = fieldPacket(t, "GlobalUnitStatus", now);
  const stage = numeric(round, "current_stage");
  const winner = numeric(round, "game_result");
  const cause = numeric(round, "end_reason");
  const sourceLive = source === "live";
  const phase = round?.is_paused
    ? "比赛暂停"
    : stage !== undefined && STAGES[stage]
      ? STAGES[stage]
      : fresh("phase", 1500)
        ? PHASE_NAMES[match.phase]
        : stale
          ? "遥测已过期"
          : "等待比赛数据";
  const side = (side: Alliance) => {
    const own = side === ally;
    const shield = numeric(status, own ? "base_shield" : "enemy_base_shield");
    const baseControl =
      shield === 1 || shield === 2
        ? { owner: shield === 1 ? side : otherSide(side), temporary: shield === 2 }
        : undefined;
    const stat = numeric(status, own ? "base_status" : "enemy_base_status");
    return {
      side,
      own,
      base: read(side + "BaseHp", match[side === "red" ? "redBaseHp" : "blueBaseHp"]),
      outpost: read(side + "OutpostHp", match[side === "red" ? "redOutpostHp" : "blueOutpostHp"]),
      baseControl,
      shield: stat,
      outpostControl: control(
        numeric(status, side === "red" ? "outpost_R_status" : "outpost_B_status"),
        ally
      ),
      cp: numeric(status, own ? "total_CP_ally" : "total_CP_enemy"),
      damage: numeric(status, own ? "total_damage_ally" : "total_damage_enemy"),
      score: numeric(round, side + "_score"),
    };
  };
  // Protocol §2.2.4 defines the hp order only. Keep the signed ammunition
  // counters in wire order instead of assigning them to a specific robot.
  const counters = status?.robot_bullets;
  const teamAmmunition =
    Array.isArray(counters) &&
    counters.length &&
    counters.every((n) => Number.isInteger(n) && n >= -2147483648 && n <= 2147483647)
      ? (counters as number[])
      : undefined;
  const staticData = fieldPacket(t, "RobotStaticStatus", now);
  const units: Unit[] = roleList(config)
    .filter(
      (r) => !modern || r.id !== "aerial" || config.robot === "aerial" || config.radarSlots === 10
    )
    .map((role) => {
      const { id } = role,
        raw = game.robots[id],
        key = id + ".",
        enemy = t.field?.enemies[id];
      return {
        ...role,
        hp: read(key + "hp", raw.hp),
        maxHp: limit(read(key + "maxHp", raw.maxHp)),
        level: read(key + "level", raw.level),
        heat: read(key + "heat", raw.heat, 1500),
        limit: limit(read(key + "heatLimit", raw.heatLimit)),
        ammo: read(key + "ammo", raw.ammo, 1500),
        energy: modern
          ? read(key + "energy", raw.energy, 1500)
          : source === "development"
            ? raw.chassisPower
            : read(key + "chassisEnergy", raw.chassisEnergy, 1500),
        maxEnergy:
          source === "demo"
            ? 60
            : id === config.robot
              ? limit(numeric(staticData, "max_buffer_energy"))
              : undefined,
        position: fresh(key + "position") ? { x: raw.x, y: raw.y } : undefined,
        yaw: read(key + "yaw", raw.yaw),
        online: fresh(key + "online") ? raw.online : undefined,
        target: fresh("enemy." + id + ".position") ? enemy?.position : undefined,
        enemyHp: fresh("enemy." + id + ".hp") ? enemy?.hp : undefined,
        highlight: enemy?.highlight,
      };
    });
  const pin = fieldPacket(t, "MapClickInfo", now, 8000);
  const serverMark =
    pin?.type === 1
      ? positionOf(numeric(pin, "map_x") ?? NaN, numeric(pin, "map_y") ?? NaN, config)
      : undefined;
  const extra = fieldPacket(t, "GlobalLogisticsStatus", now);
  const respawn = fieldPacket(t, "RobotRespawnStatus", now);
  const end =
    stage === 5
      ? (["平局", "红方获胜", "蓝方获胜"][winner ?? -1] ?? "已结算") +
        (cause && RESULTS[cause] ? " · " + RESULTS[cause] : "")
      : "";
  return {
    source,
    config,
    modern,
    now,
    raw: t,
    stale,
    available,
    sourceLive,
    units,
    teamAmmunition,
    red: side("red"),
    blue: side("blue"),
    phase,
    end,
    round: numeric(round, "current_round"),
    rounds: numeric(round, "total_rounds"),
    clock: read("clock", match.remainingSeconds, 1500),
    economy: read("economy", match.economy),
    tech: numeric(extra, "tech_level"),
    mechanism: fieldPacket(t, "GlobalSpecialMechanism", now),
    sentry: fieldPacket(t, "SentryStatusSync", now),
    rune: fieldPacket(t, "RuneStatusSync", now),
    dart: fieldPacket(t, "DartSelectTargetStatusSync", now),
    core: fieldPacket(t, "TechCoreMotionStateSync", now),
    respawn,
    events: available || stale ? game.events : [],
    route: routePoints(fieldPacket(t, "RobotPathPlanInfo", now, 8000), config),
    serverMark,
  };
}
export type StationFrame = ReturnType<typeof asFrame>;

export function assemblyStatus(c: StationFrame["core"]) {
  const item = (options: string[], n?: number) => (n === undefined ? "—" : (options[n] ?? "—"));
  const states = ["—", "初始位置", "运动中", "已到位"];
  const all = numeric(c, "remain_time_all"),
    step = numeric(c, "remain_time_step");
  const level = numeric(c, "maximum_difficulty_level");
  const opponent =
    level === 4 ? item(["未装配", "装配中", "四级装配"], numeric(c, "enemy_core_status")) : "—";
  const progress = [
    ["putin_state", "放入"],
    ["move_state", "平移"],
    ["rotate_state", "旋转"],
  ].map(([key, name]) => ({ name, value: numeric(c, key) }));
  return {
    position: item(states, numeric(c, "basic_state")),
    level,
    opponent,
    progress,
    all,
    step,
  };
}

// Treat missing slots as unknown rather than reporting a smaller surviving team.
// Airborne systems have no HP slot in either 2027 GlobalUnitStatus table.
export function groundStatus(units: readonly Unit[], opponent = false) {
  const slots = GROUND.map((id) => {
    const unit = units.find((u) => u.id === id);
    const hp = opponent ? unit?.enemyHp : unit?.hp;
    return { id, number: unit?.number, hp };
  });
  const alive = slots.every((slot) => slot.hp !== undefined)
    ? slots.filter((slot) => (slot.hp ?? 0) > 0).length
    : undefined;
  return { slots, alive };
}

export function groundCoordinates(point: MapPoint | undefined, config: SimulatorConfig) {
  if (!point) return "—";
  const x = (point.x * config.mapWidth) / 100;
  const y = (1 - point.y / 100) * config.mapHeight;
  return x.toFixed(2) + " , " + y.toFixed(2) + " m";
}
export type TeamInfo = StationFrame["red"];
export type Notice = { level: "critical" | "warning" | "info"; text: string };
export function unitAlerts(unit: Unit, limits: Alerts = DEFAULT_DISPLAY) {
  return {
    hp:
      unit.hp !== undefined &&
      unit.maxHp !== undefined &&
      unit.maxHp > 0 &&
      unit.hp * 100 <= unit.maxHp * limits.lowHp,
    heat:
      unit.heat !== undefined &&
      unit.limit !== undefined &&
      unit.limit > 0 &&
      unit.heat * 100 >= unit.limit * limits.highHeat,
    ammo: unit.ammo !== undefined && unit.ammo <= limits.lowAmmo && !!unit.limit,
  };
}
export function urgent(
  frame: StationFrame,
  unit: Unit,
  limits: Alerts = DEFAULT_DISPLAY
): Notice | undefined {
  if (frame.stale) return { level: "critical", text: "遥测已过期 · 数值暂不可用" };
  if (frame.raw.field?.identityMismatch !== undefined)
    return {
      level: "critical",
      text: "身份不匹配 · 收到 ID " + frame.raw.field.identityMismatch + " 的机体数据",
    };
  if (unit.online === false) return { level: "critical", text: unit.name + " 连接中断" };
  if (unit.hp === 0)
    return {
      level: "critical",
      text:
        unit.name +
        " 已阵亡" +
        (unit.id === frame.config.robot && frame.respawn?.is_pending_respawn
          ? " · 复活读条 " +
            (numeric(frame.respawn, "current_respawn_progress") ?? "—") +
            " / " +
            (numeric(frame.respawn, "total_respawn_progress") ?? "—")
          : ""),
    };
  const active = frame.events.find(
    (e) => e.level === "critical" && frame.now >= e.timestamp && frame.now - e.timestamp < 4500
  );
  if (active) return active;
  const warn = unitAlerts(unit, limits);
  if (warn.hp) return { level: "critical", text: "低血量 · " + unit.hp + " HP" };
  if (warn.heat)
    return { level: "warning", text: "热量接近上限 · " + display(unit.heat) + " / " + unit.limit };
  if (warn.ammo) return { level: "warning", text: "弹量不足 · 剩余 " + unit.ammo + " 发" };
}
