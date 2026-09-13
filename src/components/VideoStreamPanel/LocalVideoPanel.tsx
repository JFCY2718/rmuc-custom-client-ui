import { useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { DEFAULT_HEVC_CODEC } from "../../platform/tauri/video/hevcDecoder";
import { LocalVideoSession } from "../../platform/tauri/video/localVideoSession";

export function LocalVideoPanel() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useRef<LocalVideoSession | null>(null);
  const [codec, setCodec] = useState(DEFAULT_HEVC_CODEC);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("未启动");

  useEffect(() => {
    const timer = setInterval(() => {
      const current = session.current;
      if (!current) return;
      if (current.error) {
        setStatus(current.error);
        return;
      }
      const decoder = current.decoder;
      if (!decoder) return;
      const age = decoder.lastFrameAt ? Date.now() - decoder.lastFrameAt : Infinity;
      const state = decoder.waiting ? "等待带参数集的关键帧" : age > 1500 ? "视频中断" : "正在显示";
      setStatus(
        `${state} · ${decoder.width}×${decoder.height} · 已显示 ${decoder.decoded} 帧 · 解码丢弃 ${decoder.dropped} 帧`
      );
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
    setStatus("正在检测 HEVC 解码能力…");
    const current = new LocalVideoSession();
    session.current = current;
    try {
      await current.start(canvas.current, codec);
      setRunning(true);
    } catch (error) {
      setStatus(String(error));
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
      setStatus("已停止");
      const element = canvas.current;
      if (element) element.getContext("2d")?.clearRect(0, 0, element.width, element.height);
    } catch (error) {
      setStatus(String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="本地 HEVC 视频" style={{ marginBottom: 16 }}>
      <strong>本地 HEVC 视频</strong>
      <p>接收本机模拟器视频（127.0.0.1:3334）。</p>
      <canvas
        ref={canvas}
        aria-label="HEVC 解码画面"
        width={640}
        height={360}
        style={{ width: "100%", background: "#000", aspectRatio: "16 / 9", objectFit: "contain" }}
      />
      <p role="status">{status}</p>
      <label>
        HEVC codec{" "}
        <input
          aria-label="HEVC codec"
          value={codec}
          disabled={running || busy}
          onChange={(event) => setCodec(event.target.value)}
        />
      </label>
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button onClick={() => void start()} disabled={!isTauri() || running || busy}>
          启动本地视频
        </button>
        <button onClick={() => void stop()} disabled={!running || busy}>
          停止视频
        </button>
      </div>
      {!isTauri() && <p>请在 Tauri 桌面客户端中启动 UDP 视频。</p>}
    </section>
  );
}
