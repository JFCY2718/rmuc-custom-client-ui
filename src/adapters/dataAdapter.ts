import type { GameState } from "../state/game/gameState";

/**
 * DataAdapter 接口
 *
 * 统一数据源抽象，后续 Mock / Replay / Official MQTT / UDP 都实现此接口。
 */
export interface DataAdapter {
  /** 适配器名称 */
  name: string;

  /** 连接数据源 */
  connect(): Promise<void>;

  /** 断开连接 */
  disconnect(): Promise<void>;

  /** 获取当前状态快照 */
  getSnapshot(): GameState;

  /** 订阅状态更新，返回取消订阅函数 */
  subscribe(listener: (state: GameState) => void): () => void;
}
