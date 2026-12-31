import type { GameEvent, RobotId } from "../game/gameState";
import type { DownlinkTopic } from "../../protocol/season27/wire";
import {
  emptyTelemetry,
  refereeClientId,
  type LiveTelemetry,
  type SimulatorConfig,
} from "./liveTelemetry";

export type Alliance = "red" | "blue";
export type MapPoint = { x: number; y: number };
export type Packet = { at: number; data: Record<string, unknown>; count: number };
export type FieldData = {
  packets: Partial<Record<DownlinkTopic, Packet>>;
  enemies: Partial<Record<RobotId, { hp?: number; position?: MapPoint; highlight?: number }>>;
  buffs: Partial<Record<RobotId, Record<number, Packet>>>;
  identityMismatch?: number;
  radarUnsupported?: boolean;
  lastSequence: number;
  // Lifecycle only. A sparse GameStatus may omit the round within a match.
  roundId?: number;
  /** Late packets from a previous round or identity cannot populate a new projection. */
  projectionSince?: number;
  topicTimes?: Partial<Record<DownlinkTopic, number>>;
  positionSources?: Partial<Record<RobotId, "direct" | "radar">>;
};
// Keep existing internal slot IDs for the shared 2026/27 controls and preferences.
// Slot 1 is the heavy robot in 2027. Slot 2 is reserved. RMUC only fields 3 and 4 as infantry.
export const GROUND: RobotId[] = ["hero", "infantry1", "infantry2", "sentry"];
// The English edition lists #6 before #7, unlike the Chinese radar table.
// The HP order stays unchanged. Never infer a layout just from packet length.
const RADAR_WITH_AIR: RobotId[] = ["hero", "infantry1", "infantry2", "aerial", "sentry"];
const ids: Record<number, RobotId> = {
  1: "hero",
  3: "infantry1",
  4: "infantry2",
  6: "aerial",
  7: "sentry",
};
export const SIDE_NAMES = { red: "红方", blue: "蓝方" } as const;
export const otherSide = (side: Alliance): Alliance => (side === "red" ? "blue" : "red");
export const DART_TARGETS = [
  "",
  "前哨站",
  "基地固定目标",
  "基地随机固定目标",
  "基地随机移动目标",
  "基地末端移动目标",
];
const NAMES: Record<number, string> = {
  1: "重装",
  3: "3 号步兵",
  4: "4 号步兵",
  6: "空中",
  7: "哨兵",
  8: "飞镖",
  9: "雷达",
  10: "基地",
  11: "前哨站",
};
export const BUFFS = [
  "",
  "攻击",
  "防御",
  "热量冷却",
  "底盘功率",
  "回血",
  "可兑换弹量",
  "地形跨越预备",
];
export const STAGES = ["未开始", "准备阶段", "系统自检", "开局倒计时", "比赛进行中", "比赛结算"];
export const RESULTS = [
  "",
  "基地被摧毁",
  "控制度",
  "全队总伤害",
  "全队剩余血量",
  "平局",
  "异常终止",
  "主裁判判定",
];
export const positionOf = (x: number, y: number, config: SimulatorConfig): MapPoint | undefined =>
  Number.isFinite(x) &&
  Number.isFinite(y) &&
  x >= 0 &&
  y >= 0 &&
  x <= config.mapWidth &&
  y <= config.mapHeight
    ? { x: (x / config.mapWidth) * 100, y: (1 - y / config.mapHeight) * 100 }
    : undefined;
export function fieldPacket(t: LiveTelemetry, topic: DownlinkTopic, now: number, ttl = 3000) {
  // Raw packets remain inspectable in link diagnostics during an identity mismatch.
  if (t.field?.identityMismatch !== undefined) return;
  const packet = t.field?.packets[topic];
  return packet && Number.isFinite(now) && now >= packet.at && now - packet.at < ttl
    ? packet.data
    : undefined;
}
export function numeric(d: Record<string, unknown> | undefined, key: string) {
  const v = d?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}
