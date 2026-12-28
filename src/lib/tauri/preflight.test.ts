import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  PREFLIGHT_RECORDING_TYPES,
  runTerminalPreflight,
  type NativeTerminalPreflight,
} from "./preflight";
import { DEFAULT_HEVC_CODEC } from "../../platform/tauri/video/hevcDecoder";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(), isTauri: vi.fn() }));
const supported = vi
  .fn<(config: VideoDecoderConfig) => Promise<{ supported: boolean }>>()
  .mockResolvedValue({ supported: true });
const mime = vi.fn((type: string) => type.includes("vp8"));
const decoder = vi.fn();
const recorder = vi.fn();
const native = (): NativeTerminalPreflight => ({
  platform: "windows",
  arch: "x86_64",
  checks: {
    loopback_video: { address: "127.0.0.1:3334", status: "available", os_error: null },
    referee_interface: {
      address: "192.168.12.2:0",
      status: "address_unavailable",
      os_error: 10049,
    },
    referee_video: { address: "192.168.12.2:3334", status: "in_use", os_error: 10048 },
  },
});

beforeEach(() => {
  vi.mocked(isTauri).mockReturnValue(false);
  supported.mockResolvedValue({ supported: true });
  mime.mockImplementation((type) => type.includes("vp8"));
  vi.stubGlobal("VideoDecoder", Object.assign(decoder, { isConfigSupported: supported }));
  vi.stubGlobal("MediaRecorder", Object.assign(recorder, { isTypeSupported: mime }));
  vi.stubGlobal("HTMLCanvasElement", { prototype: { captureStream: vi.fn() } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("runs in browsers without native invocation or constructing decoder/recorder objects", async () => {
  const result = await runTerminalPreflight();
  expect(result).toMatchObject({
    environment: "browser",
    native: { status: "browser" },
    hevc: { codec: DEFAULT_HEVC_CODEC, status: "supported" },
    recording: {
      available: true,
      canvasCapture: true,
      supportedMimeTypes: ["video/webm;codecs=vp8"],
      errors: [],
    },
  });
  expect(supported).toHaveBeenCalledWith({ codec: DEFAULT_HEVC_CODEC, optimizeForLatency: true });
  expect(mime.mock.calls.map((call) => call[0])).toEqual([...PREFLIGHT_RECORDING_TYPES]);
  expect(invoke).not.toHaveBeenCalled();
  expect(decoder).not.toHaveBeenCalled();
  expect(recorder).not.toHaveBeenCalled();
});

it("invokes the no-argument desktop command and preserves per-target bind failures", async () => {
  vi.mocked(isTauri).mockReturnValue(true);
  vi.mocked(invoke).mockResolvedValue(native());
  const result = await runTerminalPreflight({ codec: " hvc1.1.6.L123.B0 " });
  expect(invoke).toHaveBeenCalledExactlyOnceWith("terminal_preflight");
  expect(result.native).toEqual({ status: "available", result: native() });
  expect(result.hevc).toMatchObject({ codec: "hvc1.1.6.L123.B0", status: "supported" });
});

it("skips all native bind checks when the app already has running video", async () => {
  vi.mocked(isTauri).mockReturnValue(true);
  const result = await runTerminalPreflight({ videoRunning: true });
  expect(result.native).toEqual({ status: "skipped_video_running" });
  expect(result.hevc.status).toBe("supported");
  expect(invoke).not.toHaveBeenCalled();
});

it("reports native bridge failure independently from browser codec capabilities", async () => {
  vi.mocked(isTauri).mockReturnValue(true);
  vi.mocked(invoke).mockRejectedValue(new Error("command missing"));
  const result = await runTerminalPreflight();
  expect(result.native).toEqual({ status: "error", error: "command missing" });
  expect(result.hevc.status).toBe("supported");
});

it.each([
  {},
  null,
  { ...native(), checks: {} },
  {
    ...native(),
    checks: {
      ...native().checks,
      referee_video: { address: "wrong", status: "available", os_error: null },
    },
  },
])("rejects malformed native response %#", async (value) => {
  vi.mocked(isTauri).mockReturnValue(true);
  vi.mocked(invoke).mockResolvedValue(value);
  const result = await runTerminalPreflight();
  expect(result.native).toMatchObject({ status: "error" });
});

it("keeps unsupported and unavailable HEVC/recording capabilities distinct", async () => {
  supported.mockResolvedValue({ supported: false });
  expect((await runTerminalPreflight()).hevc.status).toBe("unsupported");
  vi.stubGlobal("VideoDecoder", undefined);
  vi.stubGlobal("MediaRecorder", undefined);
  vi.stubGlobal("HTMLCanvasElement", { prototype: {} });
  expect(await runTerminalPreflight()).toMatchObject({
    hevc: { status: "unavailable" },
    recording: { available: false, canvasCapture: false, supportedMimeTypes: [] },
  });
});

it("rejects invalid codecs before querying WebCodecs and reports capability query failures", async () => {
  expect((await runTerminalPreflight({ codec: "avc1.42E02A" })).hevc.status).toBe("invalid");
  expect(supported).not.toHaveBeenCalled();
  supported.mockRejectedValueOnce(new Error("driver unavailable"));
  expect((await runTerminalPreflight()).hevc).toMatchObject({
    status: "error",
    error: "driver unavailable",
  });
});

it("continues format queries after one MediaRecorder query throws", async () => {
  mime.mockImplementation((type) => {
    if (type.includes("mp4")) throw new Error("format query failed");
    return true;
  });
  const result = await runTerminalPreflight();
  expect(result.recording.supportedMimeTypes).toEqual(["video/webm;codecs=vp8", "video/webm"]);
  expect(result.recording.errors).toEqual(["video/mp4;codecs=avc1.42E02A: format query failed"]);
});
