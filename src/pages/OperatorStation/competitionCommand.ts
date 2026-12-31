import { COMMAND_OPTIONS as choices, validateCommand } from "../../protocol/season27/commands";
import type { UplinkTopic } from "../../protocol/season27/wire";
import { refereeClientId, type SimulatorConfig } from "../../state/live/liveTelemetry";
import { codec27 } from "../../state/live/recording";
import { fieldPacket, numeric, SIDE_NAMES } from "../../state/live/season27Telemetry";
import { supplyCost } from "../../state/live/training";
import type { StationFrame } from "./stationModel";

export type CompetitionPanel = {
  real: boolean;
  armed: boolean;
  reason: string;
  stage: number | null;
  dartSwitch: boolean;
  dartPending?: string | null;
  dartOpenBlock?: string | null;
  mapCooldownMs?: number;
  onDrive: () => void;
  onControl: (topic: UplinkTopic) => void;
  epoch: string;
};

export const DART_ACTIONS = [
  [3, "设置目标"],
  [1, "开启闸门"],
  [0, "关闭闸门"],
  [2, "确认发射"],
] as const;

export function identityLabel(config: SimulatorConfig) {
  return SIDE_NAMES[config.team] + " " + refereeClientId(config) + " 号";
}

export function destination(real: boolean, port: number) {
  return real ? "192.168.12.1:3333" : "127.0.0.1:" + port;
}

export function firstCommand(
  initial: UplinkTopic,
  robot: SimulatorConfig["robot"],
  stage: number | null
): UplinkTopic {
  if (initial !== "CommonCommand") return initial;
  if (stage === 1 && robot !== "hero") return "RobotPerformanceSelectionCommand";
  return robot === "aerial" || robot === "sentry" ? "SentryCtrlCommand" : initial;
}

const roles: Record<UplinkTopic, readonly number[]> = {
  AssemblyCommand: [1],
  RobotPerformanceSelectionCommand: [3, 4, 6, 7],
  CommonCommand: [1, 3, 4],
  RuneActivateCommand: [3, 4],
  DartCommand: [6],
  SentryCtrlCommand: [6, 7],
  MapClickCmd: [1, 3, 4, 6, 7],
  CustomControl: [1, 3, 4, 6, 7],
  KeyboardMouseControl: [1, 3, 4, 6],
};

/** Operator hints and confirmation checks. The native session validates independently. */
export function commandRestriction(
  topic: UplinkTopic,
  frame: StationFrame,
  panel: CompetitionPanel
): string {
  if (!panel.armed) return panel.reason || "请先接管当前机体。";
  const { config, raw, now } = frame;
  if (
    frame.source !== "live" ||
    !frame.available ||
    config.season !== 2027 ||
    config.source !== (panel.real ? "referee" : "simulator") ||
    (panel.real && config.port !== 3333)
  )
    return "当前来源不允许发送比赛指令。";
  const id = Number(refereeClientId(config));
  const robot = fieldPacket(raw, "RobotStaticStatus", now);
  if (numeric(robot, "robot_id") !== id) return "等待连接机体的身份同步。";
  if (
    (topic === "CustomControl" || topic === "KeyboardMouseControl") &&
    (robot?.connection_state !== 1 ||
      robot?.field_state !== 0 ||
      (id % 100 === 6 ? robot?.alive_state === 2 : robot?.alive_state !== 1))
  )
    return "机体状态不完整、离线、未上场或已战亡，请核对机体状态。";
  const game = fieldPacket(raw, "GameStatus", now, 1000);
  if (game?.is_paused === true) return "比赛已暂停。";
  if (numeric(game, "current_stage") !== panel.stage) return "等待比赛阶段同步。";
  if (topic === "RobotPerformanceSelectionCommand") {
    if (panel.stage !== 1) return "仅准备阶段可提交性能配置。";
  } else if (
    topic === "KeyboardMouseControl" &&
    panel.stage === 1 &&
    [1, 3, 4].includes(id % 100) &&
    (numeric(game, "stage_countdown_sec") ?? 0) > 30
  ) {
    return "";
  } else if (panel.stage !== 4 || (numeric(game, "stage_countdown_sec") ?? 0) <= 0) {
    return "此操作仅在比赛进行中可用。";
  }
  if (!roles[topic].includes(id % 100))
    return (
      "当前机体无法使用此操作，可用机位 " +
      roles[topic].map((role) => String(role).padStart(2, "0")).join("、") +
      "。"
    );
  return "";
}

export function performancePayload(robot: SimulatorConfig["robot"], form: Record<string, number>) {
  if (robot === "aerial" || robot === "sentry") return { sentry_control: form.sentry_control };
  if (!form.shooter && !form.chassis) throw new Error("请至少选择一项需要更改的性能。");
  return {
    ...(form.shooter && { shooter: form.shooter }),
    ...(form.chassis && { chassis: form.chassis }),
  };
}

