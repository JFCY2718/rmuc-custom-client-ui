/**
 * 官方消息 -> GameState 映射占位
 *
 * 当前不做真实字段映射，只返回 current 或 default clone。
 * 后续需要根据 2026 通信协议 V1.3.1 的 ProtoBuf 定义实现真实映射。
 *
 * TODO: 后续要映射的消息：
 *   GameStatus -> match
 *   RobotDynamicStatus -> robots（血量、热量等）
 *   RobotPosition -> robots position
 *   Event / PenaltyInfo -> events
 *   GlobalUnitStatus -> global / team state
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