function robotName(id: number) {
  const name = id > 0 && id < 200 ? NAMES[id % 100] : undefined;
  if (!name) return "未知单位";
  return (id > 100 ? "蓝方" : "红方") + (/^\d/.test(name) ? " " : "") + name;
}
export function describeEvent(
  data: Record<string, unknown>
): Pick<GameEvent, "level" | "text"> | null {
  const id = numeric(data, "event_id");
  if (id === undefined) return null;
  const param = typeof data.param === "string" ? data.param.slice(0, 90) : "";
  const [a, b] = param.split(",").map((v) => (v.trim() !== "" ? Number(v) : NaN));
  const control = ["", "红方临时控制", "红方完全控制", "蓝方临时控制", "蓝方完全控制"];
  const assembly = [
    "成功",
    "拔出",
    "超时",
    "离开装配区过久",
    "重装阵亡",
    "超出协作时限",
    "主动退出",
    "未检测到能量单元",
    "缓冲期结束",
  ];
  let text: string;
  switch (id) {
    case 1:
      text = robotName(b) + " 击毁 " + robotName(a);
      break;
    case 2:
      text = robotName(a) + "被摧毁";
      break;
    case 3:
      text =
        "大能量机关 " +
        (Number.isFinite(a) ? a : "—") +
        " 臂，平均 " +
        (Number.isFinite(b) ? b : "—") +
        " 环";
      break;
    case 4:
      text = (a === 1 ? "小" : a === 2 ? "大" : "") + "能量机关已激活";
      break;
    case 5:
    case 6:
      text = (id === 5 ? "红方" : "蓝方") + "前哨阵地 · " + (control[a] || "控制状态变化");
      break;
    case 7:
    case 8:
      text =
        (id === 7 ? "红方" : "蓝方") +
        "基地阵地 · " +
        (a === 1
          ? (id === 7 ? "红方" : "蓝方") + "完全控制"
          : a === 2
            ? (id === 7 ? "蓝方" : "红方") + "临时控制"
            : "控制状态变化");
      break;
    case 9:
      text = (a === 1 ? "红方" : a === 2 ? "蓝方" : "") + "飞镖命中" + (DART_TARGETS[b] || "目标");
      break;
    case 10:
      text = "对方飞镖闸门开启";
      break;
    case 11:
      text = "己方基地遭到攻击";
      break;
    case 12:
      text = "对方前哨站停转";
      break;
    case 13:
      text = "对方基地护甲展开";
      break;
    case 14:
      text = "重装阵亡，进入强制退出缓冲期";
      break;
    case 15:
      text = "重装装配 · " + (assembly[a] || "结果未知");
      break;
    case 16:
      text = "重装已安装 42 mm 发射机构";
      break;
    default:
      text = "赛事事件 #" + id + (param ? " · " + param : "");
  }
  return {
    text,
    level: [10, 11].includes(id) ? "critical" : [2, 9, 14].includes(id) ? "warning" : "info",
  };
}
export function routePoints(
  data: Record<string, unknown> | undefined,
  config: SimulatorConfig
): MapPoint[] {
  const x = numeric(data, "start_pos_x"),
    y = numeric(data, "start_pos_y");
  const dx = data?.offset_x,
    dy = data?.offset_y;
  if (
    x === undefined ||
    y === undefined ||
    !Array.isArray(dx) ||
    !Array.isArray(dy) ||
    dx.length !== dy.length ||
    dx.length > 49
  )
    return [];
  const start = positionOf(x / 10, y / 10, config);
  if (!start) return [];
  const path = [start];
  for (let i = 0; i < dx.length; i++) {
    if (![dx[i], dy[i]].every((v) => Number.isInteger(v) && v >= -128 && v <= 127)) return [];
    const point = positionOf((x + dx[i]) / 10, (y + dy[i]) / 10, config);
    if (!point) return [];
    path.push(point);
  }
  return path;
}

