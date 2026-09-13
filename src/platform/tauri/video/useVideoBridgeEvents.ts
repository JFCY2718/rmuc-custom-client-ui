/**
 * useVideoBridgeEvents — 视频桥接事件 React hook
 *
 * 监听 Tauri video bridge 事件，更新 useVideoStreamStore。
 * 如果 Tauri API 不可用，graceful fallback，不破坏浏览器 build。
 *
 * 当前状态：dry-run only，不接收真实视频事件。
 */

import { useEffect, useRef, useState } from "react";
import { useVideoStreamStore } from "../../../state/video/useVideoStreamStore";
import {
  VIDEO_BRIDGE_STATUS_EVENT,
  VIDEO_FRAME_DRY_RUN_EVENT,
  VIDEO_DECODE_STATUS_EVENT,
} from "./videoBridgeEvents";

type VideoBridgeEventsState = {
  available: boolean;
  activeListeners: number;
  error: string | null;
};

/**
 * 监听 Tauri video bridge 事件的 React hook。
 *
 * 尝试动态 import @tauri-apps/api/event 的 listen。
 * 如果不可用（浏览器模式），graceful fallback。
 * 组件卸载时自动 unlisten。
 */
export function useVideoBridgeEvents(): VideoBridgeEventsState {
  const [state, setState] = useState<VideoBridgeEventsState>({
    available: false,
    activeListeners: 0,
    error: null,
  });

  const unlistenFns = useRef<Array<() => void>>([]);

  useEffect(() => {
    let cancelled = false;

    async function setup() {
      try {
        // 动态 import，浏览器模式下会失败
        const { listen } = await import("@tauri-apps/api/event");

        if (cancelled) return;

        const store = useVideoStreamStore.getState();

        // 监听视频桥接状态事件
        const unlisten1 = await listen(VIDEO_BRIDGE_STATUS_EVENT, (event) => {
          const payload = event.payload as {
            transportStatus: string;
            notes: string[];
          };
          store.applyDryRunPlan({
            transport: "udp-video",
            plannedPort: 3334,
            notes: payload.notes,
          });
        });

        if (cancelled) {
          unlisten1();
          return;
        }
        unlistenFns.current.push(unlisten1);

        // 监听视频帧 dry-run 事件
        const unlisten2 = await listen(VIDEO_FRAME_DRY_RUN_EVENT, (event) => {
          const payload = event.payload as {
            frameNumber: number;
            timestamp: number;
            sizeBytes: number;
          };
          store.recordDryRunFrameEvent(payload);
        });

        if (cancelled) {
          unlisten2();
          return;
        }
        unlistenFns.current.push(unlisten2);

        // 监听视频解码状态事件
        const unlisten3 = await listen(VIDEO_DECODE_STATUS_EVENT, (event) => {
          const payload = event.payload as {
            decodeStatus: string;
            notes: string[];
          };
          store.markDecodeSupport(
            payload.decodeStatus as
              "idle" | "planned" | "checking" | "supported" | "unsupported" | "error",
            payload.notes
          );
        });

        if (cancelled) {
          unlisten3();
          return;
        }
        unlistenFns.current.push(unlisten3);

        setState({
          available: true,
          activeListeners: 3,
          error: null,
        });
      } catch {
        // Tauri API 不可用，graceful fallback
        if (!cancelled) {
          setState({
            available: false,
            activeListeners: 0,
            error: null,
          });
        }
      }
    }

    setup();

    return () => {
      cancelled = true;
      for (const unlisten of unlistenFns.current) {
        try {
          unlisten();
        } catch {
          // ignore cleanup errors
        }
      }
      unlistenFns.current = [];
    };
  }, []);

  return state;
}
