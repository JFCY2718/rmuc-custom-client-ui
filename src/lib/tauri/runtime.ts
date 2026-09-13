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

export type ConnectionProfile = "Mock" | "Simulator" | "Lab" | "Official";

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
}

export interface ConnectionState {
  connected: boolean;
  last_connect_time?: number;
  last_disconnect_time?: number;
  reconnect_count: number;
  dropped_inbound: number;
  profile: ConnectionProfile;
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

  private config: MqttConfig;
  private onState?: (state: ConnectionState) => void;
  constructor(config: MqttConfig, onState?: (state: ConnectionState) => void) {
    this.config = config;
    this.onState = onState;
  }

  async connect(): Promise<void> {
    if (this.ownsRuntime || this.status === "connecting")
      throw new Error("MQTT session already active");
    const generation = ++this.generation;
    this.status = "connecting";
    try {
      this.unlisten = await listen<InboundMessage>("mqtt-inbound", ({ payload }) => {
        if (generation !== this.generation) return;
        const message = {
          topic: payload.topic,
          payload: new Uint8Array(payload.payload),
          receivedAt: payload.timestamp,
        };
        for (const handler of this.handlers.get(payload.topic) ?? []) handler(message);
      });
      await invoke("mqtt_connect", { config: this.config });
      this.ownsRuntime = true;
      const deadline = Date.now() + 8000;
      while (generation === this.generation && Date.now() < deadline) {
        const state = await this.getConnectionState();
        if (state.connected) {
          this.status = "connected";
          this.onState?.(state);
          this.pollState(generation);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      throw new Error("MQTT 未收到连接确认，请检查本机 broker 地址和端口");
    } catch (error) {
      this.status = "error";
      this.unlisten?.();
      this.unlisten = undefined;
      if (this.ownsRuntime) {
        await invoke("mqtt_disconnect");
        this.ownsRuntime = false;
      }
      throw error;
    }
  }

  private pollState(generation: number) {
    this.timer = setTimeout(async () => {
      try {
        const state = await this.getConnectionState();
        if (generation !== this.generation) return;
        this.status = state.connected ? "connected" : "disconnected";
        this.onState?.(state);
      } catch {
        this.status = "error";
        if (generation === this.generation)
          this.onState?.({
            connected: false,
            profile: this.config.profile,
            reconnect_count: 0,
            dropped_inbound: 0,
          });
      }
      if (generation === this.generation) this.pollState(generation);
    }, 500);
  }

  async disconnect(): Promise<void> {
    ++this.generation;
    clearTimeout(this.timer);
    if (this.ownsRuntime) await invoke("mqtt_disconnect");
    this.ownsRuntime = false;
    this.unlisten?.();
    this.unlisten = undefined;
    this.handlers.clear();
    this.status = "disconnected";
  }

  async publish(topic: string, payload: Uint8Array): Promise<void> {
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
    keep_alive: 60,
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
