import { useEffect, useState } from "react";
import type { GameState } from "./gameState";
import type { DataAdapter } from "../../adapters/dataAdapter";
import { MockOfficialAdapter } from "../../adapters/mockOfficialAdapter";
import { getDevOfficialRuntime } from "../runtime/devOfficialRuntime";
import { useClientRuntimeStore } from "../runtime/useClientRuntimeStore";
import { defaultGameState } from "./defaultGameState";
import type { ClientDataSourceMode } from "../runtime/clientRuntime";

/**
 * 创建适配器。返回 adapter 和是否为共享实例。
 * 共享实例不应在 cleanup 时 disconnect。
 */
function createAdapterForMode(mode: ClientDataSourceMode): {
  adapter: DataAdapter;
  shared: boolean;
} {
  switch (mode) {
    case "dev_official":
      return { adapter: getDevOfficialRuntime().adapter, shared: true };
    case "official_locked":
    case "mock":
    default:
      return { adapter: new MockOfficialAdapter(), shared: false };
  }
}

/**
 * useGameState hook
 *
 * 根据 runtime mode 选择数据源。
 * mock：MockOfficialAdapter
 * dev_official：DevOfficialAdapter（FakeMqttClient，共享实例）
 * official_locked：MockOfficialAdapter（不连接真实服务器）
 */
export function useGameState(adapter?: DataAdapter, enabled = true): GameState {
  const mode = useClientRuntimeStore((store) => store.runtime.mode);
  const [state, setState] = useState<GameState>(defaultGameState);

  useEffect(() => {
    if (!enabled) return;
    // 如果外部传入了 adapter，优先使用（非共享）
    if (adapter) {
      adapter.connect().then(() => setState(adapter.getSnapshot()));
      const unsub = adapter.subscribe((s) => setState(s));
      return () => {
        unsub();
        adapter.disconnect();
      };
    }

    const { adapter: currentAdapter, shared } = createAdapterForMode(mode);

    currentAdapter.connect().then(() => {
      setState(currentAdapter.getSnapshot());
    });

    const unsubscribe = currentAdapter.subscribe((newState) => {
      setState(newState);
    });

    return () => {
      unsubscribe();
      // 共享实例（devOfficial）不在这里 disconnect，由 devOfficialRuntime 管理生命周期
      if (!shared) {
        currentAdapter.disconnect();
      }
    };
  }, [mode, adapter, enabled]);

  return state;
}
