import { create } from "zustand";
import { isTauri } from "@tauri-apps/api/core";
import { PRESET_CONFIGS, TauriMqttClient, type ConnectionState } from "../../lib/tauri/runtime";
import { createOfficialV2Codec } from "../../protocol/protobuf/official-v2/createOfficialV2Codec";
import { RateLimiter } from "../../protocol/commands/rateLimiter";
import { getRateLimitForCommand } from "../../protocol/official/ratePolicy";
import { SENTRY_COMMANDS } from "../../protocol/official/officialV2MessageNormalizer";
import {
  applyLiveMessage,
  emptyTelemetry,
  DEFAULT_SIMULATOR,
  LIVE_TOPICS,
  validSimulatorConfig,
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
  reconnects: number;
  dropped: number;
  commands: CommandResult[];
  connect: (config: SimulatorConfig) => Promise<void>;
  disconnect: () => Promise<boolean>;
  useDemo: () => Promise<void>;
  sendSentry: (id: number) => Promise<void>;
};
function savedConfig(): SimulatorConfig {
  try {
    const value = JSON.parse(localStorage.getItem("rmuc-simulator-config") ?? "null");
    if (value && validSimulatorConfig(value))
      return {
        port: value.port,
        team: value.team,
        robot: value.robot,
        mapWidth: value.mapWidth,
        mapHeight: value.mapHeight,
      };
  } catch {
    /* Storage is optional; no auto-connect. */
  }
  return { ...DEFAULT_SIMULATOR };
}
const initialConfig = savedConfig();
let client: TauriMqttClient | undefined;
let limiter = new RateLimiter();
let sequence = 0;
let acknowledgement: ReturnType<typeof setTimeout> | undefined;
const uncertainCommands = new Set<number>();
export const useSimulatorStore = create<SimulatorState>((set, get) => {
  const finishCommand = (id: number, text: string) =>
    set((state) => ({
      commands: state.commands.map((item) =>
        item.id === id ? { ...item, text, pending: false } : item
      ),
    }));
  const stateChanged = (state: ConnectionState) => {
    set((current) => ({
      status: state.connected ? "connected" : "disconnected",
      reconnects: state.reconnect_count,
      dropped: state.dropped_inbound,
      telemetry: {
        ...current.telemetry,
        seen: state.connected ? current.telemetry.seen : {},
        game: {
          ...current.telemetry.game,
          link: { ...current.telemetry.game.link, mqtt: state.connected ? "online" : "offline" },
        },
      },
    }));
    if (!state.connected) {
      clearTimeout(acknowledgement);
      for (const item of get().commands.filter((item) => item.pending)) {
        uncertainCommands.add(item.commandId);
        finishCommand(item.id, "连接中断，执行结果未知");
      }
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
    dropped: 0,
    commands: [],
    async connect(config) {
      if (get().busy || client) return;
      if (!isTauri()) {
        set({ error: "请在桌面客户端连接 MQTT" });
        return;
      }
      if (!validSimulatorConfig(config)) {
        set({ error: "端口或地图尺寸无效" });
        return;
      }
      const cleanConfig: SimulatorConfig = {
        port: config.port,
        team: config.team,
        robot: config.robot,
        mapWidth: config.mapWidth,
        mapHeight: config.mapHeight,
      };
      set({
        enabled: true,
        busy: true,
        status: "connecting",
        config: cleanConfig,
        telemetry: emptyTelemetry(cleanConfig),
        received: 0,
        malformed: 0,
        error: "",
        commands: [],
        reconnects: 0,
        dropped: 0,
      });
      try {
        localStorage.setItem("rmuc-simulator-config", JSON.stringify(cleanConfig));
      } catch {
        /* Optional preference persistence. */
      }
      uncertainCommands.clear();
      limiter = new RateLimiter();
      const active = new TauriMqttClient(
        {
          ...PRESET_CONFIGS.Simulator,
          broker_port: config.port,
          client_id: "rmuc-local-" + crypto.randomUUID(),
        },
        stateChanged
      );
      client = active;
      try {
        const codec = createOfficialV2Codec();
        await active.connect();
        for (const topic of LIVE_TOPICS)
          await active.subscribe(topic, (message) => {
            try {
              const decoded = codec.decode(topic, message.payload) as Record<string, unknown>;
              const next = applyLiveMessage(
                get().telemetry,
                topic,
                decoded,
                cleanConfig,
                message.receivedAt
              );
              set((state) => ({ telemetry: next, received: state.received + 1 }));
              if (topic === "SentryCtrlResult") {
                const pending = get().commands.find(
                  (item) =>
                    item.pending &&
                    item.commandId === decoded.command_id &&
                    message.receivedAt >= item.at
                );
                if (pending && typeof decoded.result_code === "number") {
                  clearTimeout(acknowledgement);
                  finishCommand(
                    pending.id,
                    decoded.result_code === 0
                      ? "模拟器确认成功"
                      : "模拟器拒绝（" + decoded.result_code + "）"
                  );
                }
              }
            } catch (error) {
              set((state) => ({
                malformed: state.malformed + 1,
                error: topic + " 解码失败：" + String(error),
              }));
            }
          });
      } catch (error) {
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
      set({ busy: true });
      try {
        await client?.disconnect();
        client = undefined;
        clearTimeout(acknowledgement);
        set((state) => ({
          status: "disconnected",
          telemetry: { ...state.telemetry, seen: {} },
          commands: state.commands.map((item) =>
            item.pending ? { ...item, pending: false, text: "已断开，执行结果未知" } : item
          ),
        }));
        return true;
      } catch (error) {
        set({ status: "error", error: String(error) });
        return false;
      } finally {
        set({ busy: false });
      }
    },
    async useDemo() {
      if (await get().disconnect()) set({ enabled: false, error: "" });
    },
    async sendSentry(commandId) {
      if (!client || get().status !== "connected" || !SENTRY_COMMANDS[commandId]) return;
      if (get().commands.some((item) => item.pending) || uncertainCommands.has(commandId)) {
        set({ error: "上一条指令仍待回执，或结果未知；结果未知的同类指令需重新连接后再联调" });
        return;
      }
      if (!limiter.canSend("SentryCtrlCommand", getRateLimitForCommand("SentryCtrlCommand")))
        return;
      limiter.markSent("SentryCtrlCommand");
      const id = ++sequence;
      set((state) => ({
        error: "",
        commands: [
          { id, commandId, at: Date.now(), text: "等待模拟器回执", pending: true },
          ...state.commands,
        ].slice(0, 30),
      }));
      acknowledgement = setTimeout(() => {
        uncertainCommands.add(commandId);
        finishCommand(id, "回执超时，执行结果未知");
      }, 5000);
      try {
        await client.publish(
          "SentryCtrlCommand",
          createOfficialV2Codec().encode("SentryCtrlCommand", { command_id: commandId })
        );
      } catch (error) {
        clearTimeout(acknowledgement);
        uncertainCommands.add(commandId);
        finishCommand(id, "发布失败：" + String(error));
      }
    },
  };
});
