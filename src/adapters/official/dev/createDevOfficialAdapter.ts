/**
 * createDevOfficialAdapter — 开发调试用适配器工厂
 *
 * ⚠️ DEV ONLY：创建 FakeMqttClient + codec + OfficialMqttProtoAdapter，
 * 用于本地协议链路调试。不可用于比赛。
 *
 * 支持 codecMode：
 * - "json"（默认）：使用 DevJsonProtoCodec，payload 为 JSON 格式
 * - "protobuf-dev"：使用 ProtobufJsDevCodec，payload 为 protobuf 二进制
 * - "protobuf-official-candidate"：使用 ProtobufJsOfficialCandidateCodec，payload 为 official-candidate protobuf 二进制
 */

import { createOfficialV2Codec } from "../../../protocol/protobuf/official-v2/createOfficialV2Codec";
import { FakeMqttClient } from "../../../protocol/mqtt/dev/fakeMqttClient";
import { DevJsonProtoCodec } from "../../../protocol/protobuf/dev/devJsonProtoCodec";
import { createProtobufJsDevCodec } from "../../../protocol/protobuf/dev/createProtobufJsDevCodec";
import { createProtobufJsOfficialCandidateCodec } from "../../../protocol/protobuf/official-candidate/createProtobufJsOfficialCandidateCodec";
import { OfficialMqttProtoAdapter } from "../officialMqttProtoAdapter";
import type { ProtoCodec, ProtoMessageName } from "../../../protocol/protobuf/protoCodec";
import { devNormalizeMessage } from "../../../protocol/official/devMessageNormalizer";
import { officialCandidateNormalizeMessage } from "../../../protocol/official/officialCandidateMessageNormalizer";
import { officialV2NormalizeMessage } from "../../../protocol/official/officialV2MessageNormalizer";

export type DevCodecMode =
  "json" | "protobuf-dev" | "protobuf-official-candidate" | "protobuf-official-v2";

export function createDevOfficialAdapter(codecMode: DevCodecMode = "json") {
  const fakeMqttClient = new FakeMqttClient();

  let codec: ProtoCodec;
  if (codecMode === "protobuf-dev") {
    codec = createProtobufJsDevCodec();
  } else if (codecMode === "protobuf-official-candidate") {
    codec = createProtobufJsOfficialCandidateCodec();
  } else if (codecMode === "protobuf-official-v2") {
    codec = createOfficialV2Codec();
  } else {
    codec = new DevJsonProtoCodec();
  }

  const wrappedCodec: ProtoCodec = {
    encode(messageName: ProtoMessageName, value: unknown): Uint8Array {
      return codec.encode(messageName, value);
    },
    decode(messageName: ProtoMessageName, payload: Uint8Array): unknown {
      const decoded = codec.decode(messageName, payload);
      if (codecMode === "protobuf-dev") {
        return devNormalizeMessage(messageName, decoded) ?? decoded;
      }
      if (codecMode === "protobuf-official-candidate") {
        return officialCandidateNormalizeMessage(messageName, decoded) ?? decoded;
      }
      if (codecMode === "protobuf-official-v2") {
        return officialV2NormalizeMessage(messageName, decoded) ?? decoded;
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
