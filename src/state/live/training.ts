import {
  achieved,
  baseHpAt,
  changeAssembly,
  changePosture,
  controlDart,
  coreAt,
  dartAt,
  logisticsAt,
  postureAt,
  progressRequired,
  type AssemblyProgress,
  type DartExercise,
  type Posture,
} from "./trainingMechanics";
import type { GameEvent, RobotId } from "../game/gameState";
import { emptyTelemetry, TERMINAL_2027, type SimulatorConfig } from "./liveTelemetry";
import { applySeason27Message, describeEvent, GROUND } from "./season27Telemetry";
import type { DownlinkTopic, UplinkTopic } from "../../protocol/season27/wire";
import { validateCommand, COMMAND_OPTIONS } from "../../protocol/season27/commands";

export const TRAINING_START = 156000;
export const ROUND_LENGTH = 420000;
const timeline: [number, number, string][] = [
  [19, 15, "0"],
  [37, 5, "3"],
  [49, 5, "2"],
  [75, 1, "104,7"],
  [89, 6, "1"],
  [118, 6, "4"],
  [124, 15, "0"],
  [136, 1, "107,4"],
  [154, 6, "1"],
  [169, 6, "4"],
  [187, 4, "2"],
  [198, 3, "10,9.4"],
  [209, 10, ""],
  [218, 9, "2,1"],
  [230, 11, ""],
  [250, 15, "0"],
  [253, 16, ""],
  [280, 6, "1"],
  [295, 2, "111"],
  [295, 6, "2"],
  [320, 1, "3,103"],
  [348, 4, "2"],
  [352, 13, ""],
  [372, 10, ""],
  [388, 9, "1,2"],
  [401, 1, "103,4"],
  [412, 6, "3"],
];
export const TRAINING_EVENTS: GameEvent[] = timeline.map(([time, event_id, param], i) => ({
  id: "demo-" + i,
  timestamp: time * 1000,
  ...describeEvent({ event_id, param })!,
}));
export const TRAINING_CONFIG: SimulatorConfig = { ...TERMINAL_2027 };
export const DRILLS = [
  { at: 0, name: "开局", description: "倒计时与阵地状态" },
  { at: TRAINING_START, name: "争夺前哨", description: "切换队员、标记与补给" },
  { at: 320000, name: "步兵复活", description: "读条与金币兑换" },
  { at: 389000, name: "最后 31 秒", description: "基地与控制度" },
];
type Delivery = { role: RobotId; at: number; rounds: number; stock?: boolean };
export type TrainingChanges = {
  cost: number;
  deliveries: Delivery[];
  heals: Partial<Record<RobotId, number[]>>;
  pose?: Posture;
  dart?: DartExercise;
  assembly?: AssemblyProgress;
  markedAt?: number;
  revive?: { at: number; paid: boolean };
  messages: GameEvent[];
  sequence: number;
  states: Partial<Record<DownlinkTopic, Record<string, unknown>>>;
  equipment: Partial<Record<RobotId, { chassis?: number; shooter?: number }>>;
};
export const INITIAL_TRAINING: TrainingChanges = {
  cost: 0,
  deliveries: [],
  heals: {},
  messages: [],
  states: {},
  equipment: {},
  sequence: 0,
};
const KNOCKOUT = 320000,
  TOTAL_PROGRESS = progressRequired(KNOCKOUT),
  READY = KNOCKOUT + TOTAL_PROGRESS * 1000,
  AUTO_RETURN = READY + 2000;
const income = (s: number) =>
  800 + Math.min(5, Math.max(0, Math.floor((s - 1) / 60))) * 100 + (s >= 361 ? 300 : 0);
// Scripted team expenditure keeps the opening duel repeatable across visits.
const balance = (s: number) => income(s) - (s >= 19 ? 580 : 0);
const waiting = (at: number, changes: TrainingChanges, role: RobotId) =>
  role === "infantry1" &&
  at >= KNOCKOUT &&
  at < AUTO_RETURN &&
  (!changes.revive || changes.revive.at > at);
