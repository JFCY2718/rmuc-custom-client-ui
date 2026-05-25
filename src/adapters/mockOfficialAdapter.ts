import type { GameState } from "../state/game/gameState";
import { defaultGameState } from "../state/game/defaultGameState";
import type { DataAdapter } from "./dataAdapter";

/**
 * MockOfficialAdapter
 *
 * 不替换现有 useMockPreviewFrame，仅作为从 MockPreviewData 迁移到 GameState 的桥。
 * 后续可复用或模拟 defaultGameState。
 */
export class MockOfficialAdapter implements DataAdapter {
  name = "mock-official";
  private state: GameState = { ...defaultGameState, updatedAt: Date.now() };
  private listeners: Array<(state: GameState) => void> = [];
  private timer: ReturnType<typeof setInterval> | undefined;

  async connect(): Promise<void> {
    this.timer = setInterval(() => {
      this.state = { ...defaultGameState, updatedAt: Date.now() };
      this.listeners.forEach((fn) => fn(this.state));
    }, 100);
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
