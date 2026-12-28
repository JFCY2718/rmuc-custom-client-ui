import { invoke, isTauri } from "@tauri-apps/api/core";
import { DEFAULT_HEVC_CODEC } from "../../platform/tauri/video/hevcDecoder";

export type BindStatus = "available" | "address_unavailable" | "in_use" | "denied" | "unknown";
export type BindCheck = { address: string; status: BindStatus; os_error: number | null };
export type NativeTerminalPreflight = {
  platform: string;
  arch: string;
  checks: {
    loopback_video: BindCheck;
    referee_interface: BindCheck;
    referee_video: BindCheck;
  };
};
export type NativePreflight =
  | { status: "available"; result: NativeTerminalPreflight }
  | { status: "browser" | "skipped_video_running" }
  | { status: "error"; error: string };
export type HevcPreflight = {
  codec: string;
  status: "supported" | "unsupported" | "unavailable" | "invalid" | "error";
  error?: string;
};
export type TerminalPreflight = {
  environment: "browser" | "desktop";
  native: NativePreflight;
  hevc: HevcPreflight;
  recording: {
    available: boolean;
    canvasCapture: boolean;
    supportedMimeTypes: string[];
    errors: string[];
  };
};

// Match the formats offered by the current local canvas recorder.
export const PREFLIGHT_RECORDING_TYPES = [
  "video/mp4;codecs=avc1.42E02A",
  "video/webm;codecs=vp8",
  "video/webm",
] as const;
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
const addresses = {
  loopback_video: "127.0.0.1:3334",
  referee_interface: "192.168.12.2:0",
  referee_video: "192.168.12.2:3334",
} as const;

/** Validate the bridge result rather than silently treating malformed data as success. */
function validNative(value: unknown): value is NativeTerminalPreflight {
  if (!value || typeof value !== "object") return false;
  const result = value as NativeTerminalPreflight;
  if (
    typeof result.platform !== "string" ||
    !result.platform ||
    typeof result.arch !== "string" ||
    !result.arch ||
    !result.checks
  )
    return false;
  return Object.entries(addresses).every(([name, address]) => {
    const check = result.checks[name as keyof typeof addresses];
    return (
      check &&
      check.address === address &&
      ["available", "address_unavailable", "in_use", "denied", "unknown"].includes(check.status) &&
      (check.os_error === null || Number.isInteger(check.os_error))
    );
  });
}

async function nativePreflight(desktop: boolean, videoRunning: boolean): Promise<NativePreflight> {
  if (!desktop) return { status: "browser" };
  if (videoRunning) return { status: "skipped_video_running" };
  try {
    const result = await invoke<unknown>("terminal_preflight");
    if (!validNative(result)) throw new Error("原生预检返回格式不符，请确认前后端版本一致");
    return { status: "available", result };
  } catch (error) {
    return { status: "error", error: message(error) };
  }
}

async function hevcPreflight(codec: string): Promise<HevcPreflight> {
  if (!/^(hev1|hvc1)\.[A-Za-z0-9.]+$/.test(codec))
    return { codec, status: "invalid", error: "请输入有效的HEVC codec string" };
  if (typeof VideoDecoder === "undefined" || typeof VideoDecoder.isConfigSupported !== "function")
    return { codec, status: "unavailable" };
  try {
    const result = await VideoDecoder.isConfigSupported({ codec, optimizeForLatency: true });
    return { codec, status: result.supported ? "supported" : "unsupported" };
  } catch (error) {
    return { codec, status: "error", error: message(error) };
  }
}

function recordingPreflight(): TerminalPreflight["recording"] {
  const result: TerminalPreflight["recording"] = {
    available: typeof MediaRecorder !== "undefined",
    canvasCapture:
      typeof HTMLCanvasElement !== "undefined" &&
      typeof HTMLCanvasElement.prototype.captureStream === "function",
    supportedMimeTypes: [],
    errors: [],
  };
  if (!result.available) return result;
  if (typeof MediaRecorder.isTypeSupported !== "function") {
    result.errors.push("MediaRecorder缺少格式查询能力");
    return result;
  }
  for (const type of PREFLIGHT_RECORDING_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(type)) result.supportedMimeTypes.push(type);
    } catch (error) {
      result.errors.push(`${type}: ${message(error)}`);
    }
  }
  return result;
}

/** Read-only capability snapshot. No decoder/recorder construction or media playback.
 * Native UDP sockets are bound and immediately released. This cannot establish
 * referee reachability, firewall allowance or actual HEVC decoding/recording success.
 * Pass videoRunning=true whenever this app currently owns its video receive socket.
 */
export async function runTerminalPreflight({
  codec = DEFAULT_HEVC_CODEC,
  videoRunning = false,
}: {
  codec?: string;
  videoRunning?: boolean;
} = {}): Promise<TerminalPreflight> {
  const desktop = isTauri();
  const recording = recordingPreflight();
  const [native, hevc] = await Promise.all([
    nativePreflight(desktop, videoRunning),
    hevcPreflight(codec.trim()),
  ]);
  return { environment: desktop ? "desktop" : "browser", native, hevc, recording };
}
