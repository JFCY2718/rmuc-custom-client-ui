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

export type DevCodecMode = "json" | "protobuf-dev";

/**
 * DEV ONLY：将 protobuf dev codec 解码的 snake_case 字段转换为
 * officialMessageMapper 期望的 normalized 格式。
 *
 * ProtobufJsDevCodec 使用 keepCase: true，解码输出为 proto 原始字段名
 * （如 current_stage、stage_countdown_sec），而 mapper 期望的格式为
 * camelCase（如 phase、remainingSeconds）。
 */
function normalizeDevProtoOutput(
  messageName: ProtoMessageName,
  decoded: unknown
): unknown {
  if (typeof decoded !== "object" || decoded === null) return decoded;
  const d = decoded as Record<string, unknown>;

  switch (messageName) {
    case "GameStatus": {
      const stageMap: Record<number, string> = {
        0: "preparing",
        1: "self_check",
        2: "self_check",
        3: "countdown",
        4: "running",
        5: "finished",
      };
      return {
        phase: stageMap[d.current_stage as number] ?? "preparing",
        remainingSeconds: d.stage_countdown_sec ?? 0,
        economy: 0,
      };
    }
    case "GlobalUnitStatus":
      return {
        teamSide: "red",
        economy: 0,
        baseHp: d.base_health ?? 0,
        baseMaxHp: 1500,
        outpostHp: d.outpost_health ?? 0,
        outpostMaxHp: 750,
        aerialStatus: "unavailable",
        remainingFlightSeconds: 0,
        supportCount: 0,
        maxSupportCount: 0,
      };
    case "RobotPosition":
      return {
        robotId: robotIdFromProtoId(d.robot_id as number),
        x: d.x ?? 0,
        y: d.y ?? 0,
        yaw: d.yaw ?? 0,
      };
    case "RobotDynamicStatus":
      return {
        robotId: "hero",
        hp: d.current_health ?? 0,
        maxHp: 500,
        heat: d.current_heat ?? 0,
        heatLimit: 120,
        energy: d.current_chassis_energy ?? 0,
        ammo: d.remaining_ammo ?? 0,
        online: true,
      };
    case "Event":
      return {
        level: "info",
        text: `[Proto Event] id=${d.event_id} param=${d.param ?? ""}`,
      };
    default:
      return decoded;
  }
}

/**
 * DEV ONLY：将 proto robot_id 数字映射为 RobotId 字符串。
 */
function robotIdFromProtoId(id: number | undefined): string {
  const map: Record<number, string> = {
    1: "hero",
    2: "engineer",
    3: "infantry1",
    4: "infantry2",
    5: "infantry3",
    7: "sentry",
    6: "aerial",
  };
  return map[id ?? 0] ?? "hero";
}

export function createDevOfficialAdapter(codecMode: DevCodecMode = "json") {
  const fakeMqttClient = new FakeMqttClient();

  let codec: ProtoCodec;
  if (codecMode === "protobuf-dev") {
    codec = createProtobufJsDevCodec();
  } else {
    codec = new DevJsonProtoCodec();
  }

  // 创建一个包装 codec，在 protobuf-dev 模式下自动 normalize 解码输出
  const wrappedCodec: ProtoCodec = {
    encode(messageName: ProtoMessageName, value: unknown): Uint8Array {
      return codec.encode(messageName, value);
    },
    decode(messageName: ProtoMessageName, payload: Uint8Array): unknown {
      const decoded = codec.decode(messageName, payload);
      if (codecMode === "protobuf-dev") {
        return normalizeDevProtoOutput(messageName, decoded);
      }
      return decoded;
    },
  };

  // 创建自定义 adapter，使用 wrappedCodec 替代直接调用 applyOfficialMessageToGameState
  const adapter = new OfficialMqttProtoAdapter({
    mqttClient: fakeMqttClient,
    codec: wrappedCodec,
  });

  return { adapter, fakeMqttClient, codec, codecMode };
}
