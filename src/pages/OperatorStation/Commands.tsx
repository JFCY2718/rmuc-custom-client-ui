import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Bot,
  Box,
  Check,
  ChevronRight,
  CircleDot,
  CircuitBoard,
  Coins,
  Flag,
  Keyboard,
  Orbit,
  Radio,
  Send,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";
import { COMMAND_OPTIONS as choices, validateCommand } from "../../protocol/season27/commands";
import { createKeyboardCapture, type KeyboardCaptureState } from "../../protocol/season27/keyboard";
import type { UplinkTopic } from "../../protocol/season27/wire";
import { codec27 } from "../../state/live/recording";
import { supplyCost, type TrainingChanges } from "../../state/live/training";
import { dartHint, postureHint, logisticsAt } from "../../state/live/trainingMechanics";
import { useLiveView } from "../../state/live/pacedStore";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import {
  DART_TARGETS,
  GROUND,
  fieldPacket,
  numeric,
  type MapPoint,
} from "../../state/live/season27Telemetry";
import { asFrame, assemblyStatus, display, type StationFrame, type Unit } from "./stationModel";
import {
  commandRestriction,
  competitionCost,
  currentDart,
  type CommandReview,
  type CompetitionPanel,
  DART_ACTIONS,
  dartPayload,
  destination,
  firstCommand,
  identityLabel,
  mapRecipients,
  performancePayload,
  reviewCommand,
} from "./competitionCommand";
import "./competitionCommand.css";

const noHistory = () => undefined;
const noListener = () => () => {};
const groups = [
  ["CommonCommand", "补给与复活", Coins],
  ["SentryCtrlCommand", "哨兵控制", Bot],
  ["MapClickCmd", "地图标记", Flag],
  ["RobotPerformanceSelectionCommand", "性能配置", SlidersHorizontal],
  ["AssemblyCommand", "重装装配", Box],
  ["RuneActivateCommand", "能量机关", Orbit],
  ["DartCommand", "飞镖控制", CircleDot],
  ["KeyboardMouseControl", "键鼠输入", Keyboard],
  ["CustomControl", "自定义数据", CircuitBoard],
] as const;
type Sender = (
  topic: UplinkTopic,
  data: Record<string, unknown>,
  expectedDartTarget?: number
) => Promise<void>;
function Capture({ connected, send }: { connected: boolean; send: Sender }) {
  const input = useRef<HTMLDivElement>(null);
  const model = useRef<ReturnType<typeof createKeyboardCapture> | null>(null);
  const [info, setInfo] = useState<KeyboardCaptureState>();
  const [sample, setSample] = useState("");
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    let active = true;
    let lastRender = -Infinity;
    const ctl = createKeyboardCapture({
      send: async (topic, data) => {
        const neutral =
          !data.keyboard_value &&
          !data.mouse_x &&
          !data.mouse_y &&
          !data.mouse_z &&
          !data.left_button_down &&
          !data.right_button_down &&
          !data.mid_button_down;
        if (
          active &&
          (performance.now() - lastRender >= 75 || (neutral && !model.current?.getState().active))
        ) {
          lastRender = performance.now();
          const bytes = codec27.encode(topic, data);
          setSample(
            "0x" +
              Number(data.keyboard_value).toString(16).toUpperCase().padStart(4, "0") +
              " Δ " +
              data.mouse_x +
              " / " +
              data.mouse_y +
              " " +
              bytes.byteLength +
              " B"
          );
        }
        await send(topic, data);
      },
      onState: (next) => {
        if (active) setInfo(next);
      },
    });
    model.current = ctl;
    ctl.attach(el);
    return () => {
      active = false;
      ctl.dispose();
      model.current = null;
    };
  }, [send]);
  useEffect(() => {
    model.current?.setConnected(connected);
  }, [connected]);
  return (
    <div className="input-check">
      <p>启动后在采集区内操作。按 Esc、移出区域或切换窗口立即停止采集，并尝试发送归零帧。</p>
      <div
        ref={input}
        tabIndex={0}
        className={"input-zone" + (info?.active ? " active" : "")}
        aria-label="键鼠采集区"
      >
        <Keyboard />
        <b>
          {info?.active
            ? info.heldKeys.map((key) => key.replace("Key", "")).join(" + ") || "按键测试中"
            : "键鼠采集区"}
        </b>
        <code>{sample || "W A S D · 鼠标与滚轮"}</code>
      </div>
      <button
        className="primary-action"
        disabled={!info?.active && !info?.ready}
        onClick={() => (info?.active ? model.current?.stop() : model.current?.start())}
      >
        {info?.active ? "停止采集" : "启动键鼠采集"}
      </button>
      <p role="status">
        {info?.reason} {info?.error}
      </p>
    </div>
  );
}
const previewKeyboard = async (topic: UplinkTopic, d: Record<string, unknown>) => {
  validateCommand(topic, d);
};

