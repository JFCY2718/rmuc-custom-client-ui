import { act, createElement, useLayoutEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { useVideoMetrics } from "./useVideoMetrics";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(), isTauri: vi.fn() }));
type Input = Parameters<typeof useVideoMetrics>[0];
type Metrics = Record<string, number>;
const initial: Input = { sessionId: 1, source: "simulator", running: true, busy: false };
let root: Root, result: ReturnType<typeof useVideoMetrics>;
const read = vi.mocked(invoke);
function Harness(props: Input) {
  const snapshot = useVideoMetrics(props);
  useLayoutEffect(() => {
    result = snapshot;
  });
  return null;
}
const render = async (update: Partial<Input> = {}) => {
  await act(async () => root.render(createElement(Harness, { ...initial, ...update })));
};
const tick = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
function defer() {
  let release!: (n: Metrics) => void;
  const pending = new Promise<Metrics>((resolve) => {
    release = resolve;
  });
  return { pending, release };
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(isTauri).mockReturnValue(true);
  root = createRoot(document.createElement("div"));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
it("only polls a running native session and masks its data immediately on stop", async () => {
  read.mockResolvedValue({ packets_received: 35 });
  await render({ running: false });
  await render({ busy: true });
  expect(read).not.toHaveBeenCalled();
  await render();
  expect(read).toHaveBeenCalledWith("udp_video_get_metrics");
  expect(result).toMatchObject({ metricsState: "available", metrics: { packets_received: 35 } });
  expect(Date.parse(result.metricsAt!)).toEqual(Date.now());
  await render({ running: false });
  expect(result).toEqual({ metricsState: "idle", metrics: {} });
  await tick(3100);
  expect(read).toHaveBeenCalledTimes(1);
  vi.mocked(isTauri).mockReturnValue(false);
  await render();
  expect(read).toHaveBeenCalledTimes(1);
});
it("does not present the last successful count while a same-source restart is pending", async () => {
  const b = defer();
  read.mockResolvedValueOnce({ packets_received: 72 }).mockImplementationOnce(() => b.pending);
  await render();
  expect(result.metrics.packets_received).toBe(72);
  await render({ sessionId: 2 });
  expect(result).toEqual({ metricsState: "pending", metrics: {} });
  await act(async () => b.release({ packets_received: 0 }));
  expect(result.metrics.packets_received).toBe(0);
});
it("ignores a late result after a switch of source and cancels the old recurring poll", async () => {
  const a = defer();
  read.mockImplementationOnce(() => a.pending).mockResolvedValue({ packets_received: 91 });
  await render();
  await render({ source: "referee" });
  await act(async () => a.release({ packets_received: 10000 }));
  expect(result.metrics.packets_received).toBe(91);
  await tick(1000);
  expect(read).toHaveBeenCalledTimes(3);
});
it("drops stale data on a failed read and clears the failure on recovery", async () => {
  read
    .mockResolvedValueOnce({ frames_expired: 9 })
    .mockRejectedValueOnce(new Error("metrics offline"))
    .mockResolvedValueOnce({ frames_expired: 0 });
  await render();
  await tick(1000);
  expect(result.metricsState).toBe("error");
  expect(result.metricsError).toContain("metrics offline");
  expect(result.metricsAt).toBeUndefined();
  expect(result.metrics).toEqual({});
  await tick(1000);
  expect(result.metricsError).toBeUndefined();
  expect(result.metrics.frames_expired).toBe(0);
});
it("expires a hung read, avoids overlap, and never exposes its eventual answer", async () => {
  const old = defer();
  read
    .mockResolvedValueOnce({ packets_received: 358 })
    .mockImplementationOnce(() => old.pending)
    .mockResolvedValueOnce({ packets_received: 458 });
  await render();
  await tick(5000);
  expect(read).toHaveBeenCalledTimes(2);
  expect(result.metricsError).toContain("超时");
  expect(result.metrics).toEqual({});
  await act(async () => old.release({ packets_received: 359 }));
  expect(result.metrics).toEqual({});
  await tick(1000);
  expect(result.metrics.packets_received).toBe(458);
});
