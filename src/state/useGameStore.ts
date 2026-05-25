import { create } from "zustand";
import type { GameState } from "./gameState";
import { generateMockGameState } from "../mock/mockGameState";

type GameStore = {
  state: GameState;
  setState: (state: GameState) => void;
};

export const useGameStore = create<GameStore>()((set) => ({
  state: generateMockGameState(),
  setState: (state) => set({ state }),
}));
