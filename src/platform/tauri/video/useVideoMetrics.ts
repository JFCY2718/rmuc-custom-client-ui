import { invoke, isTauri } from "@tauri-apps/api/core";
import { useEffect, useMemo, useState } from "react";
import type { useLocalVideo } from "./useLocalVideo";

type Source = Pick<ReturnType<typeof useLocalVideo>, "running" | "source" | "sessionId" | "busy">;
type Snapshot = {
  metrics: Record<string, number>;
  metricsAt?: string;
  metricsError?: string;
  metricsState: "idle" | "pending" | "available" | "error";
};
const idle: Snapshot = { metricsState: "idle", metrics: {} };
const pending: Snapshot = { metricsState: "pending", metrics: {} };

/** Keep counters bound to one native receiver, even when a restart is batched into one render.
 * Never present a late answer, the counters of a previous source, or an old successful poll
 * as a fresh snapshot after the IPC call has failed. */
export function useVideoMetrics({ running, source, sessionId, busy }: Source): Snapshot {
  const receiver = useMemo(
    () => (running && !busy && isTauri() ? { sessionId, source } : null),
    [running, busy, sessionId, source]
  );
  const [sample, setSample] = useState<{
    receiver: NonNullable<typeof receiver>;
    value: Snapshot;
  }>();
  useEffect(() => {
    if (!receiver) return;
    let active = true;
    let next: number | undefined;
    let timeout: number | undefined;
    const fail = (message: string) => {
      if (active)
        setSample({
          receiver,
          value: { metricsState: "error", metrics: {}, metricsError: message },
        });
    };
    const poll = async () => {
      let expired = false;
      timeout = window.setTimeout(() => {
        expired = true;
        fail("读取图传统计超时，等待接收端响应。");
      }, 2000);
      try {
        const metrics = await invoke<Record<string, number>>("udp_video_get_metrics");
        if (active && !expired)
          setSample({
            receiver,
            value: { metricsState: "available", metricsAt: new Date().toISOString(), metrics },
          });
      } catch (error) {
        if (!expired) fail("图传统计暂不可用 · " + String(error));
      } finally {
        window.clearTimeout(timeout);
        // Never queue more reads behind a stalled bridge.
        if (active) next = window.setTimeout(poll, 1000);
      }
    };
    void poll();
    return () => {
      active = false;
      window.clearTimeout(next);
      window.clearTimeout(timeout);
    };
  }, [receiver]);
  if (!receiver) return idle;
  return sample?.receiver === receiver ? sample.value : pending;
}
