import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_HEVC_CODEC,
  FRESH_FRAME_MS,
  VIDEO_STALE_MS,
  type RecoveryCode,
  type DropCode,
} from "./hevcDecoder";
import { LocalVideoSession } from "./localVideoSession";

export type VideoViewStatus = "idle" | "starting" | "waiting" | "playing" | "stalled" | "error";
const emptyStats = {
  decoded: 0,
  dropped: 0,
  width: 0,
  height: 0,
  fps: 0,
  waitingForKey: true,
  recoveries: 0,
  recoveryReason: null as string | null,
  frameAgeMs: null as number | null,
  parametersReady: false,
  decodeQueueSize: 0,
  backendFrameAgeMs: null as number | null,
  bridgeFrameAgeMs: null as number | null,
  drawFrameAgeMs: null as number | null,
  meanDrawFrameAgeMs: null as number | null,
  maxDrawFrameAgeMs: 0,
  p95DrawFrameAgeMs: null as number | null,
  p99DrawFrameAgeMs: null as number | null,
  slowFrames: 0,
  drawGaps: 0,
  longestDrawGapMs: null as number | null,
  decodeQueuePeak: 0,
  pendingOutputCount: 0,
  oldestPendingAgeMs: null as number | null,
  backpressureWaits: 0,
  backpressureWaitMs: 0,
  maxBackpressureWaitMs: 0,
  discardedInFlight: 0,
  recoveryCode: null as RecoveryCode | null,
  recoveryAt: null as number | null,
  recoveryCounts: {} as Record<RecoveryCode, number>,
  dropCounts: {} as Record<DropCode, number>,
};

/** Shared controller for the operator viewport and the legacy diagnostics panel. */
export function useLocalVideo() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<LocalVideoSession | null>(null);
  const starting = useRef(false);
  const mounted = useRef(true);
  const [codec, setCodec] = useState(DEFAULT_HEVC_CODEC);
  const [source, setSource] = useState<"simulator" | "referee">("simulator");
  const [running, setRunning] = useState(false);
  const [sessionId, setSessionId] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<VideoViewStatus>("idle");
  const [error, setError] = useState("");
  const [stats, setStats] = useState(emptyStats);
  const sample = useRef({ at: 0, frames: 0, fps: 0 });

  useEffect(() => {
    mounted.current = true;
    const timer = setInterval(() => {
      const current = session.current;
      if (!current) return;
      if (current.error) {
        setStatus("error");
        setError(current.error);
        setRunning(false);
        void current
          .stop()
          .then(() => {
            if (session.current === current) session.current = null;
          })
          .catch((stopError: unknown) => setError(`${current.error}; ${String(stopError)}`));
        return;
      }
      const decoder = current.decoder;
      if (!decoder) return;
      const now = performance.now();
      decoder.checkStale(now);
      const age = decoder.frameAgeMs(now) ?? Infinity;
      const elapsed = now - sample.current.at;
      if (elapsed >= 1000) {
        sample.current = {
          at: now,
          frames: decoder.decoded,
          fps: Math.round(((decoder.decoded - sample.current.frames) * 1000) / elapsed),
        };
      }
      // One lost packet makes the decoder wait for the next keyframe. While the drawn picture
      // is still fresh that is no interruption, and must not cost the operator the control.
      const waiting = decoder.waiting && age >= FRESH_FRAME_MS;
      setStatus(
        decoder.stale
          ? "stalled"
          : waiting
            ? "waiting"
            : age > VIDEO_STALE_MS
              ? "stalled"
              : "playing"
      );
      setStats({
        decoded: decoder.decoded,
        dropped: decoder.dropped,
        width: decoder.width,
        height: decoder.height,
        fps: age > VIDEO_STALE_MS ? 0 : sample.current.fps,
        waitingForKey: decoder.waiting,
        recoveries: decoder.recoveries,
        recoveryReason: decoder.recoveryReason,
        frameAgeMs: Number.isFinite(age) ? Math.round(age) : null,
        parametersReady: decoder.parametersReady,
        decodeQueueSize: decoder.queueSize,
        backendFrameAgeMs: decoder.backendFrameAgeMs,
        bridgeFrameAgeMs: decoder.bridgeFrameAgeMs,
        drawFrameAgeMs: decoder.drawFrameAgeMs,
        meanDrawFrameAgeMs: decoder.meanDrawFrameAgeMs,
        maxDrawFrameAgeMs: decoder.maxDrawFrameAgeMs,
        ...decoder.timings.snapshot(),
        decodeQueuePeak: decoder.decodeQueuePeak,
        pendingOutputCount: decoder.pendingOutputCount,
        oldestPendingAgeMs: decoder.oldestPendingAgeMs,
        backpressureWaits: decoder.backpressureWaits,
        backpressureWaitMs: decoder.backpressureWaitMs,
        maxBackpressureWaitMs: decoder.maxBackpressureWaitMs,
        discardedInFlight: decoder.discardedInFlight,
        recoveryCode: decoder.recoveryCode,
        recoveryAt: decoder.recoveryAt,
        recoveryCounts: { ...decoder.recoveryCounts },
        dropCounts: { ...decoder.dropCounts },
      });
    }, 250);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      void session.current
        ?.stop()
        .catch((error: unknown) => console.error("Video cleanup failed", error));
    };
  }, []);

  const start = async () => {
    if (starting.current || !canvas.current || (session.current && !session.current.error)) return;
    starting.current = true;
    setBusy(true);
    if (session.current) {
      const previous = session.current;
      try {
        await previous.stop();
        if (session.current === previous) session.current = null;
      } catch (stopError) {
        setError(String(stopError));
        setBusy(false);
        starting.current = false;
        return;
      }
    }
    if (!mounted.current || !canvas.current) {
      starting.current = false;
      return;
    }
    setSessionId((previous) => previous + 1);
    setStatus("starting");
    setError("");
    setStats(emptyStats);
    sample.current = { at: performance.now(), frames: 0, fps: 0 };
    const current = new LocalVideoSession();
    session.current = current;
    try {
      await current.start(canvas.current, codec, source);
      setRunning(true);
    } catch (error) {
      setStatus("error");
      setError(String(error));
      session.current = null;
    } finally {
      starting.current = false;
      setBusy(false);
    }
  };

  const stop = async () => {
    setBusy(true);
    try {
      await session.current?.stop();
      session.current = null;
      setRunning(false);
      setStatus("idle");
      setError("");
      setStats(emptyStats);
      const element = canvas.current;
      if (element) element.getContext("2d")?.clearRect(0, 0, element.width, element.height);
      return true;
    } catch (error) {
      setStatus("error");
      setError(String(error));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const restart = async () => {
    if (await stop()) await start();
  };
  const clearPreviousFailure = () => {
    if (!running && status === "error") {
      setStats(emptyStats);
      setError("");
      setStatus("idle");
    }
  };
  return {
    canvas,
    codec,
    setCodec: (next: string) => {
      if (next !== codec) clearPreviousFailure();
      setCodec(next);
    },
    source,
    setSource: (next: typeof source) => {
      if (next !== source) clearPreviousFailure();
      setSource(next);
    },
    sessionId,
    running,
    busy,
    status,
    error,
    stats,
    currentFrameAge: () => session.current?.decoder?.frameAgeMs() ?? Infinity,
    start,
    stop,
    restart,
  };
}
