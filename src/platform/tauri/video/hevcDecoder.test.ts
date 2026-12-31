import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HevcDecoder, inspectAccessUnit, DEFAULT_HEVC_CODEC } from "./hevcDecoder";

const nal = (type: number) => [0, 0, 0, 1, type << 1, 1, 0x80];
const sps = [
  0, 0, 0, 1, 66, 1, 1, 33, 96, 0, 0, 3, 0, 144, 0, 0, 3, 0, 0, 3, 0, 120, 160, 10, 8, 11, 159, 121,
  100, 169, 36, 202, 240, 22, 128, 128, 0, 0, 3, 0, 128, 0, 0, 30, 4,
];
const key = [...nal(32), ...sps, ...nal(34), ...nal(19)];
const delta = nal(1);
let init: VideoDecoderInit;

class FakeDecoder {
  static latest: FakeDecoder;
  static isConfigSupported = vi.fn(async () => ({ supported: true }));
  state = "unconfigured";
  decodeQueueSize = 0;
  ondequeue?: () => void;
  decode = vi.fn();
  configure = vi.fn(() => {
    this.state = "configured";
  });
  reset = vi.fn(() => {
    this.decodeQueueSize = 0;
    this.state = "unconfigured";
  });
  close = vi.fn(() => {
    this.state = "closed";
  });
  constructor(callbacks: VideoDecoderInit) {
    init = callbacks;
    FakeDecoder.latest = this;
  }
}
let canvas: HTMLCanvasElement;
const drawImage = vi.fn();
beforeEach(() => {
  vi.stubGlobal("VideoDecoder", FakeDecoder);
  vi.stubGlobal(
    "EncodedVideoChunk",
    class {
      constructor(value: object) {
        Object.assign(this, value);
      }
    }
  );
  canvas = {
    getContext: () => ({ drawImage, clearRect: vi.fn() }),
    width: 0,
    height: 0,
  } as unknown as HTMLCanvasElement;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const create = () => HevcDecoder.create(canvas, DEFAULT_HEVC_CODEC);
const frame = (sequence: number, data = key) => ({ frame_number: sequence, data, timestamp: 0 });

describe("HEVC decoder", () => {
  it("waits for dequeue instead of resetting healthy references at the four-frame cap", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const decoder = await create(),
      native = FakeDecoder.latest;
    native.decode.mockImplementation(() => {
      native.decodeQueueSize++;
    });
    decoder.push(frame(0));
    for (let sequence = 1; sequence < 4; sequence++) decoder.push(frame(sequence, delta));
    const pending = decoder.pushWhenReady(frame(4, delta));
    expect(native.decode).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(20);
    native.decodeQueueSize = 3;
    native.ondequeue?.();
    await pending;
    expect(native.decode).toHaveBeenCalledTimes(5);
    expect(native.decodeQueueSize).toBe(4);
    expect(native.reset).not.toHaveBeenCalled();
    expect(decoder.recoveries).toBe(0);
    expect(decoder.dropped).toBe(0);
    expect(decoder.decodeQueuePeak).toBe(4);
    expect(decoder.backpressureWaits).toBe(1);
    expect(decoder.backpressureWaitMs).toBe(20);
    expect(decoder.maxBackpressureWaitMs).toBe(20);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("keeps the 250ms age protection while waiting and requires IRAP after a real expiry", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const decoder = await create(),
      native = FakeDecoder.latest;
    decoder.push(frame(0));
    native.decodeQueueSize = 4;
    const pending = decoder.pushWhenReady(frame(1, delta));
    await vi.advanceTimersByTimeAsync(251);
    await pending;
    expect(native.decode).toHaveBeenCalledTimes(1);
    expect(native.reset).toHaveBeenCalledOnce();
    expect(decoder.recoveryCode).toBe("input-expired");
    expect(decoder.recoveryCounts["input-expired"]).toBe(1);
    expect(decoder.dropCounts["expired-input"]).toBe(1);
    expect(decoder.discardedInFlight).toBe(1);
    decoder.push(frame(2, delta));
    decoder.push(frame(3));
    expect(native.decode).toHaveBeenCalledTimes(2);
    expect(decoder.dropCounts["waiting-for-key"]).toBe(1);
    expect(Object.values(decoder.dropCounts).reduce((sum, count) => sum + count, 0)).toBe(
      decoder.dropped
    );
  });
  it("cancels capacity waiting immediately on close and prevents concurrent staged buffers", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const decoder = await create(),
      native = FakeDecoder.latest;
    decoder.push(frame(0));
    native.decodeQueueSize = 4;
    const pending = decoder.pushWhenReady(frame(1, delta));
    await expect(decoder.pushWhenReady(frame(2, delta))).rejects.toThrow("Only one pending");
    decoder.close();
    await pending;
    expect(native.decode).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(decoder.dropped).toBe(0);
  });
  it("classifies a true sequence gap and reports pending output age separately from decode queue size", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const decoder = await create();
    decoder.push(frame(0));
    vi.advanceTimersByTime(25);
    expect(decoder.pendingOutputCount).toBe(1);
    expect(decoder.oldestPendingAgeMs).toBe(25);
    decoder.push(frame(2, delta));
    expect(decoder.recoveryCode).toBe("sequence-gap");
    expect(decoder.recoveryAt).toBe(100025);
    expect(decoder.recoveryCounts["sequence-gap"]).toBe(1);
    expect(decoder.dropCounts["waiting-for-key"]).toBe(1);
    expect(decoder.pendingOutputCount).toBe(0);
    expect(decoder.oldestPendingAgeMs).toBeNull();
    expect(decoder.discardedInFlight).toBe(1);
  });
  it("passes a binary IPC view to WebCodecs without copying and measures completion-to-draw age", async () => {
    const decoder = await create();
    const data = new Uint8Array(key);
    decoder.push({
      frame_number: 0,
      data,
      timestamp: Date.now() - 10,
      backend_age_ms: 2.5,
      received_age_ms: 10,
      received_performance_ms: performance.now() - 5,
    });
    const chunk = FakeDecoder.latest.decode.mock.calls[0][0] as EncodedVideoChunk & {
      data: Uint8Array;
    };
    expect(chunk.data).toBe(data);
    init.output({
      timestamp: 16667,
      displayWidth: 320,
      displayHeight: 180,
      close: vi.fn(),
    } as unknown as VideoFrame);
    expect(decoder.backendFrameAgeMs).toBe(2.5);
    expect(decoder.bridgeFrameAgeMs).toBe(10);
    expect(decoder.drawFrameAgeMs).toBeGreaterThanOrEqual(15);
    expect(decoder.meanDrawFrameAgeMs).toBe(decoder.drawFrameAgeMs);
    expect(decoder.maxDrawFrameAgeMs).toBe(decoder.drawFrameAgeMs);
    const summary = decoder.timings.snapshot();
    expect(summary.p95DrawFrameAgeMs).toBe(
      Math.min(1000, Math.ceil(decoder.drawFrameAgeMs! * 10) / 10)
    );
    expect(summary.p99DrawFrameAgeMs).toBe(summary.p95DrawFrameAgeMs);
    expect(summary.longestDrawGapMs).toBeNull();
  });
  it("ignores duplicate and late completed frames without resetting the decoder", async () => {
    const decoder = await create();
    decoder.push(frame(65535));
    decoder.push(frame(0, delta));
    decoder.push(frame(65535));
    decoder.push(frame(0, delta));
    decoder.push(frame(1, delta));
    expect(FakeDecoder.latest.reset).not.toHaveBeenCalled();
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(3);
    expect(decoder.dropped).toBe(2);
  });
  it("uses received parameter sets for a later real IRAP after packet loss", async () => {
    const decoder = await create();
    decoder.push(frame(0, [...nal(32), ...sps, ...nal(34)]));
    expect(FakeDecoder.latest.decode).not.toHaveBeenCalled();
    decoder.push(frame(1, nal(19)));
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(1);
    decoder.push(frame(3, delta));
    decoder.push(frame(4, nal(19)));
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(2);
    const chunk = FakeDecoder.latest.decode.mock.calls[1][0] as EncodedVideoChunk & {
      data: Uint8Array;
    };
    expect(chunk.type).toBe("key");
    expect([...chunk.data]).toEqual(key);
  });
  it("hands its parameter sets to the next decoder, unless they only ever failed", async () => {
    const first = await create();
    first.push(frame(0, [...nal(32), ...sps, ...nal(34)]));
    const next = await HevcDecoder.create(canvas, DEFAULT_HEVC_CODEC, first.header);
    next.push(frame(7, nal(19)));
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(1);
    init.error(new DOMException("decode failed"));
    expect(next.header).toBeUndefined();
  });
  it("recreates a closed decoder after an asynchronous error and waits for real IRAP", async () => {
    const decoder = await create();
    decoder.push(frame(0));
    const failed = FakeDecoder.latest;
    failed.state = "closed";
    init.error(new DOMException("decode failed"));
    expect(decoder.error).toBeNull();
    expect(FakeDecoder.latest).not.toBe(failed);
    decoder.push(frame(1, delta));
    expect(FakeDecoder.latest.decode).not.toHaveBeenCalled();
    decoder.push(frame(2, nal(19)));
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(1);
    expect(decoder.recoveryReason).toBe("decode failed");
    expect(decoder.recoveryCode).toBe("decoder-error");
    expect(decoder.recoveryCounts["decoder-error"]).toBe(1);
  });
  it("clears expired output and recovers a restarted sender without showing queued old output", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const clearRect = vi.fn();
    canvas.getContext = (() => ({ drawImage, clearRect })) as unknown as typeof canvas.getContext;
    const decoder = await create();
    decoder.push(frame(200));
    const close = vi.fn();
    const output = {
      timestamp: 16667,
      displayWidth: 320,
      displayHeight: 180,
      close,
    } as unknown as VideoFrame;
    init.output(output);
    vi.advanceTimersByTime(1600);
    decoder.checkStale();
    expect(clearRect).toHaveBeenCalledOnce();
    expect(decoder.stale).toBe(true);
    init.output(output);
    expect(drawImage).toHaveBeenCalledOnce();
    decoder.push(frame(0, nal(19)));
    init.output({ ...output, timestamp: 33334 } as VideoFrame);
    expect(decoder.stale).toBe(false);
    expect(drawImage).toHaveBeenCalledTimes(2);
    expect(close).toHaveBeenCalledTimes(3);
  });
  it("expires a frozen picture on monotonic time despite wall-clock adjustments", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const decoder = await create();
    expect(decoder.frameAgeMs()).toBeNull();
    decoder.push(frame(200));
    const output = {
      timestamp: 16667,
      displayWidth: 320,
      displayHeight: 180,
      close: vi.fn(),
    } as unknown as VideoFrame;
    init.output(output);
    expect(decoder.lastFrameAt).toBe(100000);
    expect(decoder.frameAgeMs()).toBe(0);
    vi.setSystemTime(190000);
    decoder.checkStale();
    decoder.push(frame(201, delta));
    expect(decoder.stale).toBe(false);
    expect(decoder.recoveries).toBe(0);
    vi.setSystemTime(10000);
    vi.advanceTimersByTime(1500);
    decoder.checkStale();
    expect(decoder.stale).toBe(false);
    vi.advanceTimersByTime(1);
    decoder.checkStale();
    expect(decoder.frameAgeMs()).toBe(1501);
    expect(decoder.stale).toBe(true);
    expect(decoder.recoveryAt).toBe(11501);
    expect(decoder.lastFrameAt).toBe(100000);
    decoder.push(frame(0));
    init.output({ ...output, timestamp: 50001 } as VideoFrame);
    expect(decoder.stale).toBe(false);
    expect(decoder.lastFrameAt).toBe(11501);
    expect(decoder.frameAgeMs()).toBe(0);
  });
  it("rejects bridge backlog and late WebCodecs output", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    const decoder = await create();
    decoder.push({ ...frame(0), timestamp: 99000 });
    expect(FakeDecoder.latest.decode).not.toHaveBeenCalled();
    decoder.push({ ...frame(1), timestamp: 100000 });
    vi.advanceTimersByTime(300);
    const close = vi.fn();
    init.output({
      timestamp: 16667,
      displayWidth: 320,
      displayHeight: 180,
      close,
    } as unknown as VideoFrame);
    expect(drawImage).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
    expect(decoder.dropCounts["expired-input"]).toBe(1);
    expect(decoder.dropCounts["expired-output"]).toBe(1);
  });
  it("requires Annex B and exactly one picture", () => {
    expect(inspectAccessUnit(new Uint8Array(key))).toEqual({
      key: true,
      dimensions: { width: 320, height: 180 },
    });
    expect(() => inspectAccessUnit(new Uint8Array([...nal(33), ...nal(19)]))).toThrow(
      "Truncated SPS"
    );
    expect(inspectAccessUnit(new Uint8Array(delta)).key).toBe(false);
    expect(() => inspectAccessUnit(new Uint8Array([1, 2, 3]))).toThrow();
    expect(() => inspectAccessUnit(new Uint8Array([...key, ...delta]))).toThrow();
    expect(() => inspectAccessUnit(new Uint8Array([0, 0, 1, 38, 0, 128]))).toThrow();
  });
  it("does not open a decoder when HEVC is unsupported", async () => {
    FakeDecoder.isConfigSupported.mockResolvedValueOnce({ supported: false });
    await expect(create()).rejects.toThrow("不支持");
  });
  it("waits for a keyframe containing parameter sets", async () => {
    const decoder = await create();
    decoder.push(frame(0, delta));
    decoder.push(frame(1, nal(19)));
    expect(FakeDecoder.latest.decode).not.toHaveBeenCalled();
    decoder.push(frame(2));
    decoder.push(frame(3, delta));
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(2);
    expect(decoder.dropped).toBe(2);
  });
  it("resynchronizes after a gap, but accepts sequence wrap", async () => {
    const decoder = await create();
    decoder.push(frame(65535));
    decoder.push(frame(0, delta));
    expect(FakeDecoder.latest.reset).not.toHaveBeenCalled();
    decoder.push(frame(2, delta));
    expect(FakeDecoder.latest.reset).toHaveBeenCalledOnce();
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(2);
    decoder.push(frame(3));
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(3);
  });
  it("drops dependent frames after malformed input or decoder backlog", async () => {
    const decoder = await create();
    decoder.push(frame(0));
    FakeDecoder.latest.decodeQueueSize = 4;
    decoder.push(frame(1, delta));
    decoder.push(frame(2, delta));
    decoder.push(frame(3));
    decoder.push(frame(4, [0]));
    decoder.push(frame(5, delta));
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(2);
    expect(decoder.dropped).toBe(4);
    expect(decoder.recoveryCounts["queue-overflow"]).toBe(1);
    expect(decoder.recoveryCounts["invalid-input"]).toBe(1);
    expect(Object.values(decoder.dropCounts).reduce((sum, count) => sum + count, 0)).toBe(
      decoder.dropped
    );
  });
  it("draws real output and closes every VideoFrame, including after stop", async () => {
    const decoder = await create();
    decoder.push(frame(0));
    const close = vi.fn();
    const output = {
      timestamp: 16667,
      displayWidth: 320,
      displayHeight: 180,
      close,
    } as unknown as VideoFrame;
    init.output(output);
    expect(drawImage).toHaveBeenCalledOnce();
    expect(decoder.decoded).toBe(1);
    decoder.close();
    init.output(output);
    expect(close).toHaveBeenCalledTimes(2);
    expect(drawImage).toHaveBeenCalledOnce();
    decoder.push(frame(1));
    expect(FakeDecoder.latest.decode).toHaveBeenCalledTimes(1);
  });
});
