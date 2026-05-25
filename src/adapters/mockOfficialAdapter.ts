import type { GameState } from "../state/game/gameState";
import type { DataAdapter } from "./dataAdapter";
import { generateMockGameState } from "./mockGameStateGenerator";

/**
 * MockOfficialAdapter
 *
 * 生成动态 GameState，复用 mockPreviewData 的逻辑。
 * 后续 OfficialMqttProtoAdapter 可以替换此适配器。
 */
export class MockOfficialAdapter implements DataAdapter {
  name = "mock-official";
  private state: GameState = generateMockGameState();
  private listeners: Array<(state: GameState) => void> = [];
  private timer: ReturnType<typeof setInterval> | undefined;

  async connect(): Promise<void> {
    this.timer = setInterval(() => {
      this.state = generateMockGameState();
      this.listeners.forEach((fn) => fn(this.state));
    }, 120);
  }

  async disconnect(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  getSnapshot(): GameState {
    return this.state;
  }

  subscribe(listener: (state: GameState) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((fn) => fn !== listener);
    };
  }
}
