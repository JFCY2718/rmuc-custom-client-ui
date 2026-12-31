/**
 * Tauri MQTT Client - Implementation of MqttClientLike using Tauri runtime
 *
 * Bridges Tauri MQTT runtime (Rust rumqttc) to existing MqttClientLike interface.
 * Integrates with existing officialMqttProtoAdapter → ProtoCodec → normalizer chain.
 */

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  MqttClientLike,
  MqttConnectionStatus,
  MqttMessage,
} from "../../protocol/mqtt/mqttTypes";

export type ConnectionProfile =
  "Mock" | "Simulator" | "Lab" | "Official" | "Competition" | "Rehearsal";

export interface MqttConfig {
  profile: ConnectionProfile;
  broker_host: string;
  broker_port: number;
  client_id: string;
  username?: string;
  password?: string;
  keep_alive: number;
}

interface InboundMessage {
  topic: string;
  payload: number[];
  timestamp: number;
  connection_id?: string;
}
export const MQTT_RECONNECT_BUFFER_MESSAGES = 64;
export const MQTT_RECONNECT_BUFFER_BYTES = 256 * 1024;

export interface ConnectionState {
  connected: boolean;
  last_connect_time?: number;
  last_disconnect_time?: number;
  reconnect_count: number;
  dropped_inbound: number;
  profile: ConnectionProfile;
  connection_id?: string | null;
  retry_attempt?: number;
  reconnect_exhausted?: boolean;
  last_error?: string | null;
  /** Frontend reconnection-buffer loss; included in dropped_inbound sent to observers. */
  frontend_dropped_inbound?: number;
}

/**
 * TauriMqttClient - implements MqttClientLike using Tauri runtime backend
 */
export class TauriMqttClient implements MqttClientLike {
  private status: MqttConnectionStatus = "idle";
  private handlers = new Map<string, Set<(message: MqttMessage) => void>>();
  private unlisten?: UnlistenFn;
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private ownsRuntime = false;
  private connectPending = false;
  private nativeConnectionId?: string;
  private lastState?: ConnectionState;
  private pending: { payload: InboundMessage; serial: number }[] = [];
  private pendingBytes = 0;
  private packetSerial = 0;
  private frontendDropped = 0;
  private retiredIds = new Set<string>();
  private stateRefresh?: Promise<ConnectionState>;

  private config: MqttConfig;
  private onState?: (state: ConnectionState) => void;
  constructor(config: MqttConfig, onState?: (state: ConnectionState) => void) {
    this.config = config;
    this.onState = onState;
  }

