/**
 * MqttJsClientAdapter — MQTT.js 客户端适配器
 *
 * 实现 MqttClientLike 接口，提供 MQTT.js 的 lab-only scaffold。
 * 默认 disabled，不得自动连接。
 *
 * 如果 enabled=false，connect() 必须失败并给出明确 reason。
 * 如果 dryRunOnly=true，connect() 不得触网。
 * 如果没有安装 mqtt 包，则文件不得破坏 build。
 *
 * lab-only scaffold, not competition-ready
 */

import type { MqttClientLike, MqttConnectionStatus, MqttMessage } from "./mqttTypes";
import type { OfficialMqttConfig } from "./officialMqttConfig";

export type MqttJsClientAdapterParams = {
  enabled: boolean;
  dryRunOnly: boolean;
  config: OfficialMqttConfig;
};

export class MqttJsClientAdapter implements MqttClientLike {
  private status: MqttConnectionStatus = "idle";
  private enabled: boolean;
  private dryRunOnly: boolean;
  private config: OfficialMqttConfig;
  private subscriptions = new Map<string, (message: MqttMessage) => void>();

  constructor(params: MqttJsClientAdapterParams) {
    this.enabled = params.enabled;
    this.dryRunOnly = params.dryRunOnly;
    this.config = params.config;
  }

  async connect(): Promise<void> {
    // 检查是否启用
    if (!this.enabled) {
      throw new Error(
        "MqttJsClientAdapter: 未启用 (enabled=false)。" +
        "需要显式启用并通过 OfficialReadiness + OfficialLabGate 检查。"
      );
    }

    // 检查是否 dry-run only
    if (this.dryRunOnly) {
      this.status = "connecting";
      // dry-run 模式：不触网，只记录日志
      console.debug(
        "[MqttJsClientAdapter] dry-run 模式：不连接网络",
        `host=${this.config.host}:${this.config.port}`
      );
      this.status = "connected";
      return;
    }

    // 真实连接 - 当前不应该到达这里
    throw new Error(
      "MqttJsClientAdapter: 真实连接模式当前未实现。" +
      "mqtt.js 未安装，或需要 Tauri/Node bridge。"
    );
  }

  async disconnect(): Promise<void> {
    this.status = "disconnected";
    this.subscriptions.clear();
  }

  async publish(topic: string, payload: Uint8Array): Promise<void> {
    if (this.status !== "connected") {
      throw new Error("MqttJsClientAdapter: 未连接，无法 publish");
    }

    if (this.dryRunOnly) {
      console.debug(
        "[MqttJsClientAdapter] dry-run publish",
        `topic=${topic} payload=${payload.length}B`
      );
      return;
    }

    throw new Error("MqttJsClientAdapter: 真实 publish 当前未实现");
  }

  async subscribe(
    topic: string,
    handler: (message: MqttMessage) => void
  ): Promise<() => void> {
    if (this.status !== "connected") {
      throw new Error("MqttJsClientAdapter: 未连接，无法 subscribe");
    }

    this.subscriptions.set(topic, handler);

    if (this.dryRunOnly) {
      console.debug(
        "[MqttJsClientAdapter] dry-run subscribe",
        `topic=${topic}`
      );
    }

    // 返回 unsubscribe 函数
    return () => {
      this.subscriptions.delete(topic);
    };
  }

  getStatus(): MqttConnectionStatus {
    return this.status;
  }

  /**
   * 检查是否启用。
   */
  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * 检查是否 dry-run only。
   */
  isDryRunOnly(): boolean {
    return this.dryRunOnly;
  }
}
