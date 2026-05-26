/**
 * OfficialMqttProtoAdapter
 *
 * 官方 MQTT + ProtoBuf 数据适配器。
 * 当前使用占位 topic，不连接真实服务器。
 * 支持 FakeMqttClient 本地调试。
 */

import type { GameState } from "../../state/game/gameState";
import { defaultGameState } from "../../state/game/defaultGameState";
import type { DataAdapter } from "../dataAdapter";
import type { MqttClientLike, MqttMessage } from "../../protocol/mqtt/mqttTypes";
import type { ProtoCodec, ProtoMessageName } from "../../protocol/protobuf/protoCodec";
import type { OfficialMqttConfig } from "../../protocol/mqtt/officialMqttConfig";
import { applyOfficialMessageToGameState } from "../../protocol/official/officialMessageMapper";
import { TOPICS } from "../../protocol/topics";

// DEV ONLY：topic -> ProtoMessageName 映射，基于 topics.ts 中的占位 topic。
// 这些 topic 未经官方确认，仅用于本地 FakeMqttClient 调试。
const TOPIC_TO_MESSAGE_NAME: Record<string, ProtoMessageName> = {
  [TOPICS.GameStatus]: "GameStatus",
  [TOPICS.GlobalUnitStatus]: "GlobalUnitStatus",
  [TOPICS.RobotDynamicStatus]: "RobotDynamicStatus",
  [TOPICS.RobotPosition]: "RobotPosition",
  [TOPICS.Event]: "Event",
  [TOPICS.PenaltyInfo]: "PenaltyInfo",
};

export class OfficialMqttProtoAdapter implements DataAdapter {
  name = "official-mqtt-proto";

  private mqttClient: MqttClientLike;
  private _codec: ProtoCodec;
  private _config: OfficialMqttConfig | undefined;

  private snapshot: GameState = structuredClone(defaultGameState);
  private listeners: Array<(state: GameState) => void> = [];
  private unsubscribers: Array<() => void> = [];

  constructor(params: {
    mqttClient: MqttClientLike;
    codec: ProtoCodec;
    config?: OfficialMqttConfig;
  }) {
    this.mqttClient = params.mqttClient;
    this._codec = params.codec;
    this._config = params.config;
  }

  async connect(): Promise<void> {
    await this.mqttClient.connect();

    // 订阅当前 topics.ts 中的占位 topic，用于 FakeMqttClient 本地测试。
    // ⚠️ 这些 topic 未经官方确认，真实接入时必须替换为官方 topic。
    for (const [topic, messageName] of Object.entries(TOPIC_TO_MESSAGE_NAME)) {
      const unsub = await this.mqttClient.subscribe(topic, (msg) =>
        this.handleMqttMessage(messageName, msg)
      );
      this.unsubscribers.push(unsub);
    }

    void this._config;
    this._notifyListeners();
  }

  async disconnect(): Promise<void> {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    await this.mqttClient.disconnect();
  }

  getSnapshot(): GameState {
    return this.snapshot;
  }

  subscribe(listener: (state: GameState) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((fn) => fn !== listener);
    };
  }

  private handleMqttMessage(messageName: ProtoMessageName, message: MqttMessage): void {
    const decoded = this._codec.decode(messageName, message.payload);
    this.snapshot = applyOfficialMessageToGameState({
      current: this.snapshot,
      messageName,
      decoded,
    });
    this._notifyListeners();
  }

  private _notifyListeners(): void {
    for (const fn of this.listeners) {
      fn(this.snapshot);
    }
  }
}
