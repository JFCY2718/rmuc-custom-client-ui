import { PREFLIGHT_RECORDING_TYPES } from "../../lib/tauri/preflight";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { VideoController } from "./stationModel";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import { downloadBlob, makeExportFilename } from "../../utils/fileTransfer";
import { clipIdentity } from "./clipAlignment";

export type LocalClip = {
  file: File;
  duration: number;
  startedAt?: number;
  sessionId?: number;
  source?: VideoController["source"];
  identity?: ReturnType<typeof clipIdentity>;
};
// Both workspaces and the close guard share the same in-memory clip.
// Only an explicit user export writes a file.
type Library = {
  clip: LocalClip | null;
  finish: (() => Promise<void>) | null;
  sessionId?: number;
  packing?: number;
  archiveMessage?: string;
};
let library: Library = { clip: null, finish: null };
const subscribers = new Set<() => void>();
const subscribe = (fn: () => void) => {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
};
const snapshot = () => library;
function replaceLibrary(next: Library) {
  library = next;
  subscribers.forEach((listener) => listener());
}
export const useClipLibrary = () => useSyncExternalStore(subscribe, snapshot);
export async function saveCurrentClip() {
  await library.finish?.();
  if (!library.clip) throw new Error("未产生可导出的录像。");
  exportClip(library.clip);
}
let exportTask: AbortController | undefined;
export const cancelReplayExport = () => exportTask?.abort();
export async function saveReplayArchive() {
  if (exportTask || library.sessionId === undefined) return;
  const task = new AbortController();
  exportTask = task;
  const sessionId = library.sessionId;
  replaceLibrary({ ...library, packing: 0, archiveMessage: "" });
  let message: string | undefined;
  try {
    await library.finish?.();
    task.signal.throwIfAborted();
    const clip = library.clip;
    if (!clip || clip.sessionId !== sessionId) throw new Error("这段录像没有可关联的会话。");
    const tape = useSimulatorStore.getState().recording(sessionId);
    if (!tape) throw new Error("关联的遥测已移除或尚未收到，请单独导出录像。");
    const { buildReplayArchive } = await import("./replayArchive");
    const zip = await buildReplayArchive(tape, clip, {
      signal: task.signal,
      progress: (n) => replaceLibrary({ ...library, packing: n }),
    });
    task.signal.throwIfAborted();
    downloadBlob(makeExportFilename("rmuc-replay").replace(/\.json$/, ".zip"), zip, 30000);
    message = "已发起复盘包导出，请确认 ZIP 文件已保存。";
  } catch (error) {
    message = task.signal.aborted
      ? "已取消打包，录像仍保留。"
      : error instanceof Error
        ? error.message
        : "无法生成复盘包，请分别导出。";
  } finally {
    exportTask = undefined;
    replaceLibrary({ ...library, packing: undefined, archiveMessage: message });
  }
}
const MAX_DURATION = 10 * 60 * 1000;
const MAX_BYTES = 256 * 1024 * 1024;
const FORMATS = PREFLIGHT_RECORDING_TYPES;
type Pending = { recorder: MediaRecorder; complete: Promise<void>; sessionId?: number };
function clearTracks(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop());
}
export function exportClip(clip: LocalClip) {
  downloadBlob(clip.file.name, clip.file, 30000);
}
export async function loadLocalClip(file: File): Promise<LocalClip> {
  if (!file.size || !/[.](mp4|m4v|webm|mov)$/i.test(file.name))
    throw new Error("请选择非空的 MP4、WebM、MOV 或 M4V 视频。");
  const url = URL.createObjectURL(file);
  const el = document.createElement("video");
  el.preload = "metadata";
  el.muted = true;
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const timeout = window.setTimeout(() => finish(NaN), 12000);
      function finish(value: number) {
        window.clearTimeout(timeout);
        if (!Number.isFinite(value) || value <= 0 || !el.videoWidth)
          reject(new Error("无法读取视频时长，请使用本机可解码的视频文件。"));
        else resolve(Math.round(value * 1000));
      }
      el.onerror = () => finish(NaN);
      el.onloadedmetadata = () => {
        if (Number.isFinite(el.duration)) {
          finish(el.duration);
          return;
        }
        // Streaming WebM may only advertise its duration after the first seek.
        el.onseeked = () => finish(Number.isFinite(el.duration) ? el.duration : el.currentTime);
        el.currentTime = 2 ** 31;
      };
      el.src = url;
    });
    const match = /^rmuc-camera-(\d{13})\.(?:mp4|webm)$/i.exec(file.name);
    return { file, duration, startedAt: match ? Number(match[1]) : undefined };
  } finally {
    el.onerror = null;
    el.onloadedmetadata = null;
    el.onseeked = null;
    el.removeAttribute("src");
    el.load();
    URL.revokeObjectURL(url);
  }
}