/** Commands are intentionally disjoint. A target update must not accidentally operate the door. */
export function dartPayload(action: number, target: number): Record<string, unknown> {
  switch (action) {
    case 3:
      return { target_id: target };
    case 1:
      return { open: true };
    case 0:
      return { open: false };
    case 2:
      return { target_id: target, launch_confirm: true };
    default:
      throw new Error("飞镖操作无效。");
  }
}

export function mapRecipients(
  config: SimulatorConfig,
  scope: number,
  selected: number
): { is_send_all: number; robot_id: Uint8Array } {
  const bytes = new Uint8Array(7);
  if (config.robot !== "aerial") {
    bytes[0] = Number(refereeClientId(config));
    return { is_send_all: 0, robot_id: bytes };
  }
  if (scope === 0) {
    const offset = config.team === "blue" ? 100 : 0;
    const recipients = [1, 3, 4, 7].filter((id) => selected & (1 << id));
    if (!recipients.length) throw new Error("请至少选择一个己方接收者。");
    bytes.set(recipients.map((id) => id + offset));
  }
  return { is_send_all: scope, robot_id: bytes };
}

const hex = (data: Uint8Array) =>
  Array.from(data, (v) => v.toString(16).toUpperCase().padStart(2, "0")).join(" ");
const option = (items: readonly (readonly [number, string])[], value: unknown) => {
  const label = items.find(([n]) => n === value)?.[1];
  if (!label) throw new Error("操作选项无效。");
  return label + " (" + value + ")";
};

type Payload = Record<string, unknown>;
type Row = [string, string];

export const currentDart = (frame: StationFrame) =>
  fieldPacket(frame.raw, "DartSelectTargetStatusSync", frame.now, 2500);

function describeDart(frame: StationFrame, payload: Payload, rows: Row[], dartSwitch: boolean) {
  const status = currentDart(frame);
  const open = numeric(status, "open");
  const target = numeric(status, "target_id");
  if (payload.open !== undefined && Object.keys(payload).length !== 1)
    throw new Error("闸门开关不能和其他操作合并发送。");
  if (payload.open === false) {
    rows.push(["操作", "关闭闸门"]);
    return;
  }
  if (
    open === undefined ||
    target === undefined ||
    !choices.dartTarget.some(([id]) => id === target)
  )
    throw new Error("请等待飞镖目标与闸门状态同步。");
  if (payload.launch_confirm === true) {
    if (open !== 2 || payload.target_id !== target)
      throw new Error("请确认闸门已完全开启，且选择的目标与当前目标一致。");
    rows.push(["操作", "确认发射"], ["已同步目标", option(choices.dartTarget, target)]);
    return;
  }
  // §5.7.3 lets the commander select a base target once after an outpost hit.
  // Only the native session tracks and consumes that permission for this opening.
  if (
    open === 2 &&
    target === 1 &&
    dartSwitch &&
    [2, 3, 4, 5].includes(Number(payload.target_id)) &&
    Object.keys(payload).length === 1
  ) {
    rows.push(
      ["操作", "前哨站命中后改选目标（本次开门限一次）"],
      ["新目标", option(choices.dartTarget, payload.target_id)]
    );
    return;
  }
  if (open !== 0) throw new Error("请在闸门关闭后再设置目标或开启闸门。");
  if (payload.open === true) {
    rows.push(["操作", "开启闸门"], ["已同步目标", option(choices.dartTarget, target)]);
  } else {
    rows.push(["操作", "仅设置目标"], ["新目标", option(choices.dartTarget, payload.target_id)]);
  }
}

// §5.4.1 uses the remaining match time for remote healing. Spending the
// respawn price, however, must be reviewed against the current reported cost.
export function competitionCost(frame: StationFrame, type: number, amount: number) {
  if (type === 4) return numeric(frame.respawn, "gold_cost_for_respawn");
  if (type !== 6) return supplyCost(type, amount, 0, 1);
  const seconds = numeric(
    fieldPacket(frame.raw, "GameStatus", frame.now, 1000),
    "stage_countdown_sec"
  );
  if (seconds !== undefined && seconds > 0 && seconds <= 420)
    return supplyCost(6, 0, 420 - seconds, 1);
  return undefined;
}

function interventionFee(frame: StationFrame): Row {
  const control = numeric(
    fieldPacket(frame.raw, "RobotPerformanceSelectionSync", frame.now),
    "sentry_control"
  );
  return [
    "干预费用",
    control === 1
      ? "半自动 · 无额外干预费"
      : control === 0
        ? "自动 · 50 金币"
        : "自动模式下另计 50 金币",
  ];
}