/** Apply one validated 2027 downlink. Never generate uplinks from downstream traffic. */
export function applySeason27Message(
  previous: LiveTelemetry,
  topic: DownlinkTopic,
  data: Record<string, unknown>,
  config: SimulatorConfig,
  at: number
): LiveTelemetry {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error("无效消息时间");
  // Receive timestamps may arrive out of order after reconnect or queued delivery.
  // Do this before round-change detection so an old round cannot reset live data.
  const prior = previous.field;
  if (
    at < (prior?.projectionSince ?? -Infinity) ||
    at < (prior?.topicTimes?.[topic] ?? prior?.packets[topic]?.at ?? -Infinity)
  )
    return previous;
  if (Object.values(data).some((v) => typeof v === "number" && !Number.isFinite(v)))
    throw new Error("非有限数值");
  if (topic === "CustomByteBlock" && data.data instanceof Uint8Array && data.data.length > 300)
    throw new Error("自定义数据超过 300 字节");
  const hp = topic === "GlobalUnitStatus" ? data.robot_health : undefined;
  if (
    Array.isArray(hp) &&
    hp.length &&
    (hp.length !== 8 ||
      hp.some((value) => !Number.isInteger(value) || value < 0 || value > 0xffffffff))
  )
    throw new Error("2027 地面血量应为 8 项有效整数，请检查赛季");
  const number = (key: string) => numeric(data, key);
  // Even global HP, markers, events and economy are relative to the sender's team.
  // Only an explicit matching RobotStaticStatus can release a mismatched stream.
  const identity = topic === "RobotStaticStatus" ? number("robot_id") : undefined;
  const mismatch =
    identity === undefined
      ? prior?.identityMismatch
      : identity === Number(refereeClientId(config))
        ? undefined
        : identity;
  const round =
    topic === "GameStatus" && mismatch === undefined ? number("current_round") : undefined;
  const stage = topic === "GameStatus" ? (number("current_stage") ?? 0) : 0;
  // A replayed round keeps its number, but goes back to preparation.
  const replayed =
    stage > 0 && stage < 4 && Number(prior?.packets.GameStatus?.data.current_stage) >= 4;
  const newRound =
    round !== undefined && prior?.roundId !== undefined && (round !== prior.roundId || replayed);
  const identityChanged = mismatch !== prior?.identityMismatch;
  if (newRound || (identityChanged && mismatch === undefined)) previous = emptyTelemetry(config);
  const projection = mismatch === undefined ? previous.field : undefined;
  const old = previous.field?.packets[topic];
  const field: FieldData = {
    ...projection,
    enemies: { ...projection?.enemies },
    buffs: { ...projection?.buffs },
    positionSources: { ...projection?.positionSources },
    packets: { ...previous.field?.packets, [topic]: { at, data, count: (old?.count ?? 0) + 1 } },
    topicTimes: { ...prior?.topicTimes, [topic]: at },
    projectionSince: newRound || identityChanged ? at : prior?.projectionSince,
    identityMismatch: mismatch,
    roundId: round ?? projection?.roundId,
    lastSequence: (prior?.lastSequence ?? 0) + 1,
  };
  const seen = { ...previous.seen };
  const game = {
    ...previous.game,
    match: { ...previous.game.match },
    robots: { ...previous.game.robots },
    link: { ...previous.game.link, mqtt: "online" as const },
    updatedAt: Math.max(previous.game.updatedAt, at),
  };
  const next: LiveTelemetry = { ...previous, game, seen, field };
  if (mismatch !== undefined) {
    game.events = [];
    next.seen = {};
    return next;
  }
  const idOf = (raw: number | undefined) =>
    raw === undefined ? config.robot : ids[raw - (config.team === "blue" ? 100 : 0)];
  const assign = (
    id: RobotId,
    key: "hp" | "maxHp" | "heat" | "heatLimit" | "ammo" | "level" | "energy" | "yaw",
    value: number | undefined
  ) => {
    if (value === undefined || at < (seen[id + "." + key] ?? -Infinity)) return;
    game.robots[id] = { ...game.robots[id], [key]: key === "yaw" ? value : Math.max(0, value) };
    seen[id + "." + key] = at;
  };
  const event = (item: Pick<GameEvent, "level" | "text"> | null) => {
    if (!item || game.events.some((e) => e.text === item.text && at - e.timestamp < 600)) return;
    const clock =
      field.packets.GameStatus?.data.current_stage === 4 && at - (seen.clock ?? -Infinity) < 1500
        ? game.match.remainingSeconds
        : undefined;
    game.events = [
      { ...item, id: topic + "-" + at + "-" + field.lastSequence, timestamp: at, clock },
      ...game.events,
    ].slice(0, 128);
  };
  const setPosition = (id: RobotId, p: MapPoint, source: "direct" | "radar" = "direct") => {
    if (at < (seen[id + ".position"] ?? -Infinity)) return;
    game.robots[id] = { ...game.robots[id], ...p };
    seen[id + ".position"] = at;
    field.positionSources![id] = source;
    // Radar has no heading. Do not pair its fallback location with an older direct yaw.
    if (source === "radar" && at >= (seen[id + ".yaw"] ?? -Infinity)) delete seen[id + ".yaw"];
  };
  const red = config.team === "red";
  switch (topic) {
    case "GameStatus": {
      const stage = number("current_stage"),
        remaining = number("stage_countdown_sec");
      if (stage !== undefined && Number.isInteger(stage) && stage >= 0 && stage < STAGES.length) {
        game.match.phase = (
          ["preparing", "preparing", "self_check", "countdown", "running", "finished"] as const
        )[stage];
        seen.phase = at;
      }
      if (remaining !== undefined) {
        game.match.remainingSeconds = Math.max(0, remaining);
        seen.clock = at;
      }
      break;
    }
    case "GlobalUnitStatus": {
      const match = (
        key: "redBaseHp" | "blueBaseHp" | "redOutpostHp" | "blueOutpostHp",
        value: number | undefined
      ) => {
        if (value !== undefined && at >= (seen[key] ?? -Infinity)) {
          game.match[key] = value;
          seen[key] = at;
        }
      };
      match(red ? "redBaseHp" : "blueBaseHp", number("base_health"));
      match(red ? "blueBaseHp" : "redBaseHp", number("enemy_base_health"));
      // R and B refer to the fixed physical outposts, not to the current alliance.
      match("redOutpostHp", number("outpost_R_health"));
      match("blueOutpostHp", number("outpost_B_health"));
      if (Array.isArray(hp) && hp.length) {
        GROUND.forEach((id, i) => {
          assign(id, "hp", hp[i]);
          if (at >= (seen["enemy." + id + ".hp"] ?? -Infinity)) {
            field.enemies[id] = { ...field.enemies[id], hp: hp[i + 4] };
            seen["enemy." + id + ".hp"] = at;
          }
        });
      }
      break;
    }
    case "GlobalLogisticsStatus": {
      const economy = number("remaining_economy");
      if (economy !== undefined) {
        game.match.economy = economy;
        seen.economy = at;
      }
      break;
    }
    case "RobotStaticStatus": {
      const id = config.robot;
      assign(id, "maxHp", number("max_health"));
      assign(id, "heatLimit", number("max_heat"));
      assign(id, "level", number("level"));
      if (number("connection_state") !== undefined) {
        game.robots[id] = { ...game.robots[id], online: data.connection_state === 1 };
        seen[id + ".online"] = at;
      }
      break;
    }
    case "RobotDynamicStatus": {
      const id = config.robot;
      assign(id, "hp", number("current_health"));
      assign(id, "heat", number("current_heat"));
      assign(id, "ammo", number("remaining_ammo"));
      assign(id, "energy", number("current_buffer_energy"));
      break;
    }
    case "RobotPosition": {
      const id = idOf(number("robot_id"));
      // A delayed direct packet must not restore its heading over a newer radar fix.
      if (!id || at < (seen[id + ".position"] ?? -Infinity)) break;
      const point = positionOf(number("x") ?? NaN, number("y") ?? NaN, config);
      if (point) setPosition(id, point);
      else if (number("x") !== undefined || number("y") !== undefined) {
        delete seen[id + ".position"];
        delete field.positionSources![id];
      }
      assign(id, "yaw", number("yaw"));
      break;
    }
    case "RadarInfoToClient": {
      const records = data.RadarSingleRobotInfo;
      const order = config.radarSlots === 10 ? RADAR_WITH_AIR : GROUND;
      field.radarUnsupported =
        !Array.isArray(records) ||
        records.length !== order.length * 2 ||
        records.some((item) => typeof item !== "object" || item === null);
      const clearEnemy = (id: RobotId) => {
        if (at < (seen["enemy." + id + ".position"] ?? -Infinity)) return;
        field.enemies[id] = { ...field.enemies[id] };
        delete field.enemies[id]!.position;
        delete field.enemies[id]!.highlight;
        delete seen["enemy." + id + ".position"];
      };
      const clearAlly = (id: RobotId) => {
        if (field.positionSources?.[id] !== "radar" || at < (seen[id + ".position"] ?? -Infinity))
          return;
        delete seen[id + ".position"];
        delete field.positionSources[id];
      };
      if (!Array.isArray(records) || field.radarUnsupported) {
        RADAR_WITH_AIR.forEach(clearEnemy);
        RADAR_WITH_AIR.forEach(clearAlly);
        break;
      }
      records.forEach((item, i) => {
        const id = order[i % order.length];
        const p = positionOf(
          (numeric(item, "target_pos_x") ?? NaN) / 100,
          (numeric(item, "target_pos_y") ?? NaN) / 100,
          config
        );
        // Keep (0, 0) radar slots as unknown; never stack missing contacts at spawn.
        const highlight = numeric(item, "is_high_light");
        if (!p || (p.x === 0 && p.y === 100) || ![0, 1, 2].includes(highlight ?? -1)) {
          if (i < order.length) clearEnemy(id);
          else clearAlly(id);
          return;
        }
        if (i < order.length) {
          field.enemies[id] = { ...field.enemies[id], position: p, highlight };
          seen["enemy." + id + ".position"] = at;
        } else if (
          field.positionSources?.[id] !== "direct" ||
          at - (seen[id + ".position"] ?? -Infinity) > 1500
        )
          setPosition(id, p, "radar");
      });
      break;
    }
    case "Buff": {
      const id = idOf(number("robot_id")),
        kind = number("buff_type");
      if (id && kind && BUFFS[kind])
        field.buffs[id] = { ...field.buffs[id], [kind]: field.packets.Buff! };
      break;
    }
    case "Event":
      event(describeEvent(data));
      break;
    case "PenaltyInfo": {
      const penalty = ["", "黄牌", "双方黄牌", "红牌", "超功率", "超热量", "超射速"][
        number("penalty_type") ?? 0
      ];
      if (penalty)
        event({
          level: "critical",
          text:
            "判罚 · " +
            penalty +
            (number("penalty_effect_sec") ? " " + number("penalty_effect_sec") + " 秒" : ""),
        });
      break;
    }
    case "MapClickInfo": {
      const mode = ["", "攻击", "防御", "警戒", "自定义"][number("mode") ?? 0] || "地图";
      event({
        text:
          "收到" +
          mode +
          "标记" +
          (data.type === 2 ? " · " + robotName(number("enemy_id") ?? 0) : ""),
        level: "info",
      });
      break;
    }
    case "SentryCtrlResult":
      if (number("result_code") !== undefined)
        event({
          text:
            "哨兵指令 #" +
            (number("command_id") ?? "—") +
            (data.result_code === 0 ? " 执行成功" : " 执行失败"),
          level: data.result_code === 0 ? "info" : "warning",
        });
      break;
  }
  return next;
}
