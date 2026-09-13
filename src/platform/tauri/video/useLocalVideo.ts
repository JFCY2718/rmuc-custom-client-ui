import { useEffect, useRef, useState } from "react";
import { DEFAULT_HEVC_CODEC } from "./hevcDecoder";
import { LocalVideoSession } from "./localVideoSession";

export type VideoViewStatus = "idle" | "starting" | "waiting" | "playing" | "stalled" | "error";
const emptyStats = { decoded: 0, dropped: 0, width: 0, height: 0, fps: 0 };

/** Shared controller for the operator viewport and the legacy diagnostics panel. */
export function useLocalVideo() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<LocalVideoSession | null>(null);
  const [codec, setCodec] = useState(DEFAULT_HEVC_CODEC);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<VideoViewStatus>("idle");
  const [error, setError] = useState("");
  const [stats, setStats] = useState(emptyStats);
  const sample = useRef({ at: 0, frames: 0, fps: 0 });

  useEffect(() => {
    const timer = setInterval(() => {
      const current = session.current;
      if (!current) return;
      if (current.error) {
        setStatus("error");
        setError(current.error);
        return;
      }
      const decoder = current.decoder;
      if (!decoder) return;
      const now = Date.now();
      const age = decoder.lastFrameAt ? now - decoder.lastFrameAt : Infinity;
      if (now - sample.current.at >= 1000) {
        const elapsed = now - sample.current.at;
        sample.current = {
          at: now,
          frames: decoder.decoded,
          fps: sample.current.at
            ? Math.round(((decoder.decoded - sample.current.frames) * 1000) / elapsed)
            : 0,
        };
      }
      setStatus(decoder.waiting ? "waiting" : age > 1500 ? "stalled" : "playing");
      setStats({
        decoded: decoder.decoded,
        dropped: decoder.dropped,
        width: decoder.width,
        height: decoder.height,
        fps: age > 1500 ? 0 : sample.current.fps,
      });
    }, 250);
    return () => {
      clearInterval(timer);
      void session.current
        ?.stop()
        .catch((error: unknown) => console.error("Video cleanup failed", error));
    };
  }, []);

  const start = async () => {
    if (!canvas.current || session.current) return;
    setBusy(true);
    setStatus("starting");
    setError("");
    setStats(emptyStats);
    sample.current = { at: Date.now(), frames: 0, fps: 0 };
    const current = new LocalVideoSession();
    session.current = current;
    try {
      await current.start(canvas.current, codec);
      setRunning(true);
    } catch (error) {
      setStatus("error");
      setError(String(error));
      session.current = null;
    } finally {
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
  return { canvas, codec, setCodec, running, busy, status, error, stats, start, stop };
}
