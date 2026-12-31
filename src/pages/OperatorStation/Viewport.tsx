import { isTauri } from "@tauri-apps/api/core";
import {
  Aperture,
  Crosshair,
  Focus,
  Maximize2,
  X,
  Radio,
  RefreshCw,
  Scan,
  Settings2,
  Video,
  VideoOff,
} from "lucide-react";
import { AimReadout, Sight } from "./Sight";
import type { StationFrame, Unit, VideoController } from "./stationModel";
import { ByteHud } from "./ByteSettings";
import type { ByteLayout } from "./byteLayout";
import { StageNotices } from "./UnitConsole";
import type { DisplayOptions } from "./preferences";

const VIDEO_NAMES = {
  idle: "未接入",
  starting: "正在启动",
  waiting: "等待关键帧",
  playing: "实时图传",
  stalled: "画面中断",
  error: "连接失败",
};
const HEADINGS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
function CompassScale({ yaw }: { yaw: number }) {
  const angle = ((Math.round(yaw) % 360) + 360) % 360;
  const offset = angle % 5;
  return (
    <div className="bearing" title="朝向 · 正北为 0°">
      <div className="bearing-scale">
        {Array.from({ length: 29 }, (_, i) => {
          const value = (angle - offset + (i - 14) * 5 + 360) % 360;
          return (
            <div
              key={i}
              className={value % 15 === 0 ? "major" : ""}
              style={{ left: 50 + (i - 14 - offset / 5) * 3.85 + "%" }}
            >
              {value % 15 === 0 && Math.abs(i - 14 - offset / 5) > 1.5 && (
                <span>{value % 45 === 0 ? HEADINGS[value / 45] : value}</span>
              )}
              <i />
            </div>
          );
        })}
      </div>
      <strong>{String(angle).padStart(3, "0")}°</strong>
      <b />
    </div>
  );
}
function linkText(video: VideoController) {
  if (video.error) return video.error;
  if (video.status === "waiting") {
    if (video.stats.parametersReady) return "已收到参数集，等待关键帧";
    // Field reports: the official client sends the parameter sets once, when it first connects.
    return video.source === "referee"
      ? "等待参数集。一直等不到时，保持这里连接，重新登录官方选手端"
      : "等待 VPS / SPS / PPS 与关键帧";
  }
  if (video.status === "stalled") return "未收到新画面，恢复后将自动显示";
  if (!isTauri()) return "需在桌面版里接收";
  return video.source === "referee" ? "192.168.12.2 · UDP 3334" : "127.0.0.1 · UDP 3334";
}
/** The camera. Own readings stay in the console row. Without a picture it shrinks to a link tile in the side rail. The canvas
 * stays mounted at one place in the tree, because the running decoder draws into it. */
