/**
 * FakeMqttClient — 开发调试用 MQTT 客户端
 *
 * ⚠️ DEV ONLY：仅用于本地开发调试，不可用于比赛。
 * 不连接任何网络，内部维护消息路由和发布记录。
 */

import type { MqttClientLike, MqttConnectionStatus, MqttMessage } from "../mqttTypes";

type TopicHandler = (message: MqttMessage) => void;

export class FakeMqttClient implements MqttClientLike {
  private status: MqttConnectionStatus = "idle";
  private subscriptions = new Map<string, Set<TopicHandler>>();
  private published: Array<{ topic: string; payload: Uint8Array; at: number }> = [];

  async connect(): Promise<void> {
    this.status = "connected";
  }

  async disconnect(): Promise<void> {
    this.status = "disconnected";
    this.subscriptions.clear();
  }

  async publish(topic: string, payload: Uint8Array): Promise<void> {
    if (this.status !== "connected") {
      throw new Error("[FakeMqttClient] 未连接，无法 publish");
    }
    this.published.push({ topic, payload, at: Date.now() });

    // 本地回环：触发同一 topic 的订阅者
    const handlers = this.subscriptions.get(topic);
    if (handlers) {
      const message: MqttMessage = { topic, payload, receivedAt: Date.now() };
      for (const handler of handlers) {
        handler(message);
      }
    }
  }

  async subscribe(topic: string, handler: TopicHandler): Promise<() => void> {
    if (!this.subscriptions.has(topic)) {
      this.subscriptions.set(topic, new Set());
    }
    this.subscriptions.get(topic)!.add(handler);

    return () => {
      this.subscriptions.get(topic)?.delete(handler);
    };
  }

  getStatus(): MqttConnectionStatus {
    return this.status;
  }

  /**
   * DEV ONLY：手动注入一条消息，触发所有订阅该 topic 的 handler。
   * 用于模拟服务端推送，不经过网络。
   */
  injectMessage(topic: string, payload: Uint8Array): void {
    const handlers = this.subscriptions.get(topic);
    if (!handlers || handlers.size === 0) return;

    const message: MqttMessage = { topic, payload, receivedAt: Date.now() };
    for (const handler of handlers) {
      handler(message);
    }
  }

  getPublishedMessages(): Array<{ topic: string; payload: Uint8Array; at: number }> {
    return [...this.published];
  }

  clearPublishedMessages(): void {
    this.published = [];
  }
}