export function supplyCost(type: number, amount: number, elapsedSeconds: number, level: number) {
  switch (type) {
    case 1:
      return amount;
    case 2:
      return amount * 10;
    case 3:
      return 0;
    case 4:
      return Math.ceil(elapsedSeconds / 60) * 80 + level * 20;
    case 5:
      return 150;
    case 6:
      return 50 + Math.ceil(elapsedSeconds / 3);
    default:
      throw new Error("未知补给操作");
  }
}
function profile(role: RobotId, seconds: number, changes: TrainingChanges) {
  const preset = changes.equipment[role];
  const chassis = preset?.chassis ?? (role === "infantry2" ? 2 : 1),
    shooter = preset?.shooter ?? 2;
  if (role === "hero") {
    const tech = achieved(seconds * 1000, changes.assembly);
    const armed =
      seconds >= 253 ||
      (changes.assembly?.completed.some((c) => c.level === 3 && seconds * 1000 >= c.start + 3000) ??
        false);
    return {
      // 600 only once the 42 mm launcher is installed (rule manual V1.1.0, 5.7.1).
      max: armed ? 600 : [400, 450, 500, 500, 500][tech],
      power: 50,
      limit: armed ? 300 : 0,
      cooldown: armed ? 100 : 0,
      ammo: armed ? 5 : 0,
      level: [1, 5, 7, 10, 10][tech],
      damage: 58,
      chassis,
      shooter,
    };
  }
  if (role === "sentry") {
    const semi = changes.states.RobotPerformanceSelectionSync?.sentry_control === 1;
    return {
      max: semi ? 200 : 400,
      power: semi ? 60 : 100,
      limit: semi ? 100 : 260,
      cooldown: semi ? 10 : 30,
      ammo: 208,
      level: 1,
      damage: 76,
      chassis,
      shooter,
    };
  }
  const first = role === "infantry1";
  const level = first ? 5 : 4;
  return {
    max: (chassis === 1 ? 175 : 125) + 25 * level,
    power: (chassis === 1 ? 40 : 55) + level * 5,
    limit: shooter === 1 ? 32 + 8 * level : 160 + 10 * level,
    cooldown: shooter === 1 ? 10 + level * 2 : first ? 12 : 11,
    ammo: first ? 168 : 96,
    level,
    damage: first ? 32 : 57,
    chassis,
    shooter,
  };
}
function healthAt(at: number, changes: TrainingChanges, role: RobotId) {
  if (waiting(at, changes, role)) return 0;
  const { max, damage } = profile(role, Math.floor(at / 1000), changes);
  const heals = changes.heals[role] ?? [];
  const afterDeath = role === "infantry1" && at >= KNOCKOUT;
  const baseHp = afterDeath
    ? changes.revive?.paid || at >= 380000
      ? max
      : Math.round(max * 0.1)
    : at < TRAINING_EVENTS[0].timestamp
      ? max
      : max - damage;
  // If death occurs before the six seconds elapse, the payment is lost.
  return heals.reduce(
    (hp, heal) =>
      at >= heal && (!afterDeath || heal - 6000 >= KNOCKOUT)
        ? Math.min(max, hp + Math.round(max * 0.6 * logisticsAt(heal)))
        : hp,
    baseHp
  );
}
function ammoAt(at: number, changes: TrainingChanges, role: RobotId) {
  return (
    profile(role, Math.floor(at / 1000), changes).ammo +
    changes.deliveries.reduce((sum, d) => sum + (d.role === role && d.at <= at ? d.rounds : 0), 0)
  );
}

