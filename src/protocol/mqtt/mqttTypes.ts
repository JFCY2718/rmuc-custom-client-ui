/**
 * MQTT 客户端占位接口
 *
 * 定义与具体 MQTT npm 包无关的抽象接口。
 * 后续可接入 mqtt.js、paho 或其他实现。
 */

export type MqttConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export type MqttMessage = {
  topic: string;
  payload: Uint8Array;
  receivedAt: number;
};

export interface MqttClientLike {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  publish(topic: string, payload: Uint8Array): Promise<void>;
  subscribe(topic: string, handler: (message: MqttMessage) => void): Promise<() => void>;
  getStatus(): MqttConnectionStatus;
}
