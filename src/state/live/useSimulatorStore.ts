import { create } from "zustand";
import { ControlSession, type MatchProfile } from "./controlSession";
import { SessionHistory, type PastSession } from "./sessionHistory";
import { isTauri } from "@tauri-apps/api/core";
import { PRESET_CONFIGS, TauriMqttClient, type ConnectionState } from "../../lib/tauri/runtime";
import { createOfficialV2Codec } from "../../protocol/protobuf/official-v2/createOfficialV2Codec";
import { getRateLimitForCommand } from "../../protocol/official/ratePolicy";
import { SENTRY_COMMANDS } from "../../protocol/official/officialV2MessageNormalizer";
import {
  DOWNLINK_TOPICS,
  type DownlinkTopic,
  type UplinkTopic,
} from "../../protocol/season27/wire";
import { TopicMonitor, type TopicSummary } from "./topicMonitor";
import { validateCommand, getCommandMinIntervalMs } from "../../protocol/season27/commands";
import {
  applyPacket,
  cleanConfig,
  codec27,
  TelemetryRecorder,
  type TelemetryRecording,
} from "./recording";
import {
  emptyTelemetry,
  TERMINAL_2027,
  LIVE_TOPICS,
  validSimulatorConfig,
  refereeClientId,
  type LiveTelemetry,
  type SimulatorConfig,
} from "./liveTelemetry";

type CommandResult = { id: number; commandId: number; text: string; at: number; pending: boolean };
type SimulatorState = {
  enabled: boolean;
  busy: boolean;
  status: "idle" | "connecting" | "connected" | "disconnected" | "error";
  config: SimulatorConfig;
  telemetry: LiveTelemetry;
  error: string;
  received: number;
  malformed: number;
  lastMalformed?: { topic: string; at: number; bytes: number; message: string };
  reconnects: number;
  retryAttempt: number;
  reconnectExhausted: boolean;
  connectionId: string | null;
  matchProfile?: MatchProfile;
  control?: ControlSession;
  dropped: number;
  commands: CommandResult[];
  connect: (
    config: SimulatorConfig,
    options?: { remember?: boolean; competition?: boolean }
  ) => Promise<void>;
  disconnect: () => Promise<boolean>;
  useDemo: () => Promise<boolean>;
  sendSentry: (id: number) => Promise<void>;
  sentryUncertain: (id: number) => boolean;
  send27: (
    topic: UplinkTopic,
    payload: Record<string, unknown>,
    expectedDartTarget?: number
  ) => Promise<void>;
  recording: (id?: number) => TelemetryRecording | null;
  pastSessions: PastSession[];
  forgetSession: (id: number) => void;
  hasRecording: () => boolean;
  sessionId: number;
  topicSummary: (at: number) => TopicSummary[];
};
function savedConfig(): SimulatorConfig {
  try {
    const value = JSON.parse(localStorage.getItem("rmuc-simulator-config") ?? "null");
    if (value && validSimulatorConfig(value)) return cleanConfig(value);
  } catch {
    /* Storage is optional; no auto-connect. */
  }
  return { ...TERMINAL_2027 };
}
const initialConfig = savedConfig();
let client: TauriMqttClient | undefined;
let transportEpoch = 0;
let recorder: TelemetryRecorder | undefined;
// Rate checks use the same monotonic clock as keyboard capture, not adjustable wall time.
const sentAt = new Map<string, number>();
const canSend = (topic: string, interval: number) =>
  !sentAt.has(topic) || performance.now() - sentAt.get(topic)! >= interval;