const COST = "预计花费";
function describeCommon(frame: StationFrame, p: Payload, rows: Row[]) {
  const t = Number(p.cmd_type);
  const amount = Number(p.param ?? 0);
  const heavy = frame.config.robot === "hero";
  const unit = frame.units.find((u) => u.id === frame.config.robot);
  const dynamic = fieldPacket(frame.raw, "RobotDynamicStatus", frame.now, 1500);
  const respawn = frame.respawn;
  rows.push(["操作", option(choices.common, t)]);
  const estimate = competitionCost(frame, t, amount);
  if (t === 3 || t === 4) {
    if ((unit?.hp ?? 0) > 0 || respawn?.is_pending_respawn === false)
      throw new Error("当前机体未进入待复活状态。");
    if (t === 3 && respawn?.can_free_respawn === false)
      throw new Error("暂不能免费复活，请检查复活读条。");
    if (t === 4 && respawn?.can_pay_for_respawn === false)
      throw new Error("暂不能兑换立即复活，请检查复活状态。");
    if (t === 4 && respawn?.can_free_respawn === true)
      throw new Error("免费复活已就绪，请改选确认复活。");
    if (t === 4 && (respawn?.can_pay_for_respawn !== true || estimate === undefined))
      throw new Error("请等待付费复活权限与金币价格同步。");
  } else {
    if (unit?.hp === 0) throw new Error("请先复活当前机体。");
    if (t === 1 || t === 2) {
      if (heavy !== (t === 2)) throw new Error("发弹量类型与当前机体不匹配。");
      if (amount > (heavy ? 100 : 1000)) throw new Error("本次兑换数量超过整队单局上限。");
      rows.push(["兑换数量", amount + " 发"]);
    }
    if (t === 5 && dynamic?.can_remote_ammo === false) throw new Error("当前不可远程兑换发弹量。");
    if (t === 6 && dynamic?.can_remote_heal === false) throw new Error("当前不可远程兑换血量。");
    if (t === 5) rows.push(["远程兑换", heavy ? "42 mm · 10 发" : "17 mm · 100 发"]);
  }
  if (estimate !== undefined && frame.economy !== undefined && estimate > frame.economy)
    throw new Error("当前金币不足。");
  rows.push([
    COST,
    estimate === undefined
      ? "以裁判系统结算为准"
      : estimate + " 金币" + (t === 6 ? "，每 3 秒涨 1 金币" : ""),
  ]);
}

function describeMap(frame: StationFrame, p: Payload, rows: Row[], calibrated: boolean) {
  const ids = Array.from(p.robot_id as Uint8Array).filter(Boolean);
  const config = frame.config,
    offset = config.team === "blue" ? 100 : 0;
  if (ids.some((id) => id < offset || id >= offset + 100))
    throw new Error("不能向对方机体发送地图标记。");
  if (config.robot !== "aerial" && (ids.length !== 1 || ids[0] !== Number(refereeClientId(config))))
    throw new Error("当前机位仅可向本机发送地图标记。");
  rows.push([
    "接收范围",
    ids.length ? "己方 " + ids.join(" / ") + " 号" : option(choices.mapScope, p.is_send_all),
  ]);
  if (p.is_send_all === 2 || ids.includes(offset + 7)) rows.push(interventionFee(frame));
  rows.push([
    "标记",
    option(choices.mapMark, p.mode) +
      (p.mode === 4 ? " · " + String.fromCharCode(Number(p.ascii)) : ""),
  ]);
  if (p.type === 1) {
    if (
      config.mapWidth !== 28 ||
      config.mapHeight !== 15 ||
      Number(p.map_x) > 28 ||
      Number(p.map_y) > 15
    )
      throw new Error("比赛地图需使用 28 m × 15 m 标准场地范围。");
    rows.push(
      ["场地坐标", "X " + p.map_x + " m · Y " + p.map_y + " m"],
      ["地图标定", calibrated ? "已应用本机标定" : "未标定，请确认点位"]
    );
  } else {
    if (Math.floor(Number(p.enemy_id) / 100) === offset / 100)
      throw new Error("标记对象必须为对方机器人。");
    rows.push(["标记对象", "对方 " + p.enemy_id + " 号"]);
  }
}

export interface CommandReview {
  /** Local precondition, never an extra Protobuf field in an open-only command. */
  expectedDartTarget?: number;
  binding: string;
  rows: Row[];
  bytes: number;
  launch: boolean;
}

/** Only values affecting the command bind its confirmation. Live packet counters and the
 * running match clock must not invalidate a decision every 200 ms. */
