/**
 * Dev-only ProtoBuf codec using protobufjs.
 *
 * This is NOT an official codec. It uses a pre-loaded protobufjs Root
 * for local encode/decode verification only.
 *
 * Do NOT use for competition or official server connection.
 */

import protobufjs from "protobufjs";
import type { ProtoCodec, ProtoMessageName } from "../protoCodec";

// Map from ProtoCodec message names to rmuc.dev package message names
const MESSAGE_MAP: Record<string, string> = {
  GameStatus: "rmuc.dev.GameStatus",
  GlobalUnitStatus: "rmuc.dev.GlobalUnitStatus",
  RobotDynamicStatus: "rmuc.dev.RobotDynamicStatus",
  RobotPosition: "rmuc.dev.RobotPosition",
  Event: "rmuc.dev.Event",
  PenaltyInfo: "rmuc.dev.PenaltyInfo",
  MapClickInfo: "rmuc.dev.MapClickInfo",
  MapClickCmd: "rmuc.dev.MapClickCmd",
  RobotPerformanceSelectionCommand: "rmuc.dev.RobotPerformanceSelectionCommand",
  DartCommand: "rmuc.dev.DartCommand",
  SentryCtrlCommand: "rmuc.dev.SentryCtrlCommand",
  AirSupportCommand: "rmuc.dev.AirSupportCommand",
  RobotStaticStatus: "rmuc.dev.RobotStaticStatus",
  RobotModuleStatus: "rmuc.dev.RobotModuleStatus",
  RobotInjuryStat: "rmuc.dev.RobotInjuryStat",
  RobotRespawnStatus: "rmuc.dev.RobotRespawnStatus",
  GlobalLogisticsStatus: "rmuc.dev.GlobalLogisticsStatus",
  GlobalSpecialMechanism: "rmuc.dev.GlobalSpecialMechanism",
};

export class ProtobufJsDevCodec implements ProtoCodec {
  private root: protobufjs.Root;

  constructor(root: protobufjs.Root) {
    this.root = root;
  }

  private resolveType(messageName: string): protobufjs.Type {
    const fullName = MESSAGE_MAP[messageName];
    if (!fullName) {
      throw new Error(
        `[ProtobufJsDevCodec] Unknown message name: ${messageName}. ` +
          `Known messages: ${Object.keys(MESSAGE_MAP).join(", ")}`
      );
    }
    const type = this.root.lookupType(fullName);
    if (!type) {
      throw new Error(`[ProtobufJsDevCodec] Message type not found in proto: ${fullName}`);
    }
    return type;
  }

  encode(messageName: ProtoMessageName, value: unknown): Uint8Array {
    const type = this.resolveType(messageName);
    const errMsg = type.verify(value as object);
    if (errMsg) {
      throw new Error(`[ProtobufJsDevCodec] Verification failed for ${messageName}: ${errMsg}`);
    }
    const message = type.create(value as object);
    const buffer = type.encode(message).finish();
    // Ensure we return Uint8Array, not Buffer (Node.js specific)
    return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  }

  decode(messageName: ProtoMessageName, payload: Uint8Array): unknown {
    const type = this.resolveType(messageName);
    return type.toObject(type.decode(payload), { defaults: true, longs: String, bytes: String });
  }
}