let recordedData = false;
let sequence = 0;
let acknowledgement: ReturnType<typeof setTimeout> | undefined;
const uncertainCommands = new Set<number>();
// Commands whose reply is merely late on this same connection. It still settles them.
const overdue = new Map<number, number>();
export const useSimulatorStore = create<SimulatorState>((set, get) => {
  const history = new SessionHistory();
  let topics = new TopicMonitor();
  const finishCommand = (id: number, text: string) =>
    set((state) => ({
      commands: state.commands.map((item) =>
        item.id === id ? { ...item, text, pending: false } : item
      ),
    }));
  const invalidatePending = (reason: string) => {
    clearTimeout(acknowledgement);
    overdue.clear();
    for (const item of get().commands.filter((item) => item.pending)) {
      uncertainCommands.add(item.commandId);
      finishCommand(item.id, reason);
    }
  };
  const stateChanged = (state: ConnectionState) => {
    const previous = get();
    const profile = previous.matchProfile;
    let control = previous.control;
    if (!state.connected || state.connection_id !== previous.connectionId) {
      // A failed state query may leave the socket up. Release this exact
      // connection before retiring the renderer-side owner.
      if (control?.hasAuthority()) void control.disarm();
      control?.dispose();
      control = undefined;
      if (profile && state.connected && state.connection_id && state.profile === profile) {
        control = new ControlSession(
          state.connection_id,
          profile,
          Number(refereeClientId(previous.config))
        );
      }
    }
    if (!state.connected && get().status === "connected")
      recorder?.append(state.last_disconnect_time ?? Date.now(), "disconnect");
    set((current) => ({
      status: state.connected ? "connected" : state.reconnect_exhausted ? "error" : "disconnected",
      reconnects: state.reconnect_count,
      retryAttempt: state.retry_attempt ?? 0,
      reconnectExhausted: state.reconnect_exhausted ?? false,
      control,
      connectionId: state.connected ? (state.connection_id ?? null) : null,
      error: state.connected
        ? (state.last_error ?? "")
        : state.reconnect_exhausted
          ? "MQTT 自动重连已耗尽，请断开后重新连接"
          : (state.last_error ?? current.error),
      dropped: state.dropped_inbound,
      telemetry: !state.connected
        ? emptyTelemetry(current.config)
        : {
            ...current.telemetry,
            seen: state.connected ? current.telemetry.seen : {},
            game: {
              ...current.telemetry.game,
              link: {
                ...current.telemetry.game.link,
                mqtt: state.connected ? "online" : "offline",
              },
            },
          },
    }));
    if (!state.connected) invalidatePending("连接中断，执行结果未知");
  };
  const sendSentryCommand = async (commandId: number, strict = false) => {
    const session = get();
    const reject = (message: string) => {
      set({ error: message });
      if (strict) throw new Error(message);
    };
    const membership = session.matchProfile && strict ? session.control : undefined;
    if (session.matchProfile && !membership) return reject("请通过比赛控制台发送指令");
    if (session.config.source === "referee" && !membership)
      return reject("裁判系统当前为只读接入，不发送控制指令");
    const active = client;
    const modern = session.config.season === 2027;
    if (!active || !session.enabled || session.status !== "connected" || session.busy)
      return reject("模拟器未连接");
    if (session.telemetry.field?.identityMismatch !== undefined)
      return reject("机体身份不匹配，已停止发送指令");
    if (modern) validateCommand("SentryCtrlCommand", { command_id: commandId });
    else if (!SENTRY_COMMANDS[commandId]) return reject("无效的2026哨兵指令");
    if (session.commands.some((item) => item.pending) || uncertainCommands.has(commandId))
      return reject("上一条指令仍待回执，或结果未知；结果未知的同类指令需重新连接后再联调");
    if (
      !canSend(
        "SentryCtrlCommand",
        modern
          ? getCommandMinIntervalMs("SentryCtrlCommand")
          : getRateLimitForCommand("SentryCtrlCommand")
      )
    )
      return reject("操作过快，请稍后重试");
    const bytes = (modern ? codec27 : createOfficialV2Codec()).encode("SentryCtrlCommand", {
      command_id: commandId,
    });
    const id = ++sequence;
    const sessionId = session.sessionId;
    set((state) => ({
      error: "",
      commands: [
        {
          id,
          commandId,
          at: Date.now(),
          text: membership ? "等待哨兵执行回执" : "等待模拟器回执",
          pending: true,
        },
        ...state.commands,
      ].slice(0, 30),
    }));
    acknowledgement = setTimeout(() => {
      if (client !== active || get().sessionId !== sessionId) return;
      uncertainCommands.add(commandId);
      overdue.set(commandId, id);
      finishCommand(id, "回执超时，执行结果未知");
    }, 5000);
    try {
      sentAt.set("SentryCtrlCommand", performance.now());
      if (membership) await membership.command("SentryCtrlCommand", bytes);
      else await active.publish("SentryCtrlCommand", bytes);
    } catch (error) {
      if (
        client === active &&
        get().sessionId === sessionId &&
        get().commands.some((item) => item.id === id && item.pending)
      ) {
        clearTimeout(acknowledgement);
        uncertainCommands.add(commandId);
        finishCommand(id, "发布失败，执行结果未知：" + String(error));
      }
      if (strict) throw error;
    }
  };
  return {
    enabled: false,
    busy: false,
    status: "idle",
    config: initialConfig,
    telemetry: emptyTelemetry(initialConfig),
    error: "",
    received: 0,
    malformed: 0,
    reconnects: 0,
    retryAttempt: 0,
    reconnectExhausted: false,
    connectionId: null,
    dropped: 0,
    commands: [],
    sessionId: 0,
    topicSummary: (at) => topics.snapshot(at),
    recording: (id) =>
      id === undefined || id === get().sessionId
        ? (recorder?.snapshot() ?? null)
        : history.read(id),
    pastSessions: [],
    forgetSession(id) {
      history.forget(id);
      set({ pastSessions: history.list() });
    },
    hasRecording: () => recordedData,
    async connect(config, options) {
      if (get().busy || client) return;
      if (!isTauri()) {
        set({ error: "请在桌面客户端连接 MQTT" });
        return;
      }
      if (!validSimulatorConfig(config)) {
        set({ error: "端口或地图尺寸无效" });
        return;
      }
      const settings = cleanConfig(config);
      const matchProfile: MatchProfile | undefined = options?.competition
        ? settings.source === "referee"
          ? "Competition"
          : "Rehearsal"
        : undefined;
      if (
        matchProfile &&
        (settings.season !== 2027 ||
          settings.mapWidth !== 28 ||
          settings.mapHeight !== 15 ||
          !config.source)
      ) {
        set({ error: "比赛控制仅支持 RMUC 2027 与 28 × 15 米场地" });
        return;
      }
      topics = new TopicMonitor();
      const modern = settings.season === 2027;
      if (recorder) history.remember(get().sessionId, recorder.snapshot());
      recorder = undefined;
      recordedData = false;
      set({
        enabled: true,
        busy: true,
        status: "connecting",
        config: settings,
        matchProfile,
        control: undefined,
        sessionId: get().sessionId + 1,
        pastSessions: history.list(),
        telemetry: emptyTelemetry(settings),
        received: 0,
        malformed: 0,
        lastMalformed: undefined,
        error: "",
        commands: [],
        reconnects: 0,
        retryAttempt: 0,
        reconnectExhausted: false,
        connectionId: null,
        dropped: 0,
      });
      try {
        if (options?.remember !== false)
          localStorage.setItem("rmuc-simulator-config", JSON.stringify(settings));
      } catch {
        /* Optional preference persistence. */
      }
      uncertainCommands.clear();
      overdue.clear();
      clearTimeout(acknowledgement);
      sentAt.clear();
      const epoch = ++transportEpoch;
      const active = new TauriMqttClient(
        {
          ...PRESET_CONFIGS[matchProfile ?? (config.source === "referee" ? "Lab" : "Simulator")],
          broker_port: config.port,
          client_id:
            config.source === "referee" || modern
              ? refereeClientId(config)
              : "rmuc-local-" + crypto.randomUUID(),
        },
        (state) => {
          if (client === active && transportEpoch === epoch) stateChanged(state);
        }
      );
      client = active;
      try {
        await active.connect();
        const capture = new TelemetryRecorder(settings);
        for (const topic of modern ? DOWNLINK_TOPICS : LIVE_TOPICS)
          await active.subscribe(topic, (message) => {
            if (client !== active || transportEpoch !== epoch || get().status !== "connected")
              return;
            try {
              const stored = get().telemetry;
              // After the system clock is set back, every new packet looks late and the old
              // readings look fresh. Start over instead.
              const previous =
                Date.now() < stored.game.updatedAt - 2000 &&
                stored.field?.identityMismatch === undefined
                  ? emptyTelemetry(settings)
                  : stored;
              const { decoded, next } = applyPacket(
                previous,
                settings,
                topic,
                message.payload,
                message.receivedAt
              );
              if (modern) topics.record(topic as DownlinkTopic, message.receivedAt);
              // A late packet rejected by the live projector must not acquire a
              // newer timestamp during recording or acknowledge a pending command.
              if (next === previous) {
                set((state) => ({ received: state.received + 1 }));
                return;
              }
              capture.append(message.receivedAt, topic, message.payload);
              recorder = capture;
              recordedData = true;
              set((state) => ({ telemetry: next, received: state.received + 1 }));
              if (next.field?.identityMismatch !== undefined) {
                if (previous.field?.identityMismatch === undefined)
                  invalidatePending("机体身份不匹配，执行结果未知");
                return;
              }
              if (topic === "SentryCtrlResult") {
                const late = overdue.get(Number(decoded.command_id));
                const pending = get().commands.find(
                  (item) =>
                    (item.pending || item.id === late) &&
                    item.commandId === decoded.command_id &&
                    message.receivedAt >= item.at
                );
                if (pending && typeof decoded.result_code === "number") {
                  if (pending.pending) clearTimeout(acknowledgement);
                  else {
                    overdue.delete(pending.commandId);
                    uncertainCommands.delete(pending.commandId);
                  }
                  finishCommand(
                    pending.id,
                    decoded.result_code === 0
                      ? matchProfile
                        ? "哨兵执行成功"
                        : "模拟器确认成功"
                      : (matchProfile ? "哨兵拒绝（" : "模拟器拒绝（") + decoded.result_code + "）"
                  );
                }
              }
            } catch (error) {
              set((state) => ({
                malformed: state.malformed + 1,
                lastMalformed: {
                  topic,
                  at: message.receivedAt,
                  bytes: message.payload.length,
                  message: String(error).slice(0, 220),
                },
              }));
            }
          });
      } catch (error) {
        get().control?.dispose();
        set({ control: undefined });
        try {
          await active.disconnect();
          client = undefined;
        } catch {
          /* Keep ownership so Disconnect can retry cleanup. */
        }
        set({ status: "error", error: String(error) });
      } finally {
        set({ busy: false });
      }
    },
    async disconnect() {
      if (get().busy) return false;
      // Even a failed teardown must not restore this connection through a late poll.
      transportEpoch++;
      get().control?.dispose();
      clearTimeout(acknowledgement);
      for (const item of get().commands.filter((item) => item.pending))
        uncertainCommands.add(item.commandId);
      if (get().status === "connected") recorder?.append(Date.now(), "disconnect");
      set((state) => ({
        busy: true,
        status: "disconnected",
        control: undefined,
        retryAttempt: 0,
        reconnectExhausted: false,
        connectionId: null,
        telemetry: emptyTelemetry(state.config),
        commands: state.commands.map((item) =>
          item.pending ? { ...item, pending: false, text: "已断开，执行结果未知" } : item
        ),
      }));
      try {
        await client?.disconnect();
        client = undefined;
        return true;
      } catch (error) {
        set({ status: "error", error: String(error) });
        return false;
      } finally {
        set({ busy: false });
      }
    },
    async useDemo() {
      if (!(await get().disconnect())) return false;
      set({ enabled: false, error: "", matchProfile: undefined, control: undefined });
      return true;
    },
    sentryUncertain: (id) => uncertainCommands.has(id),
    async send27(topic, payload, expectedDartTarget) {
      const session = get();
      const match = session.matchProfile ? session.control : undefined;
      if (session.matchProfile && (!match || !match.hasAuthority()))
        throw new Error("请先接管当前比赛连接");
      if (match && topic === "KeyboardMouseControl")
        throw new Error("键鼠仅允许在作战画面主动启动");
      if (session.config.season !== 2027 || (!match && session.config.source !== "simulator"))
        throw new Error("仅可发送到 2027 本机模拟器");
      if (!client || session.busy || session.status !== "connected" || !session.enabled)
        throw new Error(match ? "比赛连接已断开" : "模拟器未连接");
      if (session.telemetry.field?.identityMismatch !== undefined)
        throw new Error("机体身份不匹配，已停止发送指令");
      validateCommand(topic, payload);
      if (topic === "SentryCtrlCommand") {
        const id = Number(payload.command_id);
        if (session.commands.some((c) => c.pending) || uncertainCommands.has(id))
          throw new Error("等待回执或结果未知，请先检查联调记录");
        await sendSentryCommand(id, true);
        return;
      }
      if (!canSend(topic, getCommandMinIntervalMs(topic))) throw new Error("操作过快，请稍后重试");
      const bytes = codec27.encode(topic, payload);
      sentAt.set(topic, performance.now());
      if (match) await match.command(topic, bytes, expectedDartTarget);
      else await client.publish(topic, bytes);
    },
    async sendSentry(commandId) {
      await sendSentryCommand(commandId);
    },
  };
});
