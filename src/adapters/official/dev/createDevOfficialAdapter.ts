/**
 * createDevOfficialAdapter — 开发调试用适配器工厂
 *
 * ⚠️ DEV ONLY：创建 FakeMqttClient + codec + OfficialMqttProtoAdapter，
 * 用于本地协议链路调试。不可用于比赛。
 *
 * 支持 codecMode：
 * - "json"（默认）：使用 DevJsonProtoCodec，payload 为 JSON 格式
 * - "protobuf-dev"：使用 ProtobufJsDevCodec，payload 为 protobuf 二进制
 */

import { FakeMqttClient } from "../../../protocol/mqtt/dev/fakeMqttClient";
import { DevJsonProtoCodec } from "../../../protocol/protobuf/dev/devJsonProtoCodec";
import { createProtobufJsDevCodec } from "../../../protocol/protobuf/dev/createProtobufJsDevCodec";
import { OfficialMqttProtoAdapter } from "../officialMqttProtoAdapter";
import type { ProtoCodec, ProtoMessageName } from "../../../protocol/protobuf/protoCodec";
import { devNormalizeMessage } from "../../../protocol/official/devMessageNormalizer";

export type DevCodecMode = "json" | "protobuf-dev";

export function createDevOfficialAdapter(codecMode: DevCodecMode = "json") {
  const fakeMqttClient = new FakeMqttClient();

  let codec: ProtoCodec;
  if (codecMode === "protobuf-dev") {
    codec = createProtobufJsDevCodec();
  } else {
    codec = new DevJsonProtoCodec();
  }

  // 包装 codec：在 protobuf-dev 模式下自动 normalize 解码输出
  const wrappedCodec: ProtoCodec = {
    encode(messageName: ProtoMessageName, value: unknown): Uint8Array {
      return codec.encode(messageName, value);
    },
    decode(messageName: ProtoMessageName, payload: Uint8Array): unknown {
      const decoded = codec.decode(messageName, payload);
      if (codecMode === "protobuf-dev") {
        return devNormalizeMessage(messageName, decoded) ?? decoded;
      }
      return decoded;
    },
  };

  const adapter = new OfficialMqttProtoAdapter({
    mqttClient: fakeMqttClient,
    codec: wrappedCodec,
  });

  return { adapter, fakeMqttClient, codec, codecMode };
}
