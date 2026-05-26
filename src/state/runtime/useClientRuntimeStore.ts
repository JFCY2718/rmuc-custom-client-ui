/**
 * useClientRuntimeStore — 运行时模式管理
 *
 * 使用 zustand 管理客户端数据源模式。
 * 不引入新依赖，使用 zustand 内置 persist。
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ClientDataSourceMode, ClientRuntimeState } from "./clientRuntime";
import { DEFAULT_RUNTIME_STATE } from "./clientRuntime";

type ClientRuntimeStore = {
  runtime: ClientRuntimeState;
  setMode: (mode: ClientDataSourceMode) => void;
  resetRuntime: () => void;
};

export const useClientRuntimeStore = create<ClientRuntimeStore>()(
  persist(
    (set) => ({
      runtime: { ...DEFAULT_RUNTIME_STATE },

      setMode: (mode: ClientDataSourceMode) => {
        set({
          runtime: {
            mode,
            officialConnectionAllowed: false, // 永远不允许真实连接
            reason:
              mode === "official_locked"
                ? "真实官方连接未启用：topic/proto/mapper 未确认"
                : DEFAULT_RUNTIME_STATE.reason,
          },
        });
      },

      resetRuntime: () => {
        set({ runtime: { ...DEFAULT_RUNTIME_STATE } });
      },
    }),
    {
      name: "rmuc-client-runtime",
    }
  )
);