  async connect(): Promise<void> {
    if (this.config.profile === "Official" || this.config.profile === "Mock")
      throw new Error("此配置未开放 MQTT 传输");
    if (this.ownsRuntime || this.connectPending) throw new Error("MQTT session already active");
    const generation = ++this.generation;
    this.status = "connecting";
    this.connectPending = true;
    this.nativeConnectionId = undefined;
    this.lastState = undefined;
    this.clearPending();
    this.frontendDropped = 0;
    try {
      this.unlisten = await listen<InboundMessage>("mqtt-inbound", ({ payload }) => {
        if (generation !== this.generation || !this.ownsRuntime) return;
        // New runtimes always tag envelopes. Legacy runtimes remain usable only
        // while both state and envelopes lack IDs; never accept an untagged new packet.
        if (
          payload.connection_id === this.nativeConnectionId &&
          this.status === "connected" &&
          !this.pending.length
        ) {
          this.deliver(payload);
          return;
        }
        if (!payload.connection_id || this.retiredIds.has(payload.connection_id)) return;
        this.buffer(payload);
        void this.refreshState(generation).catch(() => {
          /* Reported by refreshState. */
        });
      });
      if (generation !== this.generation) throw new Error("MQTT connection cancelled");
      await invoke("mqtt_connect", { config: this.config });
      this.ownsRuntime = true;
      if (generation !== this.generation) throw new Error("MQTT connection cancelled");
      const deadline = performance.now() + 8000;
      while (generation === this.generation && performance.now() < deadline) {
        const state = await this.getConnectionState();
        if (generation !== this.generation) throw new Error("MQTT connection cancelled");
        if (state.reconnect_exhausted) throw new Error("MQTT 重连次数已耗尽，请断开后重新连接");
        if (state.connected) {
          if (!this.applyState(state)) throw new Error("MQTT 原生连接状态已过期");
          if (generation !== this.generation) throw new Error("MQTT connection cancelled");
          this.pollState(generation);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      throw new Error(
        "MQTT 未收到连接确认，请检查数据源地址、端口、网线和官方选手端或模拟器是否运行"
      );
    } catch (error) {
      if (generation === this.generation) this.status = "error";
      this.unlisten?.();
      this.unlisten = undefined;
      this.clearPending();
      if (this.ownsRuntime) {
        await invoke("mqtt_disconnect");
        this.ownsRuntime = false;
      }
      throw error;
    } finally {
      this.connectPending = false;
    }
  }

  private clearPending() {
    for (const item of this.pending)
      if (item.payload.connection_id) this.retiredIds.add(item.payload.connection_id);
    this.pending = [];
    this.pendingBytes = 0;
  }

  private reportState(state: ConnectionState) {
    this.onState?.(
      this.frontendDropped
        ? {
            ...state,
            dropped_inbound: state.dropped_inbound + this.frontendDropped,
            frontend_dropped_inbound: this.frontendDropped,
          }
        : state
    );
  }

  private deliver(payload: InboundMessage) {
    const message = {
      topic: payload.topic,
      payload: new Uint8Array(payload.payload),
      receivedAt: payload.timestamp,
    };
    for (const handler of this.handlers.get(payload.topic) ?? []) handler(message);
  }

  private buffer(payload: InboundMessage) {
    if (payload.payload.length > MQTT_RECONNECT_BUFFER_BYTES) {
      this.frontendDropped++;
    } else {
      while (
        this.pending.length >= MQTT_RECONNECT_BUFFER_MESSAGES ||
        this.pendingBytes + payload.payload.length > MQTT_RECONNECT_BUFFER_BYTES
      ) {
        this.pendingBytes -= this.pending.shift()!.payload.payload.length;
        this.frontendDropped++;
      }
      // IPC arrays must not remain mutable while state confirmation is in flight.
      this.pending.push({
        payload: { ...payload, payload: payload.payload.slice() },
        serial: ++this.packetSerial,
      });
      this.pendingBytes += payload.payload.length;
    }
    if (this.frontendDropped && this.lastState) this.reportState(this.lastState);
  }

  private flushPending(cutoff: number, generation: number) {
    const waiting = this.pending;
    // A poll begun before a new envelope may still describe the old connection.
    // Do not release old-ID traffic queued behind that envelope from this snapshot.
    const laterTransition = waiting.some(
      (item) => item.serial > cutoff && item.payload.connection_id !== this.nativeConnectionId
    );
    this.pending = [];
    this.pendingBytes = 0;
    for (const item of waiting) {
      if (generation !== this.generation) break;
      const id = item.payload.connection_id;
      if (item.serial > cutoff && laterTransition && !this.retiredIds.has(id!)) {
        this.pending.push(item);
        this.pendingBytes += item.payload.payload.length;
      } else if (this.status === "connected" && id === this.nativeConnectionId) {
        this.deliver(item.payload);
      } else if (item.serial > cutoff && !this.retiredIds.has(id!)) {
        this.pending.push(item);
        this.pendingBytes += item.payload.payload.length;
      } else {
        if (id) this.retiredIds.add(id);
        this.frontendDropped++;
      }
    }
  }

  /** Polling and first-packet confirmation share one request to serialize native snapshots. */
  private refreshState(generation: number): Promise<ConnectionState> {
    if (this.stateRefresh) return this.stateRefresh;
    const cutoff = this.packetSerial;
    const request = (async () => {
      try {
        const state = await this.getConnectionState();
        if (generation !== this.generation) return state;
        if (!this.applyState(state)) return state;
        if (generation !== this.generation) return state;
        const droppedBefore = this.frontendDropped;
        this.flushPending(cutoff, generation);
        if (this.frontendDropped !== droppedBefore && generation === this.generation)
          this.reportState(state);
        return state;
      } catch (error) {
        if (generation === this.generation) {
          this.status = "error";
          this.nativeConnectionId = undefined;
          const state: ConnectionState = {
            ...this.lastState,
            connected: false,
            profile: this.config.profile,
            reconnect_count: this.lastState?.reconnect_count ?? 0,
            dropped_inbound: this.lastState?.dropped_inbound ?? 0,
            last_error: "无法读取原生 MQTT 连接状态",
          };
          this.lastState = state;
          this.reportState(state);
        }
        throw error;
      } finally {
        if (generation === this.generation) this.stateRefresh = undefined;
        if (generation === this.generation && this.pending.some((item) => item.serial > cutoff))
          void this.refreshState(generation).catch(() => {
            /* Reported above. */
          });
      }
    })();
    this.stateRefresh = request;
    return request;
  }

  private applyState(state: ConnectionState) {
    const generation = this.generation;
    const nextId = state.connection_id ?? undefined;
    if (state.connected && nextId && this.retiredIds.has(nextId)) return false;
    // A disconnect/reconnect may complete between two polls. Still invalidate
    // telemetry and uncertain command receipts before exposing the fresh connection.
    if (state.connected && this.lastState?.connected && nextId !== this.nativeConnectionId)
      this.reportState({ ...state, connected: false });
    if (generation !== this.generation) return false;
    const previousId = this.nativeConnectionId ?? this.lastState?.connection_id ?? undefined;
    if (previousId && nextId !== previousId) this.retiredIds.add(previousId);
    this.nativeConnectionId = nextId;
    this.lastState = state;
    this.status = state.connected
      ? "connected"
      : state.reconnect_exhausted
        ? "error"
        : "disconnected";
    this.reportState(state);
    return true;
  }

  private pollState(generation: number) {
    this.timer = setTimeout(async () => {
      let exhausted = false;
      try {
        const state = await this.refreshState(generation);
        if (generation !== this.generation) return;
        exhausted = !!state.reconnect_exhausted;
      } catch {
        /* refreshState already reports errors without discarding cumulative counters. */
      }
      if (generation === this.generation && !exhausted) this.pollState(generation);
    }, 500);
  }

  async disconnect(): Promise<void> {
    ++this.generation;
    if (this.nativeConnectionId) this.retiredIds.add(this.nativeConnectionId);
    this.clearPending();
    this.stateRefresh = undefined;
    this.status = "disconnected";
    this.nativeConnectionId = undefined;
    clearTimeout(this.timer);
    if (this.ownsRuntime) await invoke("mqtt_disconnect");
    this.ownsRuntime = false;
    this.unlisten?.();
    this.unlisten = undefined;
    this.handlers.clear();
    this.status = "disconnected";
  }

  async publish(topic: string, payload: Uint8Array): Promise<void> {
    if (this.config.profile !== "Simulator")
      throw new Error("裁判系统当前为只读接入，不发送控制指令");
    if (this.status !== "connected") throw new Error("MQTT client not connected");
    await invoke("mqtt_publish", { topic, payload: Array.from(payload) });
  }

  async subscribe(topic: string, handler: (message: MqttMessage) => void): Promise<() => void> {
    if (this.status !== "connected") throw new Error("MQTT client not connected");
    let handlers = this.handlers.get(topic);
    if (!handlers) {
      handlers = new Set();
      this.handlers.set(topic, handlers);
    }
    handlers.add(handler);
    try {
      await invoke("mqtt_subscribe", { topic });
    } catch (error) {
      handlers.delete(handler);
      throw error;
    }
    return () => {
      handlers.delete(handler);
    };
  }

  getStatus(): MqttConnectionStatus {
    return this.status;
  }
  async getConnectionState(): Promise<ConnectionState> {
    return invoke("mqtt_get_state");
  }
}

/**
 * Preset configurations
 */
export const PRESET_CONFIGS: Record<ConnectionProfile, MqttConfig> = {
  Mock: {
    profile: "Mock",
    broker_host: "",
    broker_port: 0,
    client_id: "mock-client",
    keep_alive: 60,
  },
  Simulator: {
    profile: "Simulator",
    broker_host: "127.0.0.1",
    broker_port: 1883,
    client_id: "rmuc-client-sim",
    keep_alive: 60,
  },
  Lab: {
    profile: "Lab",
    broker_host: "192.168.12.1",
    broker_port: 3333,
    client_id: "rmuc-client-lab",
    // A dead link must show within seconds. The broker gives no notice when it loses power.
    keep_alive: 10,
  },
  Competition: {
    profile: "Competition",
    broker_host: "192.168.12.1",
    broker_port: 3333,
    client_id: "",
    keep_alive: 10,
  },
  Rehearsal: {
    profile: "Rehearsal",
    broker_host: "127.0.0.1",
    broker_port: 3333,
    client_id: "",
    keep_alive: 10,
  },
  Official: {
    profile: "Official",
    broker_host: "192.168.12.1",
    broker_port: 3333,
    client_id: "rmuc-client-official",
    username: "",
    password: "",
    keep_alive: 60,
  },
};
