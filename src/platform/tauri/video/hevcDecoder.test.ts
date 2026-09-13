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
    getContext: () => ({ drawImage }),
    width: 0,
    height: 0,
  } as unknown as HTMLCanvasElement;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const create = () => HevcDecoder.create(canvas, DEFAULT_HEVC_CODEC);
const frame = (sequence: number, data = key) => ({ frame_number: sequence, data, timestamp: 0 });

describe("HEVC decoder", () => {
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
  });
  it("draws real output and closes every VideoFrame, including after stop", async () => {
    const decoder = await create();
    const close = vi.fn();
    const output = { displayWidth: 320, displayHeight: 180, close } as unknown as VideoFrame;
    init.output(output);
    expect(drawImage).toHaveBeenCalledOnce();
    expect(decoder.decoded).toBe(1);
    decoder.close();
    init.output(output);
    expect(close).toHaveBeenCalledTimes(2);
    expect(drawImage).toHaveBeenCalledOnce();
    decoder.push(frame(1));
    expect(FakeDecoder.latest.decode).not.toHaveBeenCalled();
  });
});
