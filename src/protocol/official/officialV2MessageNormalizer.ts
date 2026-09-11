/**
 * Official V2.0.0 message normalizer
 *
 * ⚠️ V2.0.0 SPECIFIC: 处理 V2.0.0 协议的字段变更
 *
 * 主要变更（相对 V1.3.1）:
 * 1. GameStatus: 新增 game_result, end_reason; stage_countdown_sec/stage_elapsed_sec 改为 int32
 * 2. SentryStatusSync: V2.0.0 修订版本
 * 3. SentryCtrlCommand: V2.0.0 修订版本
 * 4. AirSupportStatusSync: V2.0.0 修订版本
 * 5. AirSupportCommand: V2.0.0 修订版本
 *
 * 其他消息与 candidate 版本相同，复用 officialCandidateMessageNormalizer
 */

import type { ProtoMessageName } from "../protobuf/protoCodec";
import { officialCandidateNormalizeMessage } from "./officialCandidateMessageNormalizer";

const GAME_RESULT_MAP: Record<number, string> = {
  0: "进行中",
  1: "红方胜",
  2: "蓝方胜",
  3: "平局",
};

const END_REASON_MAP: Record<number, string> = {
  0: "未结束",
  1: "时间到",
  2: "基地被摧毁",
  3: "投降",
  4: "裁判终止",
  5: "网络异常",
};

const SENTRY_COMMAND_TYPE_MAP: Record<number, string> = {
  1: "移动",
  2: "射击",
  3: "停止",
};

const AERIAL_STATUS_MAP: Record<number, string> = {
  0: "待命",
  1: "飞行中",
  2: "已降落",
};

const AIR_COMMAND_TYPE_MAP: Record<number, string> = {
  1: "起飞",
  2: "降落",
  3: "紧急停止",
};

function safeNumber(v: unknown, fallback: number = 0): number {
  return typeof v === "number" ? v : fallback;
}

function safeBool(v: unknown, fallback: boolean = false): boolean {
  return typeof v === "boolean" ? v : fallback;
}

/**
 * V2.0.0 消息归一化
 *
 * 对于 5 条变更的消息使用新逻辑，其他消息回退到 candidate normalizer
 */
export function officialV2NormalizeMessage(
  messageName: ProtoMessageName,
  decoded: unknown
): unknown {
  if (typeof decoded !== "object" || decoded === null) return null;
  const d = decoded as Record<string, unknown>;

  switch (messageName) {
    // V2.0.0 变更消息 #1: GameStatus
    case "GameStatus": {
      const gameResult = safeNumber(d.game_result);
      const endReason = safeNumber(d.end_reason);
      const isFinished = gameResult !== 0;

      return {
        phase: isFinished ? "finished" : getPhaseFromStage(safeNumber(d.current_stage)),
        remainingSeconds: safeNumber(d.stage_countdown_sec),
        economy: 0,
        gameResult: GAME_RESULT_MAP[gameResult] ?? "未知",
        endReason: END_REASON_MAP[endReason] ?? "未知",
        isFinished,
        currentRound: safeNumber(d.current_round),
        totalRounds: safeNumber(d.total_rounds),
        redScore: safeNumber(d.red_score),
        blueScore: safeNumber(d.blue_score),
        elapsedSeconds: safeNumber(d.stage_elapsed_sec),
        isPaused: safeBool(d.is_paused),
      };
    }

    // V2.0.0 变更消息 #2: SentryStatusSync
    case "SentryStatusSync":
      return {
        level: "info",
        text: `[哨兵状态] ID#${safeNumber(d.sentry_id)} HP:${safeNumber(d.current_health)}/${safeNumber(d.max_health)} ${safeBool(d.is_online) ? "在线" : "离线"}`,
      };

    // V2.0.0 变更消息 #3: SentryCtrlCommand
    case "SentryCtrlCommand": {
      const cmdType = safeNumber(d.command_type);
      const cmdDesc = SENTRY_COMMAND_TYPE_MAP[cmdType] ?? `命令#${cmdType}`;
      const paramBytes = d.param instanceof Uint8Array ? d.param.length : 0;
      return {
        level: "info",
        text: `[哨兵控制] ID#${safeNumber(d.sentry_id)} ${cmdDesc} 参数:${paramBytes}字节`,
      };
    }

    // V2.0.0 变更消息 #4: AirSupportStatusSync
    case "AirSupportStatusSync": {
      const status = safeNumber(d.aerial_status);
      const statusDesc = AERIAL_STATUS_MAP[status] ?? `状态#${status}`;
      return {
        level: "info",
        text: `[空中支援] ${statusDesc} 剩余飞行:${safeNumber(d.remaining_flight_seconds)}s 次数:${safeNumber(d.support_count)}/${safeNumber(d.max_support_count)} 冷却:${safeNumber(d.cooldown_seconds)}s`,
      };
    }

    // V2.0.0 变更消息 #5: AirSupportCommand
    case "AirSupportCommand": {
      const cmdType = safeNumber(d.command_type);
      const cmdDesc = AIR_COMMAND_TYPE_MAP[cmdType] ?? `命令#${cmdType}`;
      const hasTarget = cmdType === 1;
      const targetInfo = hasTarget
        ? ` 目标:(${safeNumber(d.target_x)},${safeNumber(d.target_y)})`
        : "";
      return {
        level: "info",
        text: `[空中支援指令] ${cmdDesc}${targetInfo}`,
      };
    }

    // 其他所有消息使用 candidate normalizer
    default:
      return officialCandidateNormalizeMessage(messageName, decoded);
  }
}

function getPhaseFromStage(stage: number): string {
  const STAGE_MAP: Record<number, string> = {
    0: "preparing",
    1: "self_check",
    2: "self_check",
    3: "countdown",
    4: "running",
    5: "finished",
  };
  return STAGE_MAP[stage] ?? "preparing";
}