/** Rehearsal actions affect this round in memory. No transport is created. */
export function rehearse(
  prev: TrainingChanges,
  topic: UplinkTopic,
  d: Record<string, unknown>,
  at: number,
  role: RobotId
): TrainingChanges {
  validateCommand(topic, d);
  const next: TrainingChanges = { ...prev, states: { ...prev.states } };
  const seconds = Math.floor(at / 1000);
  let text = "";
  switch (topic) {
    case "CommonCommand": {
      const type = Number(d.cmd_type),
        amount = Number(d.param ?? 0);
      const hp = healthAt(at, prev, role),
        spec = profile(role, seconds, prev);
      if (type === 3 || type === 4) {
        if (!waiting(at, prev, role)) throw new Error("当前演练机体存活，无需复活");
        if (type === 3 && at < READY) throw new Error("复活读条尚未完成");
        next.revive = { at, paid: type === 4 };
        text = type === 4 ? "立即复活" : "读条复活";
      } else {
        if (hp === 0) throw new Error("请先复活机体");
        if (type === 6) {
          if (hp >= spec.max) throw new Error("当前机体血量已满");
          if ((prev.heals[role]?.at(-1) ?? 0) > at) throw new Error("远程回血已在等待生效");
          next.heals = { ...prev.heals, [role]: [...(prev.heals[role] ?? []), at + 6000] };
          text = "远程回血 · 6 秒后生效";
        } else {
          const heavy = role === "hero";
          if ((type === 1 && heavy) || (type === 2 && !heavy))
            throw new Error(heavy ? "重装需兑换 42 mm 弹量" : "请选择 17 mm 弹量");
          if (heavy && !spec.limit) throw new Error("重装尚未安装 42 mm 发射机构");
          const rounds = type === 5 ? (heavy ? 10 : 100) : amount;
          const acquired = prev.deliveries
            .filter((d) => !d.stock && (d.role === "hero") === heavy)
            .reduce((sum, d) => sum + d.rounds, 0);
          if (acquired + rounds > (heavy ? 100 : 1000)) throw new Error("超过全队弹量兑换上限");
          next.deliveries = [
            ...prev.deliveries,
            { role, at: at + (type === 5 ? 6000 : 0), rounds },
          ];
          text = "补充 " + rounds + " 发" + (type === 5 ? " · 6 秒后生效" : "");
        }
      }
      const cost = supplyCost(type, amount, seconds, spec.level);
      if (cost > balance(seconds) - prev.cost) throw new Error("当前金币不足");
      next.cost += cost;
      text += " · 消耗 " + cost + " 金币";
      break;
    }
    case "SentryCtrlCommand": {
      const cmd = Number(d.command_id);
      const fee = prev.states.RobotPerformanceSelectionSync?.sentry_control === 1 ? 0 : 50;
      if (cmd >= 7) next.pose = changePosture(at, cmd, prev.pose);
      else if (cmd === 1) {
        const claimed = prev.deliveries
          .filter((item) => item.stock)
          .reduce((sum, item) => sum + item.rounds, 0);
        const rounds = Math.floor(seconds / 60) * 100 - claimed;
        if (rounds <= 0) throw new Error("尚无补给区累积弹量 · 每满 1 分钟增加 100 发");
        next.deliveries = [...prev.deliveries, { role: "sentry", at, rounds, stock: true }];
      } else {
        const type = ({ 3: 5, 4: 6, 5: 3, 6: 4 } as Record<number, number>)[cmd];
        const supply = rehearse(prev, "CommonCommand", { cmd_type: type, param: 0 }, at, "sentry");
        next.heals = supply.heals;
        next.deliveries = supply.deliveries;
        next.cost = supply.cost;
      }
      if (balance(seconds) - next.cost < fee)
        throw new Error("当前金币不足 · 自动哨兵干预需另付 50 金币");
      next.cost += fee;
      text =
        "哨兵 · " +
        COMMAND_OPTIONS.sentryCommand.find(([id]) => id === cmd)?.[1] +
        (next.cost > prev.cost ? " · 消耗 " + (next.cost - prev.cost) + " 金币" : "");
      break;
    }
    case "RuneActivateCommand":
      next.states.RuneStatusSync = { rune_status: 3, activated_arms: 5 };
      text = "激活能量机关";
      break;
    case "AssemblyCommand":
      next.assembly = changeAssembly(at, d, prev.assembly);
      text = "重装 · " + COMMAND_OPTIONS.assembly.find(([id]) => id === d.operation)?.[1];
      break;
    case "RobotPerformanceSelectionCommand": {
      next.equipment = { ...prev.equipment, [role]: { ...prev.equipment[role], ...d } };
      next.states.RobotPerformanceSelectionSync = {
        ...prev.states.RobotPerformanceSelectionSync,
        ...d,
      };
      text = "已应用性能选择";
      break;
    }
    case "DartCommand":
      next.dart = controlDart(at, d, prev.dart);
      text = d.launch_confirm ? "飞镖发射演练" : d.open ? "开启飞镖闸门" : "关闭飞镖闸门";
      break;
    case "MapClickCmd":
      if (prev.markedAt !== undefined && at - prev.markedAt < 3000)
        throw new Error("地图标记间隔至少 3 秒");
      next.markedAt = at;
      next.states.MapClickInfo = { ...d };
      text = "演练标记已放置";
      break;
    case "CustomControl":
      text = "自定义数据已校验 · " + (d.data as Uint8Array).length + " 字节";
      break;
    case "KeyboardMouseControl":
      return prev;
  }
  next.sequence += 1;
  const msg: GameEvent = {
    id: "local-" + at + "-" + next.sequence,
    text,
    level: "info",
    timestamp: at,
  };
  next.messages = [msg, ...prev.messages].slice(0, 50);
  return next;
}

