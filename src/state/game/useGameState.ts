import { useEffect, useRef, useState } from "react";
import type { GameState } from "./gameState";
import type { DataAdapter } from "../../adapters/dataAdapter";
import { MockOfficialAdapter } from "../../adapters/mockOfficialAdapter";
import { getDevOfficialRuntime } from "../runtime/devOfficialRuntime";
import { useClientRuntimeStore } from "../runtime/useClientRuntimeStore";
import { defaultGameState } from "./defaultGameState";
import type { ClientDataSourceMode } from "../runtime/clientRuntime";

function createAdapterForMode(mode: ClientDataSourceMode): DataAdapter {
  switch (mode) {
    case "dev_official":
      return getDevOfficialRuntime().adapter;
    case "official_locked":
      // official_locked 不连接真实服务器，返回 mock 数据但附带 reason
      return new MockOfficialAdapter();
    case "mock":
    default:
      return new MockOfficialAdapter();
  }
}

/**
 * useGameState hook
 *
 * 根据 runtime mode 选择数据源。
 * mock：MockOfficialAdapter
 * dev_official：DevOfficialAdapter（FakeMqttClient）
 * official_locked：MockOfficialAdapter（不连接真实服务器）
 */
export function useGameState(adapter?: DataAdapter): GameState {
  const mode = useClientRuntimeStore((store) => store.runtime.mode);
  const adapterRef = useRef<DataAdapter | null>(adapter ?? null);
  const [state, setState] = useState<GameState>(defaultGameState);

  useEffect(() => {
    // 如果外部传入了 adapter，优先使用
    const currentAdapter = adapter ?? createAdapterForMode(mode);
    adapterRef.current = currentAdapter;

    currentAdapter.connect().then(() => {
      setState(currentAdapter.getSnapshot());
    });

    const unsubscribe = currentAdapter.subscribe((newState) => {
      setState(newState);
    });

    return () => {
      unsubscribe();
      currentAdapter.disconnect();
    };
  }, [mode, adapter]);

  return state;
}