/** Intentionally opt-in, video track only. Never reads a camera, microphone or desktop surface. */
export function useMatchVideo(
  canvas: React.RefObject<HTMLCanvasElement | null>,
  video: VideoController,
  sessionId?: number
) {
  const [recording, setRecording] = useState(false);
  const { clip, packing, archiveMessage } = useClipLibrary();
  const [message, setMessage] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const pending = useRef<Pending | null>(null);
  const canRecord =
    typeof MediaRecorder !== "undefined" &&
    typeof HTMLCanvasElement.prototype.captureStream === "function";
  const finish = async () => {
    const task = pending.current;
    if (!task) return;
    if (task.recorder.state !== "inactive") task.recorder.stop();
    await task.complete;
  };
  const begin = () => {
    if (
      !canRecord ||
      pending.current ||
      library.finish ||
      exportTask ||
      clip ||
      !canvas.current ||
      video.status !== "playing"
    )
      return;
    let stream: MediaStream | undefined;
    try {
      const mimeType = FORMATS.find((t) => MediaRecorder.isTypeSupported(t));
      if (!mimeType) throw new Error("系统没有可用的视频编码器");
      stream = canvas.current.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2800000 });
      const activeStream = stream;
      const live = useSimulatorStore.getState();
      const identity =
        sessionId !== undefined && sessionId === live.sessionId
          ? clipIdentity(live.config)
          : undefined;
      const startedAt = Date.now(),
        before = performance.now();
      let bytes = 0,
        last = 0;
      const chunks: Blob[] = [];
      let resolve!: () => void;
      const complete = new Promise<void>((done) => {
        resolve = done;
      });
      recorder.ondataavailable = (e) => {
        if (e.data.size === 0) return;
        bytes += e.data.size;
        chunks.push(e.data);
        last = performance.now() - before;
        if (pending.current?.recorder !== recorder) return;
        setElapsed(last);
        if (last >= MAX_DURATION || bytes >= MAX_BYTES) {
          setMessage("已达到本地录像上限，录制自动停止。");
          void finish();
        }
      };
      recorder.onerror = () => {
        setMessage("视频编码失败，请检查可用内存或系统编码支持。");
        void finish();
      };
      recorder.onstop = () => {
        clearTracks(activeStream);
        if (pending.current?.recorder === recorder) {
          pending.current = null;
          setRecording(false);
          if (bytes > 0) {
            const ext = mimeType.includes("mp4") ? "mp4" : "webm";
            const file = new File(chunks, "rmuc-camera-" + startedAt + "." + ext, {
              type: recorder.mimeType || mimeType,
            });
            replaceLibrary({
              ...library,
              clip: {
                file,
                startedAt,
                sessionId,
                source: video.source,
                identity,
                duration: Math.max(1, Math.round(last || performance.now() - before)),
              },
              finish: null,
            });
          } else {
            replaceLibrary({ clip: null, finish: null });
            setMessage("未产生有效视频帧。");
          }
        }
        resolve();
      };
      recorder.start(500);
      pending.current = { recorder, complete, sessionId };
      replaceLibrary({ clip: null, finish, sessionId });
      setMessage("");
      setElapsed(0);
      setRecording(true);
    } catch (error) {
      if (stream) clearTracks(stream);
      setMessage("无法开始录像 · " + String(error));
    }
  };
  useEffect(() => {
    if (recording && (!video.running || video.status === "error" || video.status === "stalled"))
      void finish();
    else if (
      recording &&
      pending.current?.sessionId !== undefined &&
      pending.current.sessionId !== sessionId
    ) {
      void finish();
    }
  }, [recording, video.running, video.status, sessionId]);
  useEffect(
    () => () => {
      const active = pending.current;
      if (active && active.recorder.state !== "inactive") active.recorder.stop();
    },
    []
  );
  const discard = () => {
    if (!library.finish && !exportTask) replaceLibrary({ clip: null, finish: null });
    setMessage("");
  };
  return {
    recording,
    clip,
    elapsed,
    message,
    canRecord,
    begin,
    finish,
    discard,
    packing,
    archiveMessage,
  };
}
export type CaptureControls = ReturnType<typeof useMatchVideo>;
