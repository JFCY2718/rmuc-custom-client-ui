import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LocalVideoSession } from "./localVideoSession";
import { HevcDecoder } from "./hevcDecoder";
import { invoke } from "@tauri-apps/api/core";
vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("./hevcDecoder", () => ({ HevcDecoder: { create: vi.fn() } }));
const close = vi.fn();
const push = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(HevcDecoder.create).mockResolvedValue({
    close,
    push,
    error: null,
  } as unknown as HevcDecoder);
  vi.mocked(invoke).mockResolvedValue(null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});
it("releases a receiver even if stopped while start is in flight", async () => {
  let resolve!: () => void;
  vi.mocked(invoke).mockImplementation((command) =>
    command === "udp_video_start"
      ? (new Promise<void>((r) => {
          resolve = r;
        }) as never)
      : (Promise.resolve(null) as never)
  );
  const session = new LocalVideoSession();
  const opening = session.start({} as HTMLCanvasElement, "codec");
  await Promise.resolve();
  const stopping = session.stop();
  resolve();
  await opening;
  await stopping;
  expect(invoke).toHaveBeenCalledWith("udp_video_stop");
  expect(invoke).not.toHaveBeenCalledWith("udp_video_next_frame");
  expect(close).toHaveBeenCalled();
});
it("does not stop somebody else's receiver after a rejected start", async () => {
  vi.mocked(invoke).mockRejectedValueOnce(new Error("already running"));
  const session = new LocalVideoSession();
  await expect(session.start({} as HTMLCanvasElement, "codec")).rejects.toThrow();
  await session.stop();
  expect(invoke).not.toHaveBeenCalledWith("udp_video_stop");
});
it("has only one pending frame request and ignores its result after stop", async () => {
  let resolve!: (frame: unknown) => void;
  vi.mocked(invoke).mockImplementation((command) =>
    command === "udp_video_next_frame"
      ? (new Promise((r) => {
          resolve = r;
        }) as never)
      : (Promise.resolve(null) as never)
  );
  const session = new LocalVideoSession();
  await session.start({} as HTMLCanvasElement, "codec");
  await vi.advanceTimersByTimeAsync(1000);
  expect(
    vi.mocked(invoke).mock.calls.filter(([command]) => command === "udp_video_next_frame")
  ).toHaveLength(1);
  await session.stop();
  resolve({ frame_number: 1, data: [], timestamp: 0 });
  await Promise.resolve();
  expect(push).not.toHaveBeenCalled();
});

it("coalesces concurrent stops and permits retry after a failed stop", async () => {
  const session = new LocalVideoSession();
  await session.start({} as HTMLCanvasElement, "codec");
  vi.mocked(invoke).mockRejectedValueOnce(new Error("bridge error"));
  const first = session.stop();
  expect(session.stop()).toBe(first);
  await expect(first).rejects.toThrow("bridge error");
  await session.stop();
  expect(
    vi.mocked(invoke).mock.calls.filter(([command]) => command === "udp_video_stop")
  ).toHaveLength(2);
});
