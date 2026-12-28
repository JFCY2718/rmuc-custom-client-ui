import { isTauri } from "@tauri-apps/api/core";
import {
  AlertTriangle,
  Aperture,
  BatteryCharging,
  Crosshair,
  Cpu,
  Focus,
  HeartPulse,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Scan,
  Settings2,
  Thermometer,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { fieldPacket, numeric } from "../../state/live/season27Telemetry";
import { Sight } from "./Sight";
import { ratio } from "./operatorModel";
import {
  display,
  groundCoordinates,
  unitAlerts,
  urgent,
  type StationFrame,
  type Unit,
  type VideoController,
} from "./stationModel";
import arena from "../../assets/season27/arena.png";
import { ByteHud } from "./ByteSettings";
import type { ByteLayout } from "./byteLayout";
import { AirOverview, RoleReadout } from "./RoleReadout";
import { UnitIcon } from "./MatchPanels";
import type { DisplayOptions } from "./preferences";

const VIDEO_NAMES = {
  idle: "未连接图传",
  starting: "正在启动接收器",
  waiting: "等待解码关键帧",
  playing: "实时图传",
  stalled: "视频中断",
  error: "图传连接失败",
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
function Vitals({
  unit,
  frame,
  options,
}: {
  unit: Unit;
  frame: StationFrame;
  options: DisplayOptions;
}) {
  if (frame.modern && unit.id === "aerial") return <AirOverview frame={frame} />;
  const warnings = unitAlerts(unit, options);
  const health = ratio(unit.hp ?? 0, unit.maxHp ?? 0);
  const heat = ratio(unit.heat ?? 0, unit.limit ?? 0);
  const current = frame.config.robot === unit.id;
  const active = frame.raw.field?.identityMismatch === undefined && current;
  const observe = frame.modern && !current && frame.source !== "demo";
  const lockedModule =
    frame.available &&
    frame.modern &&
    active &&
    unit.id === "hero" &&
    numeric(fieldPacket(frame.raw, "RobotModuleStatus", frame.now), "modular_42mm") === 0;
  const rate = active
    ? numeric(
        fieldPacket(frame.raw, "RobotDynamicStatus", frame.now, 1500),
        "last_projectile_fire_rate"
      )
    : undefined;
  return (
    <section className="hud-vitals" aria-label="所选机器人遥测">
      <div className={"hud-life" + (warnings.hp ? " low" : "")} title="当前血量 / 血量上限">
        <div>
          <svg viewBox="0 0 24 24" className="cross-plus" fill="currentColor">
            <path d="M8 2h8v6h6v8h-6v6H8v-6H2V8h6z" />
          </svg>
          <strong>{display(unit.hp)}</strong>
          <span>
            {!observe || unit.maxHp !== undefined ? "/ " + display(unit.maxHp) : ""} <b>HP</b>
          </span>
        </div>
        <div className={"track segmented" + (unit.maxHp === undefined ? " unknown" : "")}>
          <i style={{ width: health + "%" }} />
        </div>
      </div>
      {observe ? (
        <>
          <div className="hud-observation">
            <span>地图坐标 · 米</span>
            <b>{groundCoordinates(unit.position, frame.config)}</b>
          </div>
          <div className="hud-observation">
            <span>当前观察</span>
            <b>
              {unit.number} · {unit.name}
            </b>
          </div>
        </>
      ) : (
        <>
          <div className="hud-energy">
            <div>
              <BatteryCharging />
              <span>
                {frame.modern
                  ? "缓冲能量"
                  : frame.source === "development"
                    ? "底盘功率"
                    : "底盘能量"}
              </span>
              <b>{display(unit.energy)}</b>
              <small>{frame.modern ? "J" : frame.source === "development" ? "W" : ""}</small>
            </div>
            {unit.maxEnergy && (
              <div className="track">
                <i style={{ width: ratio(unit.energy ?? 0, unit.maxEnergy) + "%" }} />
              </div>
            )}
          </div>
          {lockedModule ? (
            <div className="hud-module">
              <span>
                <Cpu />
                42 mm 模块
              </span>
              <b>未获安装权限</b>
            </div>
          ) : (
            <div className={"hud-heat" + (warnings.heat ? " low" : "")}>
              <div>
                <Thermometer />
                <span>热量</span>
                <b>{display(unit.heat)}</b>
                <small>/ {display(unit.limit)}</small>
              </div>
              <div className="track">
                <i style={{ width: heat + "%" }} />
              </div>
            </div>
          )}
          <div
            className={"hud-ammo" + (warnings.ammo ? " low" : "")}
            title={
              rate !== undefined && unit.ammo !== undefined
                ? "上次射速 " + rate.toFixed(1) + " m/s"
                : "剩余允许发弹量"
            }
          >
            <svg viewBox="0 0 40 32" fill="currentColor" aria-hidden="true">
              <path d="M4 26V10L8 3l4 7v16zM16 26V10l4-7 4 7v16zM28 26V10l4-7 4 7v16zM4 28h8v3H4zm12 0h8v3h-8zm12 0h8v3h-8z" />
            </svg>
            <strong>{display(unit.ammo)}</strong>
            <span>发</span>
          </div>
        </>
      )}
      <span className="sr-only">
        {unit.name} · 队伍经济 {display(frame.economy)} 金币
      </span>
    </section>
  );
}
export function Viewport({
  pilot,
  focusDrive,
  canvas,
  byteLayout,
  video,
  frame,
  unit,
  small,
  focus,
  options,
  setOptions,
  onFocus,
  onView,
  onDetails,
  onSettings,
  onReticle,
  paused,
  togglePause,
}: {
  pilot?: React.ReactNode;
  focusDrive?: React.ReactNode;
  canvas: React.RefObject<HTMLCanvasElement | null>;
  byteLayout: ByteLayout;
  video: VideoController;
  frame: StationFrame;
  unit: Unit;
  small: boolean;
  focus: boolean;
  options: DisplayOptions;
  setOptions: (o: DisplayOptions) => void;
  onFocus: () => void;
  onView: () => void;
  onDetails: () => void;
  onSettings: () => void;
  onReticle: () => void;
  paused: boolean;
  togglePause: () => void;
}) {
  const demo = frame.source === "demo" && video.status === "idle";
  const active = video.status === "playing";
  const showDemo = demo && video.source === "simulator";
  const mismatch =
    (frame.source === "demo" && active) ||
    (frame.sourceLive && video.source !== frame.config.source && video.status !== "idle");
  const notice = mismatch ? undefined : urgent(frame, unit, options);
  const feed = video.source === "referee" ? "裁判" : "本地";
  const cameraOnly = frame.source === "camera";
  const sameDevice =
    !cameraOnly &&
    (unit.id === frame.config.robot || showDemo) &&
    !mismatch &&
    frame.raw.field?.identityMismatch === undefined;
  return (
    <section
      className={
        "main-video station-panel status-" +
        video.status +
        (small ? " small-feed" : "") +
        (showDemo ? " training" : "") +
        (focus ? " focused" : "")
      }
      aria-label="主视频"
    >
      {small && (
        <header className="rail-title">
          <h2>
            <Video />
            主视角
          </h2>
          <button
            className="icon-btn"
            aria-label="返回作战视图"
            title="返回作战视图 (V)"
            onClick={onView}
          >
            <Maximize2 />
          </button>
        </header>
      )}
      <div
        className="video-stage"
        onDoubleClick={(e) => {
          if (!(e.target as Element).closest("button")) {
            if (small) onView();
            else onFocus();
          }
        }}
      >
        {!small && pilot}
        {showDemo && (
          <img src={arena} alt="离线训练赛场示意画面" className="training-shot" draggable="false" />
        )}
        <canvas
          ref={canvas}
          width={1280}
          height={720}
          className={"hevc-picture" + (active ? " visible" : "")}
          aria-label="HEVC 实时画面"
        />
        {active || showDemo ? (
          <div className="shade" />
        ) : (
          <div className="signal-lost">
            {video.status === "starting" || video.status === "waiting" ? <Radio /> : <VideoOff />}
            <h3>{VIDEO_NAMES[video.status]}</h3>
            {!small && (
              <p>
                {video.error ||
                  (video.status === "waiting"
                    ? video.stats.parametersReady
                      ? "已收到参数集，等待关键帧"
                      : "等待 VPS / SPS / PPS 与关键帧"
                    : video.status === "stalled"
                      ? "未收到新画面，恢复后将自动显示"
                      : video.source === "referee"
                        ? "192.168.12.2 · UDP 3334"
                        : "127.0.0.1 · UDP 3334")}
              </p>
            )}
            {!video.running ? (
              <button
                className="primary-action"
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
        <div className="hud-outline" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="camera-controls">
          {cameraOnly ? (
            <button className="pilot-badge" onClick={onSettings}>
              <Video />
              {feed}图传 · 无遥测
            </button>
          ) : (
            <button className="pilot-badge" aria-label="机体详情" onClick={onDetails}>
              <UnitIcon kind={unit.icon} />
              <b>{unit.number}</b>
              <span>{unit.name}</span>
              {unit.level !== undefined && unit.id.startsWith("infantry") && (
                <small>LV.{unit.level}</small>
              )}
            </button>
          )}
          <div className="cam-actions">
            {showDemo ? (
              <button
                className="image-mode"
                onClick={togglePause}
                title={paused ? "继续演示" : "暂停演示"}
                aria-label={paused ? "继续演示" : "暂停演示"}
              >
                {paused ? <Play /> : <Pause />}
                {paused ? "演示暂停" : "场景示意"}
              </button>
            ) : (
              <button className="image-mode" onClick={onSettings}>
                <Radio />
                {feed}图传{active ? " · " + video.stats.fps + " FPS" : ""}
              </button>
            )}
            <button
              title="显示或隐藏准星 (R)"
              aria-label="参考准星"
              aria-pressed={options.reticle}
              onClick={() => setOptions({ ...options, reticle: !options.reticle })}
            >
              <Crosshair />
            </button>
            <button
              title={focus ? "退出专注 (Z)" : "专注视图 (Z)"}
              aria-label={focus ? "退出专注" : "专注视图"}
              onClick={onFocus}
            >
              {focus ? <Minimize2 /> : <Focus />}
            </button>
          </div>
        </div>
        {!small && sameDevice && options.compass && unit.yaw !== undefined && (
          <CompassScale yaw={unit.yaw} />
        )}
        {(active || showDemo) && !small && options.reticle && (
          <div
            className="sight-frame"
            style={
              active && video.stats.width && video.stats.height
                ? {
                    width: `min(100%, ${(100 * video.stats.width) / video.stats.height}cqh)`,
                    height: `min(100%, ${(100 * video.stats.height) / video.stats.width}cqw)`,
                  }
                : undefined
            }
          >
            <Sight options={options} />
          </div>
        )}
        {!small && (
          <div className="camera-notices">
            {!!frame.end && <span className="round-end">{frame.end}</span>}
            {mismatch ? (
              <span className="warning">
                <AlertTriangle />
                图传与遥测来源不同
              </span>
            ) : !sameDevice &&
              frame.sourceLive &&
              frame.raw.field?.identityMismatch === undefined &&
              active ? (
              <span>
                <Aperture />
                图传仍来自连接机体 · 正在查看 {unit.number} 号数据
              </span>
            ) : null}
            {notice && (
              <span className={notice.level}>
                <AlertTriangle />
                {notice.text}
              </span>
            )}
          </div>
        )}
        {!small && !cameraOnly && !mismatch && options.vitals && (
          <>
            <RoleReadout frame={frame} unit={unit} />
            <ByteHud frame={frame} unit={unit} layout={byteLayout} />
            <Vitals frame={frame} unit={unit} options={options} />
          </>
        )}
        {small && (
          <button className="preview-fill" aria-label="放大主视角" onClick={onView}>
            <Scan />
          </button>
        )}
        {focus && (
          <div className="focus-controls">
            {focusDrive}
            <span>
              <HeartPulse />
              {frame.phase}
            </span>
            <button title="准星参数" onClick={onReticle}>
              <Settings2 />
            </button>
            <button onClick={onFocus}>
              <X />
              退出专注
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