export function Viewport({
  pilot,
  canvas,
  byteLayout,
  video,
  frame,
  unit,
  picture,
  mismatch,
  small,
  focus,
  options,
  setOptions,
  onFocus,
  onView,
  onSettings,
  onReticle,
}: {
  pilot?: React.ReactNode;
  canvas: React.RefObject<HTMLCanvasElement | null>;
  byteLayout: ByteLayout;
  video: VideoController;
  frame: StationFrame;
  unit: Unit;
  picture: boolean;
  mismatch: boolean;
  small: boolean;
  focus: boolean;
  options: DisplayOptions;
  setOptions: (o: DisplayOptions) => void;
  onFocus: () => void;
  onView: () => void;
  onSettings: () => void;
  onReticle: () => void;
}) {
  const active = video.status === "playing";
  const main = picture && !small;
  // The last picture stays up, marked as paused, until the next keyframe or the stall limit.
  const paused = main && video.status === "waiting" && video.stats.frameAgeMs !== null;
  const feed = video.source === "referee" ? "裁判" : "本地";
  const cameraOnly = frame.source === "camera";
  const sameDevice =
    !cameraOnly &&
    unit.id === frame.config.robot &&
    !mismatch &&
    frame.raw.field?.identityMismatch === undefined;
  const readings = !cameraOnly && !mismatch && options.vitals;
  return (
    <section
      className={
        "main-video station-panel status-" +
        video.status +
        (!picture ? " link-tile" : small ? " small-feed" : "") +
        (main && focus ? " focused" : "")
      }
      aria-label="主视频"
    >
      {!main && (
        <header className="rail-title">
          <h2>{picture ? "主视角" : "图传"}</h2>
          {picture ? (
            <button
              className="icon-btn"
              aria-label="返回作战视图"
              title="返回作战视图 (V)"
              onClick={onView}
            >
              <Maximize2 />
            </button>
          ) : (
            <button className="link-source" onClick={onSettings} title="图传设置">
              {feed}图传
              <Settings2 />
            </button>
          )}
        </header>
      )}
      <div
        className="video-stage"
        onDoubleClick={(e) => {
          if (!picture || (e.target as Element).closest("button")) return;
          if (small) onView();
          else onFocus();
        }}
      >
        {main && pilot}
        <canvas
          ref={canvas}
          width={1280}
          height={720}
          className={"hevc-picture" + (active || paused ? " visible" : "")}
          aria-label="HEVC 实时画面"
        />
        {!active && !paused && (
          <div className="signal-lost">
            {video.status === "starting" || video.status === "waiting" ? <Radio /> : <VideoOff />}
            <h3>{VIDEO_NAMES[video.status]}</h3>
            <p>{linkText(video)}</p>
            {!video.running ? (
              <button
                className="small-button"
                disabled={!isTauri() || video.busy}
                onClick={() => void video.start()}
              >
                <Video />
                连接{feed}图传
              </button>
            ) : (
              <button
                className="small-button"
                disabled={video.busy}
                onClick={() => void video.restart()}
              >
                <RefreshCw />
                重新接收
              </button>
            )}
          </div>
        )}
        {main && (
          <div className="camera-controls">
            <div className="cam-actions">
              <button className="image-mode" onClick={onSettings}>
                <Radio />
                {feed}图传{active ? " · " + video.stats.fps + " FPS" : ""}
              </button>
              <button
                title="显示或隐藏准星 (R)"
                aria-label="参考准星"
                aria-pressed={options.reticle}
                onClick={() => setOptions({ ...options, reticle: !options.reticle })}
              >
                <Crosshair />
              </button>
              {focus && (
                <button title="准星参数" aria-label="准星参数" onClick={onReticle}>
                  <Settings2 />
                </button>
              )}
              {/* In focus mode the console row carries the way out, unless there is no telemetry. */}
              {!focus ? (
                <button title="专注视图 (Z)" aria-label="专注视图" onClick={onFocus}>
                  <Focus />
                </button>
              ) : (
                cameraOnly && (
                  <button className="image-mode" onClick={onFocus}>
                    <X />
                    退出专注
                  </button>
                )
              )}
            </div>
          </div>
        )}
        {main && sameDevice && options.compass && unit.yaw !== undefined && (
          <CompassScale yaw={unit.yaw} />
        )}
        {main && active && (options.reticle || options.aim) && (
          <div
            className="sight-frame"
            style={
              video.stats.width && video.stats.height
                ? {
                    width: `min(100%, ${(100 * video.stats.width) / video.stats.height}cqh)`,
                    height: `min(100%, ${(100 * video.stats.height) / video.stats.width}cqw)`,
                  }
                : undefined
            }
          >
            {options.reticle && <Sight options={options} />}
            {/* The 2027 command post has no gun, and its packet reads zero for both. */}
            {options.aim && sameDevice && !(frame.modern && unit.id === "aerial") && (
              <AimReadout unit={unit} options={options} />
            )}
          </div>
        )}
        {main && (
          <StageNotices frame={frame} unit={unit} options={options} mismatch={mismatch}>
            {paused && (
              <span className="picture-paused">
                <Radio />
                画面暂停 · 等待关键帧
              </span>
            )}
            {!mismatch &&
              !sameDevice &&
              frame.sourceLive &&
              frame.raw.field?.identityMismatch === undefined &&
              active && (
                <span>
                  <Aperture />
                  图传仍来自连接机体 · 正在查看 {unit.number} 号数据
                </span>
              )}
          </StageNotices>
        )}
        {picture && small && (
          <button className="preview-fill" aria-label="放大主视角" onClick={onView}>
            <Scan />
          </button>
        )}
        {readings && (main || !picture) && (
          <ByteHud frame={frame} unit={unit} layout={byteLayout} />
        )}
      </div>
    </section>
  );
}
