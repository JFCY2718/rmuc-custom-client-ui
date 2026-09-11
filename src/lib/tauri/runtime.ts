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

interface ConnectionState {
  connected: boolean;
  last_connect_time?: number;
  last_disconnect_time?: number;
  reconnect_count: number;
  profile: ConnectionProfile;
}

/**
 * TauriMqttClient - implements MqttClientLike using Tauri runtime backend
 */
export class TauriMqttClient implements MqttClientLike {
  private config: MqttConfig;
  private status: MqttConnectionStatus = "idle";
  private handlers: Map<string, (message: MqttMessage) => void> = new Map();
  private unlisten?: UnlistenFn;

  constructor(config: MqttConfig) {
    this.config = config;
  }

  async connect(): Promise<void> {
    this.status = "connecting";

    try {
      // Set up event listener before connecting
      this.unlisten = await listen<InboundMessage>("mqtt-inbound", (event) => {
        this.handleInboundMessage(event.payload);
      });

      await invoke("mqtt_connect", { config: this.config });
      this.status = "connected";
    } catch (error) {
      this.status = "error";
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      await invoke("mqtt_disconnect");
      if (this.unlisten) {
        this.unlisten();
        this.unlisten = undefined;
      }
      this.handlers.clear();
      this.status = "disconnected";
    } catch (error) {
      this.status = "error";
      throw error;
    }
  }

  async publish(topic: string, payload: Uint8Array): Promise<void> {
    if (this.status !== "connected") {
      throw new Error("MQTT client not connected");
    }

    await invoke("mqtt_publish", {
      topic,
      payload: Array.from(payload),
    });
  }

  async subscribe(topic: string, handler: (message: MqttMessage) => void): Promise<() => void> {
    if (this.status !== "connected") {
      throw new Error("MQTT client not connected");
    }

    await invoke("mqtt_subscribe", { topic });
    this.handlers.set(topic, handler);

    return () => {
      this.handlers.delete(topic);
    };
  }

  getStatus(): MqttConnectionStatus {
    return this.status;
  }

  private handleInboundMessage(msg: InboundMessage): void {
    const payload = new Uint8Array(msg.payload);

    const message: MqttMessage = {
      topic: msg.topic,
      payload,
      receivedAt: msg.timestamp,
    };

    // Route to appropriate handler
    const handler = this.handlers.get(msg.topic);
    if (handler) {
      handler(message);
    }
  }

  /**
   * Get current connection state from runtime
   */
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
    broker_port: 1883,
    client_id: "rmuc-client-lab",
    keep_alive: 60,
  },
  Official: {
    profile: "Official",
    broker_host: "192.168.12.1",
    broker_port: 1883,
    client_id: "rmuc-client-official",
    username: "",
    password: "",
    keep_alive: 60,
  },
};
