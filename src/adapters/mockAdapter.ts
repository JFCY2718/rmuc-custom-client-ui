import type { GameState } from "../state/gameState";
import { generateMockGameState } from "../mock/mockGameState";

export type DataAdapter = {
  start: (onUpdate: (state: GameState) => void) => void;
  stop: () => void;
};

export class MockAdapter implements DataAdapter {
  private timer: number | undefined;

  start(onUpdate: (state: GameState) => void) {
    this.stop();

    this.timer = window.setInterval(() => {
      onUpdate(generateMockGameState());
    }, 100);
  }

  stop() {
    if (this.timer !== undefined) {
      window.clearInterval(this.timer);
      this.timer = undefined;
    }
  }
}
