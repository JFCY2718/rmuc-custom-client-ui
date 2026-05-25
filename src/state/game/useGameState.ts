import { useEffect, useRef, useState } from "react";
import type { GameState } from "./gameState";
import type { DataAdapter } from "../../adapters/dataAdapter";
import { MockOfficialAdapter } from "../../adapters/mockOfficialAdapter";

/**
 * useGameState hook
 *
 * 默认使用 MockOfficialAdapter，每 120ms 更新一次状态。
 * 组件卸载时自动 unsubscribe / disconnect。
 */
export function useGameState(adapter?: DataAdapter): GameState {
  const adapterRef = useRef<DataAdapter>(adapter ?? new MockOfficialAdapter());
  const [state, setState] = useState<GameState>(adapterRef.current.getSnapshot());

  useEffect(() => {
    const currentAdapter = adapterRef.current;

    currentAdapter.connect();

    const unsubscribe = currentAdapter.subscribe((newState) => {
      setState(newState);
    });

    return () => {
      unsubscribe();
      currentAdapter.disconnect();
    };
  }, []);

  return state;
}
