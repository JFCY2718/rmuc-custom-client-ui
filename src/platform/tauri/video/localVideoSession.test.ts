import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LocalVideoSession } from "./localVideoSession";
import { HevcDecoder } from "./hevcDecoder";
import { invoke } from "@tauri-apps/api/core";
vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("./hevcDecoder", () => ({
  HevcDecoder: { create: vi.fn() },
  MAX_ACCESS_UNIT_BYTES: 5 * 1024 * 1024,
}));
const close = vi.fn();
const push = vi.fn();
it("holds one frame under decoder backpressure and does not poll again after stop", async () => {
  const bytes = new ArrayBuffer(35),
    header = new DataView(bytes);
  header.setUint32(0, 0x524d5631);
  header.setBigInt64(8, BigInt(Date.now()), true);
  header.setUint32(24, 3, true);
  vi.mocked(invoke).mockImplementation(
    (command) => Promise.resolve(command === "udp_video_next_frame_binary" ? bytes : null) as never
  );
  let release!: () => void;
  push.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      })
  );
  const session = new LocalVideoSession();
  await session.start({} as HTMLCanvasElement, "codec");
  await vi.advanceTimersByTimeAsync(200);
  expect(push).toHaveBeenCalledOnce();
  expect(
    vi.mocked(invoke).mock.calls.filter(([command]) => command === "udp_video_next_frame_binary")
  ).toHaveLength(1);
  await session.stop();
  release();
  await Promise.resolve();
  await vi.advanceTimersByTimeAsync(200);
  expect(
    vi.mocked(invoke).mock.calls.filter(([command]) => command === "udp_video_next_frame_binary")
  ).toHaveLength(1);
});
it("drains a native burst without a timer between completed access units", async () => {
  const video = new ArrayBuffer(35);
  const header = new DataView(video);
  header.setUint32(0, 0x524d5631);
  header.setBigInt64(8, BigInt(Date.now()), true);
  header.setUint32(24, 3, true);
  let reads = 0;
  vi.mocked(invoke).mockImplementation(
    (cmd) =>
      Promise.resolve(
        cmd === "udp_video_next_frame_binary" && ++reads <= 5 ? video : new ArrayBuffer(0)
      ) as never
  );
  const session = new LocalVideoSession();
  await session.start({} as HTMLCanvasElement, "codec");
  await vi.advanceTimersByTimeAsync(0);
  expect(push).toHaveBeenCalledTimes(5);
  expect(reads).toBe(6);
  await vi.advanceTimersByTimeAsync(4);
  expect(reads).toBe(6);
  await session.stop();
});

it("binds referee video to the dedicated network interface with an explicit Lab profile", async () => {
  const session = new LocalVideoSession();
  await session.start({} as HTMLCanvasElement, "codec", "referee");
  expect(invoke).toHaveBeenCalledWith("udp_video_start", {
    bindAddr: "192.168.12.2:3334",
    profile: "Lab",
  });
  await session.stop();
});
it("opens only once and refuses to reuse a stopped session", async () => {
  const session = new LocalVideoSession();
  const first = session.start({} as HTMLCanvasElement, "codec");
  expect(session.start({} as HTMLCanvasElement, "codec")).toBe(first);
  await first;
  expect(HevcDecoder.create).toHaveBeenCalledTimes(1);
  expect(
    vi.mocked(invoke).mock.calls.filter(([command]) => command === "udp_video_start")
  ).toHaveLength(1);
  await session.stop();
  await expect(session.start({} as HTMLCanvasElement, "codec")).rejects.toThrow("stopped");
});
beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(HevcDecoder.create).mockResolvedValue({
    close,
    push,
    pushWhenReady: push,
    checkStale: vi.fn(),
    error: null,
  } as unknown as HevcDecoder);
  vi.mocked(invoke).mockResolvedValue(new ArrayBuffer(0));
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
  expect(invoke).not.toHaveBeenCalledWith("udp_video_next_frame_binary");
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
    command === "udp_video_next_frame_binary"
      ? (new Promise((r) => {
          resolve = r;
        }) as never)
      : (Promise.resolve(null) as never)
  );
  const session = new LocalVideoSession();
  await session.start({} as HTMLCanvasElement, "codec");
  await vi.advanceTimersByTimeAsync(1000);
  expect(
    vi.mocked(invoke).mock.calls.filter(([command]) => command === "udp_video_next_frame_binary")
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

it("keeps the stream header of each source for a restarted receiver", async () => {
  const header = { parameters: new Map(), dimensions: { width: 1920, height: 1080 } };
  const receive = async (source: "simulator" | "referee", seen?: object) => {
    vi.mocked(HevcDecoder.create).mockResolvedValueOnce({
      close,
      header: seen,
    } as unknown as HevcDecoder);
    const session = new LocalVideoSession();
    await session.start({} as HTMLCanvasElement, "codec", source);
    await session.stop();
    return vi.mocked(HevcDecoder.create).mock.lastCall![2];
  };
  await receive("referee", header);
  expect(await receive("simulator")).toBeUndefined();
  expect(await receive("referee")).toBe(header);
  expect(await receive("referee")).toBeUndefined();
});
