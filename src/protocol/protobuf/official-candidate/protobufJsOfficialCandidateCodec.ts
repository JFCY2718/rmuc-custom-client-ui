/**
 * Official-candidate ProtoBuf codec using protobufjs.
 *
 * This is NOT an official codec. It uses the official-candidate proto schema
 * derived from PDF field audit for local encode/decode verification only.
 *
 * Do NOT use for competition or official server connection.
 * Do NOT move to src/protocol/protobuf/official/.
 */

import protobufjs from "protobufjs";
import type { ProtoCodec, ProtoMessageName } from "../protoCodec";

const MESSAGE_MAP: Record<string, string> = {
  GameStatus: "rmuc.official_candidate.GameStatus",
  GlobalUnitStatus: "rmuc.official_candidate.GlobalUnitStatus",
  RobotDynamicStatus: "rmuc.official_candidate.RobotDynamicStatus",
  RobotPosition: "rmuc.official_candidate.RobotPosition",
  Event: "rmuc.official_candidate.Event",
  PenaltyInfo: "rmuc.official_candidate.PenaltyInfo",
  MapClickInfo: "rmuc.official_candidate.MapClickInfo",
  MapClickCmd: "rmuc.official_candidate.MapClickCmd",
  RobotPerformanceSelectionCommand: "rmuc.official_candidate.RobotPerformanceSelectionCommand",
  DartCommand: "rmuc.official_candidate.DartCommand",
  SentryCtrlCommand: "rmuc.official_candidate.SentryCtrlCommand",
  AirSupportCommand: "rmuc.official_candidate.AirSupportCommand",
  RobotStaticStatus: "rmuc.official_candidate.RobotStaticStatus",
  RobotModuleStatus: "rmuc.official_candidate.RobotModuleStatus",
  RobotInjuryStat: "rmuc.official_candidate.RobotInjuryStat",
  RobotRespawnStatus: "rmuc.official_candidate.RobotRespawnStatus",
  GlobalLogisticsStatus: "rmuc.official_candidate.GlobalLogisticsStatus",
  GlobalSpecialMechanism: "rmuc.official_candidate.GlobalSpecialMechanism",
  Buff: "rmuc.official_candidate.Buff",
  RadarInfoToClient: "rmuc.official_candidate.RadarInfoToClient",
  SentryStatusSync: "rmuc.official_candidate.SentryStatusSync",
  DartSelectTargetStatusSync: "rmuc.official_candidate.DartSelectTargetStatusSync",
  SentryCtrlResult: "rmuc.official_candidate.SentryCtrlResult",
  AirSupportStatusSync: "rmuc.official_candidate.AirSupportStatusSync",
};

export class ProtobufJsOfficialCandidateCodec implements ProtoCodec {
  private root: protobufjs.Root;

  private namespace: string;
  constructor(root: protobufjs.Root, namespace = "rmuc.official_candidate") {
    this.namespace = namespace;
    this.root = root;
  }

  private resolveType(messageName: string): protobufjs.Type {
    if (this.namespace === "rmuc.official_v2" && messageName === "RadarInfoToClient") {
      throw new Error("RadarInfoToClient PDF declaration is incomplete; wire evidence required");
    }
    const fullName =
      this.namespace === "rmuc.official_candidate"
        ? MESSAGE_MAP[messageName]
        : `${this.namespace}.${messageName}`;
    if (!fullName) {
      throw new Error(
        `[ProtobufJsOfficialCandidateCodec] Unknown message name: ${messageName}. ` +
          `Known messages: ${Object.keys(MESSAGE_MAP).join(", ")}`
      );
    }
    const type = this.root.lookupType(fullName);
    if (!type) {
      throw new Error(
        `[ProtobufJsOfficialCandidateCodec] Message type not found in proto: ${fullName}`
      );
    }
    return type;
  }

  encode(messageName: ProtoMessageName, value: unknown): Uint8Array {
    const type = this.resolveType(messageName);
    if (this.namespace !== "rmuc.official_candidate") {
      if (!value || typeof value !== "object" || Array.isArray(value))
        throw new Error("Expected a message object");
      for (const key of Object.keys(value))
        if (!type.fields[key]) throw new Error(`Unknown ${messageName} field: ${key}`);
    }
    const errMsg = type.verify(value as object);
    if (errMsg) {
      throw new Error(
        `[ProtobufJsOfficialCandidateCodec] Verification failed for ${messageName}: ${errMsg}`
      );
    }
    const message = type.create(value as object);
    const buffer = type.encode(message).finish();
    // Ensure we return Uint8Array, not Buffer (Node.js specific)
    return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  }

  decode(messageName: ProtoMessageName, payload: Uint8Array): unknown {
    const type = this.resolveType(messageName);
    const message = type.decode(payload);
    return this.namespace === "rmuc.official_candidate"
      ? type.toObject(message, { defaults: true, longs: String, bytes: String })
      : type.toObject(message, { longs: String, defaults: false });
  }
}