const roster = [
  // Ground units: slot and position (%).
  [1, 25, 65],
  [3, 43, 50],
  [4, 38, 24],
  [7, 19, 38],
];
function held(t: number, start: number, stop: number) {
  return Math.max(0, Math.min(t, stop) - start);
}
export function trainingFrame(at: number, changes = INITIAL_TRAINING, role: RobotId = "infantry1") {
  if (!Number.isFinite(at)) throw new Error("无效演练时间");
  at = Math.min(ROUND_LENGTH, Math.max(0, Math.floor(at)));
  if (!GROUND.includes(role)) throw new Error("演练仅支持四种地面机体");
  const t = at / 1000,
    s = Math.floor(t);
  const config = { ...TRAINING_CONFIG, robot: role };
  let snap = emptyTelemetry(config);
  const push = (topic: DownlinkTopic, data: Record<string, unknown>) => {
    snap = applySeason27Message(snap, topic, data, config, at);
  };
  const redCp = held(s, 89, 118) + held(s, 154, 169) + held(s, 280, 412);
  const blueCp = held(s, 37, 49);
  push("GameStatus", {
    current_stage: s >= 420 ? 5 : 4,
    current_round: 2,
    total_rounds: 3,
    stage_countdown_sec: 420 - s,
    stage_elapsed_sec: s,
    red_score: s === 420 ? 2 : 1,
    blue_score: 0,
    is_paused: false,
    game_result: s === 420 ? 1 : 255,
    end_reason: s === 420 ? 2 : 255,
  });
  const hp = [
    ...GROUND.map((r) => healthAt(at, changes, r)),
    384,
    s >= 401 ? 0 : 178,
    s >= 75 && s < 93 ? 0 : 154,
    s >= 136 && s < 160 ? 0 : 248,
  ];
  const bluePostContested = (s >= 89 && s < 118) || (s >= 154 && s < 169) || (s >= 280 && s < 295);
  push("GlobalUnitStatus", {
    base_health: baseHpAt(at),
    enemy_base_health: s < 388 ? 10000 : 7680,
    base_shield: 1,
    enemy_base_shield: 1,
    base_status: s >= 37 && s < 49 ? 1 : 0,
    enemy_base_status: s >= 280 ? 2 : bluePostContested ? 1 : 0,
    outpost_R_health: s >= 218 ? 430 : s >= 37 ? 820 : 1000,
    outpost_B_health: s >= 295 ? 500 : s >= 89 ? 680 : 1000,
    outpost_R_status: s >= 37 && s < 49 ? 3 : 1,
    outpost_B_status: bluePostContested ? 2 : s >= 295 && s < 412 ? 1 : s >= 412 ? 3 : 4,
    robot_health: hp,
    robot_bullets: GROUND.map((r) => ammoAt(at, changes, r)),
    total_damage_ally: Math.round(t * 8.9),
    total_damage_enemy: Math.round(t * 7.2),
    total_CP_ally: redCp,
    total_CP_enemy: blueCp,
  });
  push("GlobalLogisticsStatus", {
    remaining_economy: Math.max(0, balance(s) - changes.cost),
    tech_level: achieved(at, changes.assembly),
    encryption_level: 1,
    total_economy_obtained: income(s),
  });
  const positions = roster.map((r, i) => ({
    x: r[1] + Math.sin(t / 9 + i * 2) * 3.2,
    y: r[2] + Math.cos(t / 7 + i) * 5,
  }));
  const radar = [
    [78, 34],
    [59, 57],
    [70, 75],
    [88, 62],
  ].map(([x, y], i) => ({
    target_pos_x: Math.round((x + Math.sin(t / 7 + i * 3) * 3) * 28),
    target_pos_y: Math.round((100 - y + Math.cos(t / 9 + i) * 5) * 15),
    is_high_light: i === 1 ? 1 : 0,
  }));
  push("RadarInfoToClient", {
    RadarSingleRobotInfo: [
      ...radar,
      ...positions.map((p) => ({
        target_pos_x: Math.round(p.x * 28),
        target_pos_y: Math.round((100 - p.y) * 15),
        is_high_light: 0,
      })),
    ],
  });
  roster.forEach(([id], i) =>
    push("RobotPosition", {
      robot_id: id,
      x: positions[i].x * 0.28,
      y: (100 - positions[i].y) * 0.15,
      yaw: Math.round(78 + Math.sin(t / 10 + i) * 10 + i * 8),
    })
  );
  const index = Math.max(0, GROUND.indexOf(role));
  const id = roster[index][0];
  const { max: maxHp, limit, level, power, cooldown, chassis, shooter } = profile(role, s, changes);
  const health = hp[index];
  const pose = postureAt(at, changes.pose);
  const poweredAttack = pose.posture_id === 1 && pose.is_powered;
  const doubled =
    role === "infantry1" &&
    changes.revive?.paid &&
    at >= changes.revive.at &&
    at - changes.revive.at < 4000;
  push("RobotStaticStatus", {
    robot_id: id,
    connection_state: 1,
    alive_state: health === 0 ? 2 : 1,
    field_state: 0,
    level,
    max_health: maxHp,
    max_heat: limit,
    max_power: doubled ? Math.min(200, power * 2) : power,
    max_buffer_energy: 60,
    heat_cooldown_rate: cooldown,
    performance_system_shooter: shooter,
    performance_system_chassis: chassis,
  });
  push("RobotDynamicStatus", {
    current_health: health,
    current_heat:
      health && !(poweredAttack && role === "sentry")
        ? Math.round(limit * (0.36 + Math.sin(t / 2) * 0.13))
        : 0,
    remaining_ammo: ammoAt(at, changes, role),
    current_buffer_energy: health ? Math.round(51 + 6 * Math.sin(t / 3)) : 60,
    current_experience: 280,
    experience_for_upgrade: 270,
    last_projectile_fire_rate: role === "hero" ? 16 : 24.6,
    is_out_of_combat: health > 0,
    can_remote_heal: health > 0 && health < maxHp && (changes.heals[role]?.at(-1) ?? 0) <= at,
    can_remote_ammo: health > 0 && limit > 0,
  });
  // Same four-byte synthetic sample as the local 2027 protocol peer.
  push("CustomByteBlock", { data: Uint8Array.of(0x27, Math.floor(at / 100) % 256, 0, 255) });
  push("RobotModuleStatus", {
    power_manager: 1,
    rfid: 1,
    light_strip: 1,
    uwb: 1,
    armor: 1,
    video_transmission: 1,
    capacitor: 1,
    main_controller: 1,
    ...(role === "hero" ? { modular_42mm: achieved(at, changes.assembly) >= 3 ? 1 : 0 } : {}),
  });
  const revivePrice = supplyCost(4, 0, s, level);
  push("RobotRespawnStatus", {
    is_pending_respawn: health === 0,
    total_respawn_progress: health === 0 ? TOTAL_PROGRESS : 0,
    current_respawn_progress: health === 0 ? Math.min(TOTAL_PROGRESS, s - 320) : 0,
    can_pay_for_respawn: health === 0 && revivePrice <= balance(s) - changes.cost,
    can_free_respawn: health === 0 && at >= READY,
    gold_cost_for_respawn: revivePrice,
  });
  push("RobotInjuryStat", {
    total_damage: maxHp - health,
    small_projectile_damage: maxHp - health,
  });
  push("RobotPathPlanInfo", {
    start_pos_x: Math.round(positions[3].x * 2.8),
    start_pos_y: Math.round((100 - positions[3].y) * 1.5),
    offset_x: [14, 26, 42, 53],
    offset_y: [0, 9, 9, 17],
    intention: 2,
    sender_id: 7,
  });
  push("SentryStatusSync", pose);
  push("TechCoreMotionStateSync", coreAt(at, changes.assembly));
  push("DartSelectTargetStatusSync", dartAt(at, changes.dart));
  push("RobotPerformanceSelectionSync", {
    shooter,
    chassis,
    sentry_control: changes.states.RobotPerformanceSelectionSync?.sentry_control ?? 0,
  });
  push("RuneStatusSync", {
    rune_status: s < 180 ? 3 : s % 60 < 20 ? 2 : 1,
    activated_arms: s < 180 ? 5 : 0,
  });
  for (const [topic, data] of Object.entries(changes.states))
    if (
      topic !== "RobotPerformanceSelectionSync" &&
      (topic !== "MapClickInfo" ||
        (changes.markedAt !== undefined && at >= changes.markedAt && at - changes.markedAt < 8000))
    )
      push(topic as DownlinkTopic, data);
  snap.game.events = [...changes.messages, ...TRAINING_EVENTS]
    .filter((e) => e.timestamp <= at)
    .sort((a, b) => b.timestamp - a.timestamp)
    .map((e) => ({ ...e, clock: ROUND_LENGTH / 1000 - Math.floor(e.timestamp / 1000) }));
  // The built-in training fixture has full squad information, unlike a single live feed.
  GROUND.forEach((r) => {
    const { max, limit: heat, level: lv } = profile(r, s, changes);
    const rounds = ammoAt(at, changes, r);
    const robot = snap.game.robots[r];
    if (r !== role) {
      snap.game.robots[r] = {
        ...robot,
        online: true,
        level: lv,
        maxHp: max,
        heatLimit: heat,
        heat: poweredAttack && r === "sentry" ? 0 : Math.floor(heat * 0.34),
        energy: 48,
        ammo: rounds,
      };
      for (const key of ["online", "level", "maxHp", "heatLimit", "heat", "ammo", "energy"])
        snap.seen[r + "." + key] = at;
    }
  });
  return snap;
}
