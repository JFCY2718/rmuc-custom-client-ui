/**
 * DryRunMqttClient — 官方配置演练 MQTT 客户端
 *
 * 实现 MqttClientLike，但不连接网络。
 * connect/disconnect/publish/subscribe 只记录日志。
 * 用于 Official lab dry-run。
 *
 * 与 FakeMqttClient 区分：
 * - FakeMqttClient 用于 DevOfficial 注入，支持 payload 回放
 * - DryRunMqttClient 用于 Official 配置演练，只记录操作日志
 *
 * DryRunMqttClient never touches network.
 */

import type { MqttClientLike, MqttConnectionStatus, MqttMessage } from "./mqttTypes";

export type DryRunLogEntry = {
  action: "connect" | "disconnect" | "publish" | "subscribe" | "unsubscribe";
  topic?: string;
  payloadLength?: number;
  timestamp: number;
};

export class DryRunMqttClient implements MqttClientLike {
  private status: MqttConnectionStatus = "idle";
  private logs: DryRunLogEntry[] = [];
  private subscriptions = new Map<string, (message: MqttMessage) => void>();

  async connect(): Promise<void> {
    this.status = "connecting";
    this.logs.push({
      action: "connect",
      timestamp: Date.now(),
    });
    // 模拟连接成功
    this.status = "connected";
  }

  async disconnect(): Promise<void> {
    this.logs.push({
      action: "disconnect",
      timestamp: Date.now(),
    });
    this.status = "disconnected";
    this.subscriptions.clear();
  }

  async publish(topic: string, payload: Uint8Array): Promise<void> {
    if (this.status !== "connected") {
      throw new Error("DryRunMqttClient: 未连接，无法 publish");
    }

    this.logs.push({
      action: "publish",
      topic,
      payloadLength: payload.length,
      timestamp: Date.now(),
    });
  }

  async subscribe(
    topic: string,
    handler: (message: MqttMessage) => void
  ): Promise<() => void> {
    if (this.status !== "connected") {
      throw new Error("DryRunMqttClient: 未连接，无法 subscribe");
    }

    this.subscriptions.set(topic, handler);
    this.logs.push({
      action: "subscribe",
      topic,
      timestamp: Date.now(),
    });

    // 返回 unsubscribe 函数
    return () => {
      this.subscriptions.delete(topic);
      this.logs.push({
        action: "unsubscribe",
        topic,
        timestamp: Date.now(),
      });
    };
  }

  getStatus(): MqttConnectionStatus {
    return this.status;
  }

  /**
   * 获取操作日志（只读副本）。
   */
  getLogs(): readonly DryRunLogEntry[] {
    return [...this.logs];
  }

  /**
   * 清空日志。
   */
  clearLogs(): void {
    this.logs = [];
  }
}
