/**
 * OfficialMqttProtoAdapter
 *
 * 官方 MQTT + ProtoBuf 数据适配器占位。
 * 当前不连接真实服务器，只建立结构。
 */

import type { GameState } from "../../state/game/gameState";
import { defaultGameState } from "../../state/game/defaultGameState";
import type { DataAdapter } from "../dataAdapter";
import type { MqttClientLike } from "../../protocol/mqtt/mqttTypes";
import type { ProtoCodec, ProtoMessageName } from "../../protocol/protobuf/protoCodec";
import type { OfficialMqttConfig } from "../../protocol/mqtt/officialMqttConfig";
import { applyOfficialMessageToGameState } from "../../protocol/official/officialMessageMapper";

// TODO: topic -> ProtoMessageName 映射需要以 2026 通信协议 V1.3.1 为准核对
const TOPIC_TO_MESSAGE_NAME: Record<string, ProtoMessageName> = {
  // "rmuc/game/status": "GameStatus",
  // "rmuc/robot/dynamic": "RobotDynamicStatus",
  // "rmuc/robot/position": "RobotPosition",
  // "rmuc/event": "Event",
  // "rmuc/penalty": "PenaltyInfo",
};

// 占位引用：后续接入真实 topic 订阅时启用
void applyOfficialMessageToGameState;
void TOPIC_TO_MESSAGE_NAME;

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

    // TODO: 为真实 topics 订阅，当前只预留结构
    // const topics = Object.keys(TOPIC_TO_MESSAGE_NAME);
    // for (const topic of topics) {
    //   const unsub = await this.mqttClient.subscribe(topic, (msg) =>
    //     this.handleMqttMessage(topic, msg)
    //   );
    //   this.unsubscribers.push(unsub);
    // }

    void this._config;
    void this._codec;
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

  // TODO: 接入真实 topic 订阅时启用
  // private handleMqttMessage(topic: string, message: MqttMessage): void {
  //   const messageName = TOPIC_TO_MESSAGE_NAME[topic];
  //   if (!messageName) return;
  //   const decoded = this._codec.decode(messageName, message.payload);
  //   this.snapshot = applyOfficialMessageToGameState({
  //     current: this.snapshot,
  //     messageName,
  //     decoded,
  //   });
  //   this._notifyListeners();
  // }

  private _notifyListeners(): void {
    for (const fn of this.listeners) {
      fn(this.snapshot);
    }
  }
}