const REVIEW_TIME = 8000;
const REVIEW_DELAY = 450;
type PendingReview = CommandReview & { at: number };

/** Kept separate from the first button so the activation that opens the review cannot submit it. */
function Review({
  review,
  real,
  target,
  topic,
  onCancel,
  onConfirm,
}: {
  review: PendingReview;
  real: boolean;
  target: string;
  topic: UplinkTopic;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [seconds, setSeconds] = useState(REVIEW_TIME / 1000);
  const [checked, setChecked] = useState(false);
  const used = useRef(false);
  useEffect(() => {
    card.current?.scrollIntoView?.({ block: "nearest" });
    const allowed = setTimeout(() => setEnabled(true), REVIEW_DELAY);
    const countdown = setInterval(
      () =>
        setSeconds(Math.max(0, Math.ceil((review.at + REVIEW_TIME - performance.now()) / 1000))),
      1000
    );
    const timeout = setTimeout(onCancel, Math.max(0, review.at + REVIEW_TIME - performance.now()));
    const cancel = () => {
      used.current = true;
      onCancel();
    };
    window.addEventListener("blur", cancel);
    window.addEventListener("pagehide", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      clearTimeout(allowed);
      clearInterval(countdown);
      clearTimeout(timeout);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("pagehide", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [onCancel, review.at]);
  return (
    <div className="competition-review" ref={card} role="group" aria-label="指令核对">
      <div className="review-title">
        <ShieldAlert />
        <b>{target}</b>
        <span>{seconds} 秒内有效</span>
      </div>
      <dl>
        {review.rows.map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <code>
        {topic} · {review.bytes} B
      </code>
      {review.launch && (
        <label className="review-consent">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
          />
          已核对闸门与飞镖目标
        </label>
      )}
      <div className="inline-actions">
        <button className="small-button" onClick={onCancel}>
          取消
        </button>
        <button
          className="primary-action"
          disabled={!enabled || (review.launch && !checked)}
          onKeyDown={(event) => {
            if (event.repeat) event.preventDefault();
          }}
          onClick={(event) => {
            const age = performance.now() - review.at;
            if (
              event.detail > 1 ||
              used.current ||
              age < REVIEW_DELAY ||
              (review.launch && !checked)
            )
              return;
            used.current = true;
            if (age >= REVIEW_TIME || document.visibilityState !== "visible") onCancel();
            else onConfirm();
          }}
        >
          <Check />
          {real ? "确认发送至实机" : "确认发送至本机"}
        </button>
      </div>
    </div>
  );
}

export function Commands({
  frame,
  unit,
  waypoint,
  initial,
  onTraining,
  onMap,
  calibrated,
  drill,
  competition,
}: {
  competition?: CompetitionPanel;
  drill?: { changes: TrainingChanges; paused: boolean; toggle: () => void };
  calibrated: boolean;
  frame: StationFrame;
  unit: Unit;
  waypoint: MapPoint | null;
  initial: UplinkTopic;
  onTraining: Sender;
  onMap: () => void;
}) {
  const live = useLiveView();
  const receipts = useSyncExternalStore(
    live.control?.subscribe ?? noListener,
    live.control?.history ?? noHistory
  );
  const local = frame.source === "demo";
  const [topic, setTopic] = useState<UplinkTopic>(() =>
    competition ? firstCommand(initial, frame.config.robot, competition.stage) : initial
  );
  // A deferred neutral frame must remain bound to the session that started capture.
  const { sessionId, connectionId } = live;
  const sendBound = useCallback<Sender>(
    async (topic, data, ...preconditions) => {
      const current = useSimulatorStore.getState();
      if (current.sessionId !== sessionId || current.connectionId !== connectionId)
        throw new Error("会话已切换，请重新开启采集");
      await current.send27(topic, data, ...preconditions);
    },
    [sessionId, connectionId]
  );
  const target = local ? unit : (frame.units.find((u) => u.id === frame.config.robot) ?? unit);
  const respawn = target.hp === 0 || (!!competition && frame.respawn?.is_pending_respawn === true);
  const freeReady = frame.respawn?.can_free_respawn;
  const paidReady = frame.respawn?.can_pay_for_respawn;
  const price = numeric(frame.respawn, "gold_cost_for_respawn");
  const initialRespawn =
    competition && (freeReady !== false || paidReady !== true || price === undefined) ? 3 : 4;
  const core = assemblyStatus(frame.core);
  const dartStatus = competition ? currentDart(frame) : frame.dart;
  const selection = competition
    ? fieldPacket(frame.raw, "RobotPerformanceSelectionSync", frame.now)
    : undefined;
  const syncedControl = numeric(selection, "sentry_control");
  const [preparedAt, setPreparedAt] = useState(0);
  const [form, setForm] = useState<Record<string, number>>({
    command_id: 8,
    cmd_type: respawn ? initialRespawn : target.id === "hero" ? 2 : 1,
    param: target.id === "hero" ? 1 : 10,
    operation: 0,
    difficulty: 1,
    shooter: competition ? 0 : 2,
    chassis: competition ? 0 : 1,
    sentry_control: syncedControl === 1 ? 1 : 0,
    target_id: competition ? (numeric(dartStatus, "target_id") ?? 1) : 1,
    door: competition ? 3 : 0,
    mode: 2,
    type: 1,
    is_send_all: competition ? 0 : 2,
    recipients: 1 << 7,
    recipient: 7,
    enemy_id: 3,
    ascii: 67,
  });
  const [hex, setHex] = useState(competition ? "" : "27 01 00");
  const [confirm, setConfirm] = useState(false);
  const [review, setReview] = useState<PendingReview | null>(null);
  const clearReview = useCallback(() => setReview(null), []);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(0);
  const teamStart = frame.config.team === "blue" ? 100 : 0;
  const [time, setTime] = useState(0);
  const activeGroup = groups.find((c) => c[0] === topic)!;
  const restriction =
    (competition ? commandRestriction(topic, frame, competition) : "") ||
    (!local && topic === "SentryCtrlCommand" && live.sentryUncertain(form.command_id)
      ? "该哨兵指令上次执行结果未知。请先核对实际状态，手动重连前不可重复发送。"
      : "");
  const ready = competition
    ? live.enabled &&
      live.status === "connected" &&
      !live.busy &&
      !!live.connectionId &&
      !restriction
    : local ||
      (!restriction &&
        live.enabled &&
        live.status === "connected" &&
        live.config.source === "simulator" &&
        !live.busy &&
        frame.available &&
        frame.raw.field?.identityMismatch === undefined);
  const bill = competition
    ? competitionCost(frame, form.cmd_type, form.param)
    : local
      ? supplyCost(form.cmd_type, form.param, Math.floor(frame.now / 1000), target.level ?? 1)
      : form.cmd_type === 4
        ? numeric(frame.respawn, "gold_cost_for_respawn")
        : form.cmd_type === 6
          ? undefined
          : supplyCost(form.cmd_type, form.param, 0, 1);
  const estimate = typeof bill === "number" && Number.isFinite(bill) ? bill : undefined;
  const mapX = waypoint ? +((waypoint.x / 100) * frame.config.mapWidth).toFixed(2) : undefined;
  const mapY = waypoint ? +((1 - waypoint.y / 100) * frame.config.mapHeight).toFixed(2) : undefined;
  const change = (key: string, v: number) => {
    setForm((prev) => ({
      ...prev,
      [key]: v,
      ...(key === "cmd_type" ? { param: v === 1 ? 10 : 1 } : {}),
    }));
    setConfirm(false);
    clearReview();
    setError("");
  };
  const select = (name: string, key: string, opts: readonly (readonly [number, string])[]) => (
    <label>
      {name}
      <select
        aria-label={name}
        value={form[key]}
        disabled={busy}
        onChange={(e) => change(key, Number(e.target.value))}
      >
        {opts.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
  const options = frame.units
    .filter((r) => GROUND.includes(r.id))
    .map((r) => [Number(r.number), r.number + " " + r.name] as const);
  const commander = frame.config.robot === "aerial";
  const destinationLabel = competition
    ? identityLabel(frame.config) +
      " · " +
      target.name +
      " · " +
      destination(competition.real, frame.config.port)
    : "";
  const pose = drill && postureHint(frame.now, drill.changes.pose);
  const dart = drill && dartHint(frame.now, drill.changes.dart);
  const activeAssembly = drill?.changes.assembly?.active;
  const automatic = drill?.changes.states.RobotPerformanceSelectionSync?.sentry_control !== 1;
  const fields = () => {
    switch (topic) {
      case "SentryCtrlCommand":
        return (
          <>
            {select("哨兵指令", "command_id", choices.sentryCommand)}
            <p>
              当前姿态{" "}
              {["—", "进攻", "防御", "移动"][numeric(frame.sentry, "posture_id") ?? 0] ?? "—"}
              {frame.sentry?.is_powered === true
                ? " · 强化"
                : frame.sentry?.is_weakened === true
                  ? " · 弱化"
                  : ""}
            </p>
            {pose && (
              <div className="drill-info">
                <b>{pose.cooldown ? "切换冷却 " + pose.cooldown + " s" : "可切换姿态"}</b>
                <span>
                  强化剩余 · 进攻 {pose.limits[0]} s · 防御 {pose.limits[1]} s · 移动{" "}
                  {pose.limits[2]} s
                </span>
                <span>
                  {automatic ? "自动哨兵 · 每次干预另计 50 金币" : "半自动哨兵 · 无额外干预费"} ·
                  队伍 {display(frame.economy)} 金币
                </span>
              </div>
            )}
          </>
        );
      case "CommonCommand":
        return (
          <>
            {select(
              "操作类型",
              "cmd_type",
              competition
                ? choices.common.filter(([id]) => id !== (target.id === "hero" ? 1 : 2))
                : choices.common
            )}
            {form.cmd_type <= 2 && (
              <label>
                兑换数量（发）
                <input
                  type="number"
                  min={form.cmd_type === 1 ? 10 : 1}
                  step={form.cmd_type === 1 ? 10 : 1}
                  max={competition ? (form.cmd_type === 1 ? 1000 : 100) : undefined}
                  disabled={busy}
                  value={form.param || ""}
                  onChange={(e) => change("param", Number(e.target.value))}
                />
              </label>
            )}
            <p>
              队伍经济 {display(frame.economy)} 金币
              {estimate !== undefined ? " · 预计消耗 " + estimate + " 金币" : ""}
            </p>
            {(form.cmd_type === 5 || form.cmd_type === 6) && <p>远程补给在确认后 6 秒生效。</p>}
            {drill && (respawn || form.cmd_type === 6) && (
              <p>
                基地后勤系数 {logisticsAt(frame.now).toFixed(3)}
                {form.cmd_type === 6
                  ? " · 预计回复上限的 " + (60 * logisticsAt(frame.now)).toFixed(1) + "%"
                  : ""}
              </p>
            )}
            {respawn && (
              <p>
                复活读条 {display(numeric(frame.respawn, "current_respawn_progress"))} /{" "}
                {display(numeric(frame.respawn, "total_respawn_progress"))}
              </p>
            )}
            {competition && respawn && (
              <p role="status">
                免费复活 {freeReady === true ? "已就绪" : freeReady === false ? "读条中" : "待同步"}
                {" · "}立即复活{" "}
                {paidReady === true
                  ? display(price) + " 金币"
                  : paidReady === false
                    ? "不可用"
                    : "待同步"}
                {freeReady === true && form.cmd_type === 4 ? "，请改选确认复活" : ""}
              </p>
            )}
          </>
        );
      case "MapClickCmd":
        return (
          <>
            <div className="settings-grid">
              {select("标记类型", "mode", choices.mapMark)}
              {select("标记模式", "type", choices.mapType)}
              {(!competition || commander) && select("发送范围", "is_send_all", choices.mapScope)}
              {!competition && form.is_send_all === 0 && select("接收者", "recipient", options)}
              {form.mode === 4 &&
                select(
                  "自定义字母",
                  "ascii",
                  Array.from(
                    "CDEFGHIJKLNOQRSTUVWXYZ",
                    (char) => [char.charCodeAt(0), char] as const
                  )
                )}
              {form.type === 2 && select("对方机器人", "enemy_id", options)}
            </div>
            {competition && commander && form.is_send_all === 0 && (
              <div className="competition-recipients" role="group" aria-label="己方接收者">
                {options.map(([n, label]) => (
                  <button
                    className="small-button"
                    key={n}
                    aria-pressed={!!(form.recipients & (1 << n))}
                    disabled={busy}
                    onClick={() => change("recipients", form.recipients ^ (1 << n))}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {competition && !commander && <p>仅发送至当前机体 · {identityLabel(frame.config)}</p>}
            {form.type === 1 && (
              <p>
                {waypoint
                  ? "地图坐标 " + mapX + " , " + mapY + " m"
                  : "请先在战术地图放置本地标记。"}{" "}
                <button onClick={onMap} className="text-action">
                  前往地图
                  <ChevronRight />
                </button>
              </p>
            )}
            <p>
              {calibrated ? "已应用本机标定，请实地复核。" : "地图坐标尚未实地标定。"}
              操作手两次发送间隔至少 3 秒。
            </p>
          </>
        );
      case "AssemblyCommand":
        return (
          <>
            {select("操作", "operation", choices.assembly)}
            {form.operation !== 2 && select("装配难度", "difficulty", choices.difficulty)}
            <p>当前最高可选难度 {display(core.level)}</p>
            {competition && (
              <div className="drill-info" role="status">
                <b>
                  科技核心 · {core.position}
                  {core.level === 4 ? "　对方 · " + core.opponent : ""}
                </b>
                <span>
                  {core.progress
                    .map(
                      ({ name, value }) =>
                        name + (value === 1 ? " ✓" : value === 0 ? " 未完成" : " —")
                    )
                    .join("　")}
                </span>
                {(core.all !== undefined || core.step !== undefined) && (
                  <span>
                    总剩余 {display(core.all)} · 步骤剩余 {display(core.step)}
                  </span>
                )}
              </div>
            )}
            {drill && (
              <div className="drill-info">
                <b>
                  {activeAssembly && frame.core?.basic_state !== 1
                    ? "第 " +
                      activeAssembly.level +
                      " 级 · " +
                      (frame.core?.rotate_state
                        ? "可确认装配"
                        : "就绪倒计时 " +
                          Math.max(
                            0,
                            Math.ceil((activeAssembly.start + 14000 - frame.now) / 1000)
                          ) +
                          " s")
                    : "先开始兑换，再确认同级装配"}
                </b>
                <span>演练自动模拟到位、放入、平移和旋转。四级装配到位后限时 45 秒。</span>
                {frame.core?.remain_time_all !== undefined && (
                  <span>本次剩余 {display(numeric(frame.core, "remain_time_all"))} s</span>
                )}
              </div>
            )}
          </>
        );
      case "RobotPerformanceSelectionCommand":
        if (competition)
          return commander || frame.config.robot === "sentry" ? (
            <>
              {select("哨兵控制方式", "sentry_control", choices.sentryControl)}
              <p>
                当前回传 · {choices.sentryControl.find(([id]) => id === syncedControl)?.[1] ?? "—"}
                。请在准备阶段结束前选择。自动哨兵每次人工干预需额外消耗 50 金币。
              </p>
            </>
          ) : (
            <>
              {select("发射机构", "shooter", [[0, "保持原值"], ...choices.shooter])}
              {select("底盘类型", "chassis", [[0, "保持原值"], ...choices.chassis])}
              <p>
                当前回传 · 发射机构{" "}
                {choices.shooter.find(([id]) => id === selection?.shooter)?.[1] ?? "—"} · 底盘{" "}
                {choices.chassis.find(([id]) => id === selection?.chassis)?.[1] ?? "—"}
              </p>
              <p>仅提交已选择的项目。比赛开始后，本局不可更换性能体系。</p>
            </>
          );
        return (
          <>
            {select("发射机构", "shooter", choices.shooter)}
            {select("底盘类型", "chassis", choices.chassis)}
            {select("哨兵控制方式", "sentry_control", choices.sentryControl)}
            <p>步兵性能与哨兵控制方式在赛前选择。此处可独立联调协议字段。</p>
          </>
        );
      case "RuneActivateCommand":
        return (
          <p>
            当前状态{" "}
            {["—", "未激活", "正在激活", "已激活"][numeric(frame.rune, "rune_status") ?? 0] ?? "—"}
            <br />
            发起一次能量机关激活请求。
          </p>
        );
      case "DartCommand":
        if (competition)
          return (
            <>
              <div className="settings-grid">
                {select("操作", "door", DART_ACTIONS)}
                {(form.door === 3 || form.door === 2) &&
                  select("飞镖目标", "target_id", choices.dartTarget)}
              </div>
              <div className="drill-info">
                <b>
                  闸门 {["已关闭", "开启中", "已开启"][numeric(dartStatus, "open") ?? -1] ?? "—"}
                </b>
                <span>
                  已同步目标 · {DART_TARGETS[numeric(dartStatus, "target_id") ?? -1] || "—"}
                </span>
              </div>
              {competition.dartPending && form.door !== 0 ? (
                <p role="status">{competition.dartPending}</p>
              ) : form.door === 1 && competition.dartOpenBlock ? (
                <p role="status">{competition.dartOpenBlock}</p>
              ) : competition.dartSwitch && dartStatus?.open === 2 && dartStatus.target_id === 1 ? (
                <p>己方已命中前哨站。本次开门可改选一次基地目标，请选择“设置目标”并手动确认。</p>
              ) : (
                <p>关门时先设置目标，核实回传后单独开门。完全开启且目标一致后才能确认发射。</p>
              )}
            </>
          );
        return (
          <>
            {select("飞镖目标", "target_id", choices.dartTarget)}
            {select("操作", "door", [
              [0, "关闭闸门"],
              [1, "开启闸门"],
              [2, "确认发射演练"],
            ])}
            <p>
              闸门 {["已关闭", "开启中", "已开启"][numeric(frame.dart, "open") ?? -1] ?? "—"} ·
              仅供本地演练
            </p>
            {dart && (
              <div className="drill-info">
                <b>
                  飞镖剩余 {dart.remaining} / 4 · 开门机会 {dart.available}
                </b>
                <span>
                  {dart.seconds
                    ? (frame.dart?.open === 1 ? "开启还需 " : "关闭倒计时 ") + dart.seconds + " s"
                    : dart.cooldown
                      ? "冷却还需 " + dart.cooldown + " s"
                      : "第 30 秒和第 4 分钟各增加一次开门机会"}
                </span>
              </div>
            )}
          </>
        );
      case "CustomControl":
        return (
          <>
            <label>
              十六进制字节
              <textarea
                value={hex}
                maxLength={200}
                disabled={busy}
                spellCheck={false}
                onChange={(e) => {
                  setHex(e.target.value);
                  clearReview();
                  setError("");
                  setConfirm(false);
                }}
              />
            </label>
            <p>以空格分隔，例如 27 01 00。最多 60 字节。接收端自行定义字节含义。</p>
          </>
        );
      case "KeyboardMouseControl":
        if (competition)
          return (
            <>
              <p>
                请先在官方选手端选择自定义终端作为唯一键鼠来源，再返回作战视图手动启动。按 Esc
                或切换窗口可停止采集。
              </p>
              <button className="small-button" onClick={competition.onDrive}>
                <Keyboard />
                返回作战视图
              </button>
            </>
          );
        return (
          <Capture
            key={sessionId + "-" + connectionId}
            connected={ready}
            send={local ? previewKeyboard : sendBound}
          />
        );
    }
  };
  const build = (): Record<string, unknown> => {
    const f = form;
    switch (topic) {
      case "SentryCtrlCommand":
        return { command_id: f.command_id };
      case "CommonCommand": {
        if (estimate !== undefined && frame.economy !== undefined && estimate > frame.economy)
          throw new Error("当前金币不足");
        return { cmd_type: f.cmd_type, param: f.cmd_type <= 2 ? f.param : 0 };
      }
      case "MapClickCmd": {
        if (f.type === 1 && !waypoint) throw new Error("尚未选择地图标记");
        const clients = new Uint8Array(7);
        if (!f.is_send_all) clients[0] = teamStart + f.recipient;
        return {
          ...(competition
            ? mapRecipients(frame.config, f.is_send_all, f.recipients)
            : { is_send_all: f.is_send_all, robot_id: clients }),
          mode: f.mode,
          type: f.type,
          ascii: f.mode === 4 ? f.ascii : 0,
          enemy_id: f.type === 2 ? 100 - teamStart + f.enemy_id : 0,
          map_x: f.type === 1 ? mapX : 0,
          map_y: f.type === 1 ? mapY : 0,
        };
      }
      case "AssemblyCommand": {
        const max = numeric(frame.core, "maximum_difficulty_level");
        if (f.operation !== 2 && max !== undefined && f.difficulty > max)
          throw new Error("超出当前可选装配难度");
        return competition && f.operation === 2
          ? { operation: 2 }
          : { operation: f.operation, difficulty: f.difficulty };
      }
      case "RobotPerformanceSelectionCommand":
        if (competition) return performancePayload(frame.config.robot, f);
        return { shooter: f.shooter, chassis: f.chassis, sentry_control: f.sentry_control };
      case "RuneActivateCommand":
        return { activate: 1 };
      case "DartCommand": {
        if (competition) return dartPayload(f.door, f.target_id);
        if (f.door === 2 && frame.dart?.open !== 2) throw new Error("请先开启闸门并等待状态同步");
        return { target_id: f.target_id, open: f.door !== 0, launch_confirm: f.door === 2 };
      }
      case "CustomControl": {
        const bytes = hex.trim().split(/\s+/);
        if (bytes.some((v) => !/^([a-f\d]{2})$/i.test(v)))
          throw new Error("请按两位十六进制字节输入");
        return { data: Uint8Array.from(bytes, (s) => Number.parseInt(s, 16)) };
      }
      default:
        throw new Error("键鼠需手动启动");
    }
  };
  const pending = topic === "SentryCtrlCommand" && live.commands.some((c) => c.pending) && !local;
  const remaining = Math.max(limit, Math.ceil((competition?.mapCooldownMs ?? 0) / 1000));
  const waiting = topic === "MapClickCmd" && remaining > 0;
  // Drop an old review as soon as the destination, permissions or decisive telemetry change.
  // The submit handler rechecks against the newest store snapshot, even between React renders.
  const matchesReview = (stored: PendingReview) => {
    if (!competition || !ready || pending || waiting) return false;
    try {
      return (
        stored.binding ===
        reviewCommand(topic, build(), frame, competition, sessionId, connectionId, calibrated)
          .binding
      );
    } catch {
      return false;
    }
  };
  if (review && !matchesReview(review)) {
    setReview(null);
    setError("状态或连接已变化，请重新核对指令。");
  }
  const submit = async (approval?: PendingReview) => {
    if (busy || pending || waiting || !ready) return;
    setError("");
    try {
      const payload = build();
      let bytes: number;
      if (competition) {
        const latest = useSimulatorStore.getState();
        if (
          latest.connectionId !== connectionId ||
          latest.sessionId !== sessionId ||
          latest.status !== "connected" ||
          !latest.enabled ||
          latest.busy
        )
          throw new Error("连接已变化，请重新核对。");
        const current = asFrame(
          latest.telemetry,
          latest.config,
          Math.max(Date.now(), latest.telemetry.game.updatedAt),
          "live"
        );
        const next = reviewCommand(
          topic,
          payload,
          current,
          competition,
          sessionId,
          connectionId,
          calibrated
        );
        if (!approval) {
          setReview({ ...next, at: performance.now() });
          return;
        }
        if (
          approval !== review ||
          approval.binding !== next.binding ||
          performance.now() - approval.at >= REVIEW_TIME
        )
          throw new Error("指令已失效，请重新核对。");
        bytes = next.bytes;
        clearReview();
      } else {
        if (approval) throw new Error("控制模式已切换。");
        validateCommand(topic, payload);
        bytes = codec27.encode(topic, payload).length;
        if (!confirm) {
          setConfirm(true);
          setPreparedAt(estimate ?? 0);
          return;
        }
        const drift = build().cmd_type === 6 ? 3 : 0;
        if (topic === "CommonCommand" && estimate !== undefined && estimate > preparedAt + drift)
          throw new Error("费用已变化，请重新核对");
      }
      setBusy(true);
      if (local && !competition) await onTraining(topic, payload);
      else if (approval?.expectedDartTarget !== undefined)
        await sendBound(topic, payload, approval.expectedDartTarget);
      else await sendBound(topic, payload);
      if (topic === "MapClickCmd" && !local) {
        setLimit(3);
        setTime(performance.now());
      }
      const msg =
        (competition
          ? (competition.real ? "已提交实机指令" : "已提交本机指令") +
            " · " +
            identityLabel(frame.config)
          : local
            ? "已完成本地演练"
            : "已提交本机模拟器") +
        " · " +
        activeGroup[1] +
        " · " +
        bytes +
        " B";
      const summary = approval && topic !== "CustomControl" ? " · " + approval.rows[0][1] : "";
      if (!competition || !live.control) setLog((prev) => [msg + summary, ...prev].slice(0, 10));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (approval) clearReview();
      if (confirm) setConfirm(false);
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!time) return;
    const timer = setInterval(() => {
      const left = 3 - Math.floor((performance.now() - time) / 1000);
      setLimit(Math.max(0, left));
      if (left <= 0) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
  }, [time]);
  return (
    <div
      className="settings-layout command-layout"
      data-competition={competition ? (competition.real ? "real" : "local") : undefined}
    >
      <nav className="drawer-nav" aria-label="指令类型">
        {groups.map(([id, label, Icon]) => (
          <button
            key={id}
            disabled={busy}
            aria-pressed={topic === id}
            onClick={() => {
              setTopic(id);
              setError("");
              clearReview();
              setConfirm(false);
            }}
          >
            <Icon />
            {label}
          </button>
        ))}
      </nav>
      <div className="drawer-body" key={topic}>
        <section aria-label="指令操作">
          <div className="section-head">
            <h3>{activeGroup[1]}</h3>
            <span className="mini-flag">
              {competition
                ? competition.real
                  ? "实机控制"
                  : "本机比赛演练"
                : local
                  ? "离线演练"
                  : "本机 MQTT"}
            </span>
          </div>
          <div className="command-context">
            <Radio />
            {competition ? (
              <div>
                <b>{destinationLabel}</b>
                <p>仅哨兵指令有专用回执。其余指令请核对后续状态，不自动重发。</p>
              </div>
            ) : local ? (
              "仅修改演练数据，不连接机器人。"
            ) : (
              "发送到 127.0.0.1 · " + frame.config.port + "，仅哨兵指令有专用结果回执。"
            )}
            {!competition && (
              <span>
                {target.number} {target.name}
              </span>
            )}
          </div>
          {!local && unit.id !== target.id && (
            <p>
              {competition
                ? "当前观察的是队友，操作身份仍为 " + identityLabel(frame.config) + "。"
                : "观察机体与连接身份不同。指令只发往已连接的本机模拟器。"}
            </p>
          )}
          {!ready && (
            <p role="alert">{restriction || "连接中断、身份不符或数据过期，已暂停发送。"}</p>
          )}
          {competition && !competition.armed && (
            <button className="primary-action" onClick={() => competition.onControl(topic)}>
              前往接管
              <ChevronRight />
            </button>
          )}
          {drill &&
            ["SentryCtrlCommand", "DartCommand", "AssemblyCommand", "CommonCommand"].includes(
              topic
            ) && (
              <button className="text-action drill-toggle" onClick={drill.toggle}>
                {drill.paused ? "演练已暂停 · 继续计时" : "暂停演练计时"}
              </button>
            )}
          <div className="form-stack">{fields()}</div>
          {topic !== "KeyboardMouseControl" &&
            competition &&
            (review ? (
              <Review
                real={competition.real}
                target={destinationLabel}
                topic={topic}
                review={review}
                onCancel={clearReview}
                onConfirm={() => void submit(review)}
              />
            ) : (
              <button
                className="primary-action"
                disabled={!ready || busy || pending || waiting}
                onKeyDown={(event) => {
                  if (event.repeat) event.preventDefault();
                }}
                onClick={() => void submit()}
              >
                <ShieldAlert />
                {busy
                  ? "处理中…"
                  : pending
                    ? "等待回执"
                    : waiting
                      ? remaining + " 秒后可用"
                      : "核对指令"}
              </button>
            ))}
          {topic !== "KeyboardMouseControl" && !competition && (
            <>
              {confirm && (
                <p className="confirm-note">
                  <ShieldAlert />
                  请核对上方参数。
                  {local
                    ? "本次操作只影响当前训练场景。"
                    : "将通过本机 MQTT 发送一次，不自动重试。"}
                </p>
              )}
              <div className="inline-actions">
                <button
                  className="primary-action"
                  disabled={!ready || busy || pending || waiting}
                  onClick={() => void submit()}
                >
                  {confirm ? <Check /> : <Send />}
                  {busy
                    ? "处理中…"
                    : pending
                      ? "等待回执"
                      : waiting
                        ? limit + " 秒后可用"
                        : confirm
                          ? local
                            ? "确认演练"
                            : "确认发送到本机模拟器"
                          : local
                            ? "开始演练"
                            : "发送联调指令"}
                </button>
                {confirm && (
                  <button className="small-button" onClick={() => setConfirm(false)}>
                    取消
                  </button>
                )}
              </div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div role="log" className="action-log">
            {!local &&
              live.commands.slice(0, 3).map((c) => (
                <p key={c.id}>
                  哨兵 #{c.commandId} {c.text}
                </p>
              ))}
            {competition &&
              receipts?.map((item) => (
                <p
                  className="match-receipt"
                  data-result={item.state}
                  key={"receipt-" + item.serial}
                >
                  <time>{new Date(item.at).toLocaleTimeString("zh-CN", { hour12: false })}</time>
                  <span>
                    {groups.find(([id]) => id === item.topic)?.[1]} · {item.bytes} B
                  </span>
                  <b>
                    {item.state === "acknowledged"
                      ? "代理已确认"
                      : item.state === "pending"
                        ? "等待确认"
                        : "未确认，请核对"}
                  </b>
                </p>
              ))}
            {log.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