export function reviewCommand(
  topic: UplinkTopic,
  payload: Payload,
  frame: StationFrame,
  panel: CompetitionPanel,
  sessionId: number,
  connectionId: string | null,
  calibrated: boolean
): CommandReview {
  const reason = commandRestriction(topic, frame, panel);
  if (reason || !connectionId) throw new Error(reason || "当前连接不可用。");
  validateCommand(topic, payload);
  const rows: Row[] = [];
  const role = frame.config.robot;
  switch (topic) {
    case "CommonCommand":
      describeCommon(frame, payload, rows);
      break;
    case "MapClickCmd":
      describeMap(frame, payload, rows, calibrated);
      break;
    case "DartCommand":
      if (panel.dartPending && payload.open !== false) throw new Error(panel.dartPending);
      if (panel.dartOpenBlock && payload.open === true) throw new Error(panel.dartOpenBlock);
      describeDart(frame, payload, rows, panel.dartSwitch);
      break;
    case "SentryCtrlCommand": {
      rows.push(
        ["哨兵指令", option(choices.sentryCommand, payload.command_id)],
        interventionFee(frame)
      );
      break;
    }
    case "AssemblyCommand": {
      const max = numeric(frame.core, "maximum_difficulty_level");
      if (payload.operation !== 2 && max !== undefined && Number(payload.difficulty) > max)
        throw new Error("当前装配难度不可用。");
      // RMUC 2027 §5.4.3. The opposing state is meaningful only after
      // level four unlocks. Existing confirmation and cancellation stay independent.
      if (payload.operation === 0 && max === 4) {
        const occupied = numeric(frame.core, "enemy_core_status");
        if (occupied === 2) throw new Error("对方正在四级装配，暂不能开始装配。");
        if (occupied === 1 && payload.difficulty === 4)
          throw new Error("对方正在装配，暂不能选择四级难度。");
      }
      rows.push(["装配操作", option(choices.assembly, payload.operation)]);
      if (payload.difficulty !== undefined)
        rows.push(["难度", option(choices.difficulty, payload.difficulty)]);
      break;
    }
    case "RobotPerformanceSelectionCommand":
      if (role === "aerial" || role === "sentry") {
        if (payload.shooter !== undefined || payload.chassis !== undefined)
          throw new Error("该机位只可选择哨兵控制方式。");
        rows.push(["哨兵控制", option(choices.sentryControl, payload.sentry_control)]);
      } else {
        if (payload.sentry_control !== undefined) throw new Error("步兵机位不可设置哨兵控制方式。");
        if (payload.shooter !== undefined)
          rows.push(["发射机构", option(choices.shooter, payload.shooter)]);
        if (payload.chassis !== undefined)
          rows.push(["底盘", option(choices.chassis, payload.chassis)]);
      }
      break;
    case "CustomControl":
      if (!(payload.data instanceof Uint8Array) || !payload.data.byteLength)
        throw new Error("请输入 1 至 60 字节的自定义数据。");
      rows.push(["自定义数据", payload.data.byteLength + " 字节"], ["十六进制", hex(payload.data)]);
      break;
    case "RuneActivateCommand":
      if (frame.rune && frame.rune.rune_status !== undefined && frame.rune.rune_status !== 1)
        throw new Error("能量机关正在激活或已激活。");
      rows.push(["能量机关", "请求激活 (1)"]);
      break;
    case "KeyboardMouseControl":
      throw new Error("请返回作战视图启动键鼠。");
  }
  const bytes = codec27.encode(topic, payload);
  const binding = JSON.stringify([
    panel.real,
    panel.epoch,
    panel.stage,
    sessionId,
    connectionId,
    frame.raw.field?.roundId,
    frame.config.port,
    refereeClientId(frame.config),
    topic,
    hex(bytes),
    // Remote healing gets dearer with the clock, by three coins at most before a review expires.
    // Whether the team can pay is checked again on every review.
    topic === "CommonCommand" && payload.cmd_type === 6
      ? rows.filter(([name]) => name !== COST)
      : rows,
    topic === "DartCommand" && [frame.dart?.target_id, frame.dart?.open, panel.dartSwitch],
    topic === "AssemblyCommand" &&
      payload.operation !== 2 && [
        frame.core?.basic_state,
        frame.core?.putin_state,
        frame.core?.move_state,
        frame.core?.rotate_state,
        frame.core?.maximum_difficulty_level,
        frame.core?.maximum_difficulty_level === 4 && frame.core?.enemy_core_status,
      ],
    topic === "RuneActivateCommand" && frame.rune?.rune_status,
  ]);
  return {
    binding,
    rows,
    bytes: bytes.length,
    expectedDartTarget:
      topic === "DartCommand" && payload.open === true
        ? numeric(currentDart(frame), "target_id")
        : undefined,
    launch: topic === "DartCommand" && payload.launch_confirm === true,
  };
}
