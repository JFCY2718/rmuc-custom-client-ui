import type { ProtoMessageName } from "../protobuf/protoCodec";
import { officialCandidateNormalizeMessage } from "./officialCandidateMessageNormalizer";

// V2.0.0 PDF pp.51-52, 70-74 (printed). Never infer completion from game_result.
export const V2_STAGES = [
  "preparing",
  "preparing",
  "self_check",
  "countdown",
  "running",
  "finished",
] as const;
const RESULTS: Record<number, string> = { 0: "平局", 1: "红方胜", 2: "蓝方胜" };
const REASONS: Record<number, string> = {
  1: "基地被摧毁",
  2: "基地剩余血量",
  3: "前哨站剩余血量",
  4: "前哨站是否被击毁过",
  5: "全队总攻击伤害",
  6: "全队机器人总剩余血量",
  7: "平局",
  8: "异常终止",
  9: "主裁判手动判定胜负",
};
export const SENTRY_COMMANDS: Record<number, string> = {
  1: "补血点补弹",
  3: "远程补弹",
  4: "远程回血",
  5: "确认复活",
  6: "花费金币复活",
  7: "进攻姿态",
  8: "防御姿态",
  9: "移动姿态",
  10: "强化进攻姿态",
  11: "强化防御姿态",
  12: "强化移动姿态",
};
export const AIR_COMMANDS: Record<number, string> = {
  0: "取消空中支援",
  1: "免费呼叫空中支援",
  2: "花费金币呼叫空中支援",
  3: "花费金币解除反制",
};
export function officialV2NormalizeMessage(
  messageName: ProtoMessageName,
  decoded: unknown
): unknown {
  if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) return null;
  const d = decoded as Record<string, unknown>;
  const number = (key: string) =>
    typeof d[key] === "number" && Number.isFinite(d[key]) ? (d[key] as number) : 0;
  const event = (text: string) => ({ level: "info", text });
  switch (messageName) {
    case "GameStatus": {
      const isFinished = d.current_stage === 5;
      return {
        ...(typeof d.current_stage === "number" && V2_STAGES[d.current_stage]
          ? { phase: V2_STAGES[d.current_stage] }
          : {}),
        ...(typeof d.stage_countdown_sec === "number"
          ? { remainingSeconds: d.stage_countdown_sec }
          : {}),
        gameResult: isFinished ? (RESULTS[number("game_result")] ?? "未知") : "进行中",
        endReason: isFinished ? (REASONS[number("end_reason")] ?? "未知") : "未结束",
        isFinished,
        currentRound: number("current_round"),
        totalRounds: number("total_rounds"),
        redScore: number("red_score"),
        blueScore: number("blue_score"),
        elapsedSeconds: number("stage_elapsed_sec"),
        isPaused: d.is_paused === true,
      };
    }
    case "SentryStatusSync":
      return event(
        `[哨兵姿态] ${{ 1: "进攻", 2: "防御", 3: "移动" }[number("posture_id")] ?? "未知"} ${d.is_weakened ? "弱化" : ""} ${d.is_powered ? "强化" : ""}`
      );
    case "SentryCtrlCommand":
      return event(`[哨兵控制] ${SENTRY_COMMANDS[number("command_id")] ?? "无效指令"}`);
    case "SentryCtrlResult":
      return {
        level: number("result_code") === 0 ? "info" : "warning",
        text: `[哨兵回执] 指令 ${number("command_id")} 结果 ${number("result_code")}`,
      };
    case "AirSupportCommand":
      return event(`[空中支援指令] ${AIR_COMMANDS[number("command_id")] ?? "未知"}`);
    case "AirSupportStatusSync":
      return event(
        `[空中支援] ${number("airsupport_status") === 1 ? "进行中" : "未进行"} 免费剩余 ${number("left_time")}s 花费 ${number("cost_coins")} 金币 被照射 ${number("is_being_targeted")} 发射机构状态 ${number("shooter_status")}`
      );
    default:
      return officialCandidateNormalizeMessage(messageName, decoded);
  }
}
