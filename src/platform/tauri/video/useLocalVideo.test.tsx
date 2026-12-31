import { act, createElement, useLayoutEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useLocalVideo } from "./useLocalVideo";
import { FrameTimings } from "./frameTimings";
import { LocalVideoSession } from "./localVideoSession";
vi.mock("./localVideoSession", () => ({ LocalVideoSession: vi.fn() }));
let root: Root, latest: ReturnType<typeof useLocalVideo>;
let instances: {
  error: string | null;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}[];
function Harness() {
  const control = useLocalVideo();
  useLayoutEffect(() => {
    latest = control;
  });
  return createElement("canvas", { ref: control.canvas });
}
beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  instances = [];
  vi.mocked(LocalVideoSession).mockImplementation(function () {
    const instance = {
      error: null as string | null,
      start: vi.fn(async () => {}),
      stop: vi.fn(async () => {}),
    };
    instances.push(instance);
    return instance as unknown as LocalVideoSession;
  });
  root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Harness)));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
it("gives a fresh identity to a restarted receiver on the same address", async () => {
  await act(async () => latest.start());
  const before = latest.sessionId;
  const canvas = latest.canvas.current!;
  const clearRect = vi.fn();
  Object.defineProperty(canvas, "getContext", { value: () => ({ clearRect }) });
  await act(async () => latest.restart());
  expect(clearRect).toHaveBeenCalledWith(0, 0, canvas.width, canvas.height);
  expect(latest.running).toBe(true);
  expect(latest.sessionId).toBeGreaterThan(before);
});
it("samples FPS and frame age across backward and forward wall-clock jumps", async () => {
  vi.setSystemTime(100000);
  await act(async () => latest.start());
  const decoder = {
    timings: new FrameTimings(),
    decoded: 60,
    checkStale: vi.fn(),
    frameAgeMs: vi.fn(() => 8.75),
    lastFrameAt: 100000,
    waiting: false,
    stale: false,
  };
  decoder.timings.add(8.75, 48);
  Object.assign(instances[0], { decoder });
  for (const epoch of [10000, 190000]) {
    vi.setSystemTime(epoch);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(latest.status).toBe("playing");
    expect(latest.stats.fps).toBe(60);
    expect(latest.stats.frameAgeMs).toBe(9);
    expect(latest.stats.p95DrawFrameAgeMs).toBe(8.8);
    expect(latest.stats.p99DrawFrameAgeMs).toBe(8.8);
    expect(decoder.checkStale).toHaveBeenLastCalledWith(performance.now());
    expect(decoder.frameAgeMs).toHaveBeenLastCalledWith(performance.now());
    decoder.decoded += 60;
  }
});
it("releases a failed session and allows a normal start after the error sample", async () => {
  await act(async () => latest.start());
  instances[0].error = "bridge failed";
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  expect(latest.status).toBe("error");
  expect(latest.running).toBe(false);
  expect(instances[0].stop).toHaveBeenCalled();
  await act(async () => latest.start());
  expect(instances).toHaveLength(2);
  expect(latest.running).toBe(true);
});
it("does not describe a different input with the previous decoder failure", async () => {
  await act(async () => latest.start());
  instances[0].error = "bad input";
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  expect(latest.status).toBe("error");
  await act(async () => latest.setSource("referee"));
  expect(latest.source).toBe("referee");
  expect(latest.error).toBe("");
  expect(latest.status).toBe("idle");
  expect(latest.stats.decoded).toBe(0);
});
it("also cleans up an error encountered before the next status sample", async () => {
  await act(async () => latest.start());
  instances[0].error = "decode failed";
  await act(async () => latest.start());
  expect(instances[0].stop).toHaveBeenCalled();
  expect(instances).toHaveLength(2);
});
it("keeps ownership when cleanup fails, then retries cleanup before a new start", async () => {
  await act(async () => latest.start());
  instances[0].error = "bridge failed";
  instances[0].stop.mockRejectedValueOnce(new Error("stop failed"));
  await act(async () => latest.start());
  expect(instances).toHaveLength(1);
  await act(async () => latest.start());
  expect(instances).toHaveLength(2);
});
it("coalesces restart attempts while a failed session is still releasing its receiver", async () => {
  await act(async () => latest.start());
  instances[0].error = "bridge failed";
  let release!: () => void;
  instances[0].stop.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      })
  );
  await act(async () => {
    const first = latest.start();
    await latest.start();
    release();
    await first;
  });
  expect(instances).toHaveLength(2);
});
it("does not report an interruption while the last picture is still fresh", async () => {
  await act(async () => latest.start());
  let age = 90;
  Object.assign(instances[0], {
    decoder: {
      timings: new FrameTimings(),
      decoded: 60,
      checkStale: vi.fn(),
      frameAgeMs: () => age,
      waiting: true,
      stale: false,
    },
  });
  const sample = () => act(async () => void (await vi.advanceTimersByTimeAsync(250)));
  await sample();
  expect(latest.status).toBe("playing");
  age = 400;
  await sample();
  expect(latest.status).toBe("waiting");
});
