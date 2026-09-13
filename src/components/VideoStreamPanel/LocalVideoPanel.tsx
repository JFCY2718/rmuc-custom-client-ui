import { isTauri } from "@tauri-apps/api/core";
import { useLocalVideo } from "../../platform/tauri/video/useLocalVideo";

export function LocalVideoPanel() {
  const {
    canvas,
    codec,
    setCodec,
    running,
    busy,
    status: state,
    error,
    stats,
    start,
    stop,
  } = useLocalVideo();
  const label = {
    idle: "已停止",
    starting: "正在检测 HEVC 解码能力…",
    waiting: "等待带参数集的关键帧",
    playing: "正在显示",
    stalled: "视频中断",
    error: "解码错误",
  }[state];
  const status =
    error ||
    (state === "idle"
      ? label
      : `${label} · ${stats.width}×${stats.height} · 已显示 ${stats.decoded} 帧 · 解码丢弃 ${stats.dropped} 帧`);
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
