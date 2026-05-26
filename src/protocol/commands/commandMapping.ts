/**
 * CommandIntent -> OfficialCommandEnvelope 映射
 *
 * 将内部 CommandIntent 转换为官方命令信封。
 * 当前为占位骨架，不发送真实 MQTT。
 */

import type { CommandIntent } from "../../commands/commandIntent";
import { TOPICS } from "../topics";
import type { OfficialCommandEnvelope, OfficialCommandType } from "./officialCommandTypes";

const INTENT_TO_OFFICIAL_TYPE: Record<string, OfficialCommandType> = {
  PERFORMANCE_SELECT: "RobotPerformanceSelectionCommand",
  PROJECTILE_EXCHANGE: "ProjectileExchangeCommand_UNVERIFIED",
  AIR_SUPPORT: "AirSupportCommand",
  DART_COMMAND: "DartCommand",
  SENTRY_CONTROL: "SentryCtrlCommand",
  MAP_CLICK: "MapClickCmd",
};

const OFFICIAL_TOPIC_MAP: Record<OfficialCommandType, string> = {
  RobotPerformanceSelectionCommand: TOPICS.RobotPerformanceSelectionCommand,
  // ⚠️ UNVERIFIED: 需要根据 2026 通信协议 V1.3.1 核对实际 topic，不得用于正式发送
  ProjectileExchangeCommand_UNVERIFIED: TOPICS.ProjectileExchangeCommand_UNVERIFIED,
  AirSupportCommand: TOPICS.AirSupportCommand,
  DartCommand: TOPICS.DartCommand,
  SentryCtrlCommand: TOPICS.SentryCtrlCommand,
  MapClickCmd: TOPICS.MapClickCmd,
};

function makeEnvelopeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `env-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function validateMapClickPayload(payload: Record<string, unknown>): string | null {
  if (typeof payload.x !== "number" || typeof payload.y !== "number") {
    return "MapClick payload 必须包含 number 类型的 x 和 y";
  }
  return null;
}

export type MappingResult =
  | { ok: true; envelope: OfficialCommandEnvelope }
  | { ok: false; reason: string };

export function mapIntentToEnvelope(intent: CommandIntent): MappingResult {
  const officialType = INTENT_TO_OFFICIAL_TYPE[intent.type];
  if (!officialType) {
    return { ok: false, reason: `未知的 CommandIntent type: ${intent.type}` };
  }

  const topic = OFFICIAL_TOPIC_MAP[officialType];

  // MAP_CLICK payload 基本校验
  if (intent.type === "MAP_CLICK") {
    const error = validateMapClickPayload(intent.payload);
    if (error) return { ok: false, reason: error };
  }

  // 高风险命令保留 payload 原样，加上 sourceIntentType
  const payload =
    intent.type === "MAP_CLICK"
      ? { ...intent.payload }
      : { ...intent.payload, sourceIntentType: intent.type };

  const envelope: OfficialCommandEnvelope = {
    id: makeEnvelopeId(),
    type: officialType,
    topic,
    payload,
    createdAt: Date.now(),
  };

  return { ok: true, envelope };
}
