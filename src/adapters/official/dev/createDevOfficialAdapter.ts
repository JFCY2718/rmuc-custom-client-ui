/**
 * createDevOfficialAdapter — 开发调试用适配器工厂
 *
 * ⚠️ DEV ONLY：创建 FakeMqttClient + DevJsonProtoCodec + OfficialMqttProtoAdapter，
 * 用于本地协议链路调试。不可用于比赛。
 */

import { FakeMqttClient } from "../../../protocol/mqtt/dev/fakeMqttClient";
import { DevJsonProtoCodec } from "../../../protocol/protobuf/dev/devJsonProtoCodec";
import { OfficialMqttProtoAdapter } from "../officialMqttProtoAdapter";

export function createDevOfficialAdapter() {
  const fakeMqttClient = new FakeMqttClient();
  const codec = new DevJsonProtoCodec();
  const adapter = new OfficialMqttProtoAdapter({
    mqttClient: fakeMqttClient,
    codec,
  });

  return { adapter, fakeMqttClient, codec };
}
