/**
 * 官方消息 -> GameState 映射占位
 *
 * ⚠️ 当前 mapper 是空壳，不能用于真实比赛。
 * 当前不做真实字段映射，只返回 current 或 default clone。
 * 后续需要根据 2026 通信协议 V1.3.1 的 ProtoBuf 定义实现真实映射。
 *
 * TODO 列表（按优先级）：
 *
 * 1. GameStatus -> match
 *    - phase（比赛阶段）
 *    - remainingSeconds（剩余时间）
 *
 * 2. GlobalUnitStatus -> GameState.global
 *    - redBaseHp / blueBaseHp -> global.base.hp（己方）/ 对手基地
 *    - redOutpostHp / blueOutpostHp -> global.outpost.hp（己方）/ 对手前哨站
 *    - economy -> global.economy（必要时同步 match.economy）
 *    - aerial 相关字段 -> global.aerial
 *    - teamSide -> global.teamSide
 *    - 其他队伍全局状态待核对
 *
 *    注意：economy 同时存在于 match 和 global 是过渡状态。
 *    match.economy 保留兼容现有 UI；global.economy 作为官方映射目标。
 *    后续官方接入时统一到 global.economy。
 *
 * 3. RobotDynamicStatus -> robot hp / heat / level / buffs
 *    - hp -> robots[id].hp
 *    - heat -> robots[id].heat
 *    - level -> robots[id].level
 *    - buffs -> robots[id].buffs
 *
 * 4. RobotPosition -> robot coordinates
 *    - x / y / yaw -> robots[id].x / y / yaw
 *
 * 5. Event / PenaltyInfo -> event stream
 *    - 事件追加到 events 数组
 *    - 判罚信息映射为 warning / critical 级别事件
 */

import type { GameState } from "../../state/game/gameState";
import { defaultGameState } from "../../state/game/defaultGameState";
import type { ProtoMessageName } from "../protobuf/protoCodec";

export function applyOfficialMessageToGameState(params: {
  current: GameState;
  messageName: ProtoMessageName;
  decoded: unknown;
}): GameState {
  // 当前占位：返回 current，不做真实映射
  void params.messageName;
  void params.decoded;
  return params.current ?? structuredClone(defaultGameState);
}
