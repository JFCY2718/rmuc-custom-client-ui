/**
 * Official Adapter Factory — 官方适配器工厂
 *
 * 创建 Official adapter 实例。
 * 支持 "dry-run"、"real-disabled" 和 "mqttjs-lab-disabled" 三种模式。
 *
 * dry-run 返回：
 * - adapter (占位)
 * - mqttClient: DryRunMqttClient
 * - codec: PlaceholderProtoCodec
 * - mode: "dry-run"
 *
 * real-disabled 永远不创建真实网络 client，并返回 disabled reason。
 *
 * mqttjs-lab-disabled 可以创建 MqttJsClientAdapter，但必须 enabled=false 或 dryRunOnly=true。
 *
 * 真实 MQTT client 尚未实现。
 */

import type { MqttClientLike } from "../../protocol/mqtt/mqttTypes";
import { DryRunMqttClient } from "../../protocol/mqtt/dryRunMqttClient";
import { MqttJsClientAdapter } from "../../protocol/mqtt/mqttJsClientAdapter";
import { defaultOfficialMqttConfig } from "../../protocol/mqtt/officialMqttConfig";
import { PlaceholderProtoCodec } from "../../protocol/protobuf/protoCodec";

export type OfficialAdapterMode = "dry-run" | "real-disabled" | "mqttjs-lab-disabled";

export type OfficialAdapterResult = {
  adapter: null; // 占位，真实 adapter 尚未实现
  mqttClient: MqttClientLike;
  codec: PlaceholderProtoCodec;
  mode: OfficialAdapterMode;
  disabledReason?: string;
};

/**
 * 创建 Official adapter。
 *
 * @param mode "dry-run" | "real-disabled" | "mqttjs-lab-disabled"
 * @returns OfficialAdapterResult
 */
export function createOfficialAdapter(mode: OfficialAdapterMode): OfficialAdapterResult {
  if (mode === "real-disabled") {
    return {
      adapter: null,
      mqttClient: new DryRunMqttClient(), // 使用 dry-run client 作为占位
      codec: new PlaceholderProtoCodec(),
      mode: "real-disabled",
      disabledReason: "真实 MQTT client 尚未实现，topic/proto 未确认",
    };
  }

  if (mode === "mqttjs-lab-disabled") {
    // mqttjs-lab-disabled 模式：创建 MqttJsClientAdapter，但必须 disabled
    return {
      adapter: null,
      mqttClient: new MqttJsClientAdapter({
        enabled: false, // 必须 disabled
        dryRunOnly: true, // 必须 dry-run only
        config: defaultOfficialMqttConfig,
      }),
      codec: new PlaceholderProtoCodec(),
      mode: "mqttjs-lab-disabled",
      disabledReason:
        "MQTT.js lab-disabled 模式：需要显式启用并通过 OfficialReadiness + OfficialLabGate 检查",
    };
  }

  // dry-run 模式
  return {
    adapter: null,
    mqttClient: new DryRunMqttClient(),
    codec: new PlaceholderProtoCodec(),
    mode: "dry-run",
  };
}
