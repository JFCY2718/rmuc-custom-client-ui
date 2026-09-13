import { useEffect, useMemo, useRef, useState } from "react";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import { SimulatorSettings, SimulatorCommands } from "./SimulatorSettings";
import { isTauri } from "@tauri-apps/api/core";
import { useGameState } from "../../state/game/useGameState";
import type { RobotId } from "../../state/game/gameState";
import { useClientRuntimeStore } from "../../state/runtime/useClientRuntimeStore";
import { useLocalVideo } from "../../platform/tauri/video/useLocalVideo";
import { rankOperatorHudAlerts } from "../../ui/operatorHud/operatorHudAlertPriority";
import { CommandArea } from "../../components/CommandArea/CommandArea";
import { TacticalMap } from "./TacticalMap";
import { isEditing, matchClock, PHASE_NAMES, ratio, ROBOT_ROLES } from "./operatorModel";
import hero from "../../assets/rm26/hero.svg";
import engineer from "../../assets/rm26/engineer.svg";
import infantry from "../../assets/rm26/infantry.svg";
import sentry from "../../assets/rm26/sentry.svg";
import drone from "../../assets/rm26/drone.svg";
import "./operatorStation.css";

const icons: Record<string, string> = { hero, engineer, infantry, sentry, drone };
const VIDEO_NAMES = {
  idle: "未启动",
  starting: "连接中",
  waiting: "等待关键帧",
  playing: "实时画面",
  stalled: "视频中断",
  error: "连接失败",
};

export function OperatorStation({ onDeveloper }: { onDeveloper: () => void }) {
  const demoGame = useGameState();
  const live = useSimulatorStore();
  const game = live.enabled ? live.telemetry.game : demoGame;
  const mode = useClientRuntimeStore((s) => s.runtime.mode);
  const [selected, setSelected] = useState<RobotId>("hero");
  const [layout, setLayout] = useState<"video" | "map">("video");
  const [mirrored, setMirrored] = useState(false);
  const [reticle, setReticle] = useState(false);
  const [full, setFull] = useState(false);
  const [now, setNow] = useState(0);
  const [modal, setModal] = useState<"settings" | "commands" | "events" | null>(null);
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const root = useRef<HTMLElement>(null);
  const {
    canvas: videoCanvas,
    codec: videoCodec,
    setCodec: setVideoCodec,
    running: videoRunning,
    busy: videoBusy,
    status: videoStatus,
    error: videoError,
    stats: videoStats,
    start: startVideo,
    stop: stopVideo,
  } = useLocalVideo();
  const available = live.enabled || mode !== "official_locked";
  const stale = available && (!game.updatedAt || (now > 0 && now - game.updatedAt > 2000));
  const robot = game.robots[selected];
  const role = ROBOT_ROLES.find((r) => r.id === selected)!;
  const fresh = (key: string) =>
    !live.enabled ||
    (live.status === "connected" &&
      Boolean(live.telemetry.seen[key]) &&
      now - live.telemetry.seen[key] < 3000);
  const read = (value: number, key?: string) =>
    available && !stale && (!live.enabled || (!!key && fresh(key)))
      ? String(Math.round(value))
      : "—";
  const robotRead = (value: number, field: string) => read(value, selected + "." + field);
  const events = useMemo(
    () =>
      rankOperatorHudAlerts(
        game.events.map((event) => ({
          ...event,
          message: event.text,
          category: "match",
          active: true,
        }))
      ),
    [game.events]
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (modal && element && !element.open) element.showModal();
    if (!modal && element?.open) element.close();
  }, [modal]);
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.current?.requestFullscreen();
    } catch {
      setNotice("当前环境未允许全屏，可使用窗口最大化。");
    }
  };
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        modal ||
        isEditing(event.target)
      )
        return;
      if (event.key.toLowerCase() === "v") {
        event.preventDefault();
        setLayout((value) => (value === "video" ? "map" : "video"));
      }
      if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        void toggleFull();
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [modal]);

  return (
    <main ref={root} className={`operator-station layout-${layout}`}>
      <header className="station-topbar">
        <div className="station-brand">
          <span className="brand-symbol">
            R<span>26</span>
          </span>
          <div>
            <strong>机甲作战终端</strong>
            <span>RMUC / OPERATOR STATION</span>
          </div>
        </div>
        <nav className="view-switch" aria-label="主视图">
          <button aria-pressed={layout === "video"} onClick={() => setLayout("video")}>
            视频作战
          </button>
          <button aria-pressed={layout === "map"} onClick={() => setLayout("map")}>
            战术态势
          </button>
          <kbd>V</kbd>
        </nav>
        <div className="station-top-actions">
          <span className="data-badge">
            <i />
            {live.enabled
              ? live.status === "connected"
                ? "本机 MQTT"
                : "MQTT 未连接"
              : mode === "mock"
                ? "演示数据"
                : mode === "dev_official"
                  ? "本地协议调试"
                  : "正式连接锁定"}
          </span>
          <button
            className="chrome-button"
            onClick={() => void toggleFull()}
            aria-label={full ? "退出全屏" : "全屏"}
          >
            {full ? "退出全屏" : "全屏"}
            <kbd>F</kbd>
          </button>
          <button className="chrome-button" onClick={() => setModal("settings")}>
            设置
          </button>
        </div>
      </header>

      <section className="match-strip" aria-label="比赛状态">
        <div className="team-status red-side">
          <div className="team-label">
            <i />
            <strong>红方基地</strong>
            <span>RED ALLIANCE</span>
          </div>
          <strong className="base-hp">
            {read(game.match.redBaseHp, "redBaseHp")}
            <small>HP</small>
          </strong>
          <span className="outpost">
            前哨站 <b>{read(game.match.redOutpostHp, "redOutpostHp")}</b>
          </span>
        </div>
        <div className="match-clock">
          <span>
            {available && fresh("phase") ? PHASE_NAMES[game.match.phase] : "等待比赛数据"}
          </span>
          <strong>
            {available && !stale && fresh("clock")
              ? matchClock(game.match.remainingSeconds)
              : "—:—"}
          </strong>
          <span className="clock-detail">{stale ? "遥测已过期" : "ROBO MASTER · 2026"}</span>
        </div>
        <div className="team-status blue-side">
          <div className="team-label">
            <i />
            <strong>蓝方基地</strong>
            <span>BLUE ALLIANCE</span>
          </div>
          <strong className="base-hp">
            {read(game.match.blueBaseHp, "blueBaseHp")}
            <small>HP</small>
          </strong>
          <span className="outpost">
            前哨站 <b>{read(game.match.blueOutpostHp, "blueOutpostHp")}</b>
          </span>
        </div>
      </section>

      <div className="station-workspace">
        <section className={`station-panel main-video status-${videoStatus}`} aria-label="主视频">
          <header className="panel-heading">
            <div>
              <span className="section-index">01</span>
              <h2>主图传</h2>
              <span className="panel-note">PRIMARY FEED</span>
            </div>
            <span className={`feed-state ${videoStatus}`}>
              <i />
              {VIDEO_NAMES[videoStatus]}
            </span>
          </header>
          <div className="video-stage">
            <canvas ref={videoCanvas} width={1280} height={720} aria-label="HEVC 实时画面" />
            {videoStatus !== "playing" && (
              <div className="video-empty">
                <div className="signal-symbol" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <span className="empty-overline">LOCAL VIDEO LINK</span>
                <h2>{videoStatus === "idle" ? "等待图传接入" : VIDEO_NAMES[videoStatus]}</h2>
                <p>
                  {videoError ||
                    (videoStatus === "stalled"
                      ? "未收到新画面，请检查发送端。"
                      : "接入本机视频源，画面将在此显示。")}
                </p>
                {!videoRunning && (
                  <button
                    className="primary-action"
                    disabled={!isTauri() || videoBusy}
                    onClick={() => void startVideo()}
                  >
                    {videoBusy ? "正在连接…" : "连接本地图传"}
                    <span>↗</span>
                  </button>
                )}
                {!isTauri() && <small>请在桌面客户端中连接图传</small>}
              </div>
            )}
            {reticle && videoStatus === "playing" && (
              <div className="station-reticle" aria-hidden="true">
                <span />
                <i />
              </div>
            )}
            <div className="video-corner top-left">
              <span className="corner-label">
                TELEMETRY / {live.enabled ? "LOCAL MQTT" : available ? "DEMO" : "UNAVAILABLE"}
              </span>
              <strong>
                {role.number}
                <span>{role.name}</span>
              </strong>
            </div>
            <span className="video-corner top-right">
              {videoStatus === "playing"
                ? `${videoStats.width} × ${videoStats.height}`
                : "HEVC / H.265"}
            </span>
            <div className="video-corner bottom-left">
              <span className="corner-label">机器人状态</span>
              <strong>
                {robotRead(robot.hp, "hp")}
                <small> / {robotRead(robot.maxHp, "maxHp")} HP</small>
              </strong>
              <div className="hud-hp">
                <i
                  style={{
                    width: `${available && !stale && fresh(selected + ".hp") && fresh(selected + ".maxHp") ? ratio(robot.hp, robot.maxHp) : 0}%`,
                  }}
                />
              </div>
            </div>
            <div className="video-corner bottom-right">
              <span className="corner-label">剩余弹量</span>
              <strong>
                {robotRead(robot.ammo, "ammo")}
                <small>发</small>
              </strong>
            </div>
            {stale && <span className="telemetry-stale">遥测已过期 · 数值暂不可用</span>}
          </div>
          <footer className="video-toolbar">
            <span>
              <i className={`status-dot ${videoStatus === "playing" ? "good" : ""}`} />
              {videoRunning ? "本地图传" : "尚未连接"}
            </span>
            <span className="video-stat">
              {videoStats.fps}
              <small>FPS</small>
            </span>
            <span className="video-stat">
              {videoStats.dropped}
              <small>解码丢弃</small>
            </span>
            <div className="video-toolbar-actions">
              <button
                className="quiet-button"
                aria-pressed={reticle}
                onClick={() => setReticle(!reticle)}
              >
                参考准星 {reticle ? "开" : "关"}
              </button>
              {videoRunning && (
                <button
                  className="small-button"
                  disabled={videoBusy}
                  onClick={() => void stopVideo()}
                >
                  断开图传
                </button>
              )}
            </div>
          </footer>
        </section>

        <TacticalMap
          robots={game.robots}
          selected={selected}
          onSelect={setSelected}
          mirrored={mirrored}
          onMirror={() => setMirrored(!mirrored)}
          stale={stale}
          enabled={available}
          visibleIds={
            live.enabled
              ? ROBOT_ROLES.filter((role) => fresh(role.id + ".position")).map((role) => role.id)
              : undefined
          }
          sourceLabel={live.enabled ? "本机 MQTT 位置" : "演示位置"}
        />

        <section className="station-panel squad-panel" aria-label="机器人列表">
          <header className="panel-heading">
            <div>
              <span className="section-index">03</span>
              <h2>机器人状态</h2>
            </div>
            <span className="panel-note">
              {live.enabled ? "本机 MQTT" : available ? "演示遥测" : "未连接"}
            </span>
          </header>
          <div className="squad-list">
            {ROBOT_ROLES.map((item) => {
              const unit = game.robots[item.id];
              const selectedUnit = item.id === selected;
              return (
                <button
                  key={item.id}
                  className={`squad-row ${selectedUnit ? "selected" : ""}`}
                  onClick={() => setSelected(item.id)}
                  aria-label={`查看${item.name}状态`}
                  aria-pressed={selectedUnit}
                >
                  <span className="squad-number">{item.number}</span>
                  <img src={icons[item.icon]} alt="" />
                  <span className="squad-name">{item.name}</span>
                  <span className="squad-health">
                    <b>{read(unit.hp, item.id + ".hp")}</b>
                    <i>
                      <span
                        style={{
                          width: `${available && !stale && fresh(item.id + ".hp") && fresh(item.id + ".maxHp") ? ratio(unit.hp, unit.maxHp) : 0}%`,
                        }}
                      />
                    </i>
                  </span>
                  <span
                    className={`unit-state ${available && !stale && unit.online ? "good" : ""}`}
                  >
                    {!available || stale || !fresh(item.id + ".online")
                      ? "未知"
                      : unit.online
                        ? "在线"
                        : "离线"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <section className="robot-console" aria-label="所选机器人遥测">
        <div className="selected-identity">
          <span>{role.number}</span>
          <div>
            <small>当前观察</small>
            <strong>{role.name}</strong>
          </div>
          <span className="demo-tag">{live.enabled ? "本机" : available ? "演示" : "无数据"}</span>
        </div>
        <div className="console-metric heat-metric">
          <span>
            枪口热量{" "}
            <b>
              {robotRead(robot.heat, "heat")}
              <small> / {robotRead(robot.heatLimit, "heatLimit")}</small>
            </b>
          </span>
          <div className="metric-track">
            <i
              style={{
                width: `${available && !stale && fresh(selected + ".heat") && fresh(selected + ".heatLimit") ? ratio(robot.heat, robot.heatLimit) : 0}%`,
              }}
            />
          </div>
        </div>
        <div className="console-metric">
          <span>剩余弹量</span>
          <strong>
            {robotRead(robot.ammo, "ammo")}
            <small>发</small>
          </strong>
        </div>
        <div className="console-metric">
          <span>{live.enabled ? "底盘能量" : "底盘功率"}</span>
          <strong>
            {live.enabled
              ? robotRead(robot.chassisEnergy, "chassisEnergy")
              : read(robot.chassisPower)}
            <small>{live.enabled ? "" : "W"}</small>
          </strong>
        </div>
        <div className="console-metric">
          <span>队伍经济</span>
          <strong>
            {read(game.match.economy, "economy")}
            <small>金币</small>
          </strong>
        </div>
        <button
          className="command-trigger"
          onClick={() => setModal("commands")}
          disabled={!available || (live.enabled && live.status !== "connected")}
        >
          {live.enabled ? "指令联调" : "指令演练"}
          <span>打开面板 ↗</span>
        </button>
      </section>

      <footer className="station-footer">
        <button onClick={() => setModal("events")} className="event-preview">
          <span className="event-label">事件</span>
          <span>{available ? events[0]?.message || "暂无赛事事件" : "等待真实遥测接入"}</span>
          <b>{available ? events.length : 0}</b>
        </button>
        <span className="footer-source">
          遥测：
          {live.enabled ? "MQTT · " + live.received + " 包" : available ? "演示 / 本地" : "未连接"}
          <i />
          视频：{VIDEO_NAMES[videoStatus]}
        </span>
        <button className="quiet-button" onClick={() => setModal("settings")}>
          工作台与设置 ↗
        </button>
      </footer>

      <dialog
        ref={dialog}
        className="station-dialog"
        onClose={() => setModal(null)}
        aria-label={
          modal === "settings" ? "客户端设置" : modal === "commands" ? "本地指令演练" : "赛事事件"
        }
      >
        <header>
          <div>
            <span className="empty-overline">OPERATOR STATION</span>
            <h2>
              {modal === "settings"
                ? "客户端设置"
                : modal === "commands"
                  ? "本地指令演练"
                  : "赛事事件"}
            </h2>
          </div>
          <button
            className="chrome-button"
            autoFocus
            onClick={() => setModal(null)}
            aria-label="关闭面板"
          >
            关闭 ×
          </button>
        </header>
        {modal === "settings" && (
          <div className="settings-content">
            <SimulatorSettings />
            <p>
              当前遥测为
              {live.enabled ? "本机 MQTT 数据" : available ? "演示 / 本地调试数据" : "锁定状态"}
              。本地图传可独立接入。
            </p>
            <label className="settings-field">
              <span>HEVC codec</span>
              <input
                value={videoCodec}
                disabled={videoRunning || videoBusy}
                onChange={(event) => setVideoCodec(event.target.value)}
              />
              <small>需与发送端的编码 profile 一致；连接时不可修改。</small>
            </label>
            <div className="settings-row">
              <div>
                <strong>参考准星</strong>
                <p>仅用于画面参考，尚未标定。</p>
              </div>
              <button
                className="small-button"
                aria-pressed={reticle}
                onClick={() => setReticle(!reticle)}
              >
                {reticle ? "已开启" : "已关闭"}
              </button>
            </div>
            <div className="settings-row">
              <div>
                <strong>开发工作台</strong>
                <p>数据源、协议诊断、布局定制与原有工具。</p>
              </div>
              <button
                className="primary-action"
                disabled={videoBusy || live.busy}
                onClick={async () => {
                  if (!(await stopVideo())) return;
                  if (document.fullscreenElement) {
                    try {
                      await document.exitFullscreen();
                    } catch {
                      setNotice("退出全屏失败，请按 Esc 后进入工作台。");
                      return;
                    }
                  }
                  if (!(await live.disconnect())) return;
                  onDeveloper();
                }}
              >
                进入工作台 ↗
              </button>
            </div>
            <div className="shortcut-list">
              <span>
                <kbd>V</kbd>切换视频 / 地图
              </span>
              <span>
                <kbd>F</kbd>全屏
              </span>
              <span>
                <kbd>Esc</kbd>关闭面板 / 退出全屏
              </span>
            </div>
            <p className="reference-credit">
              底图：官方规则 V2.2.0 图 4-1 · 角色图标：RM26_Client / 复旦大学星云 EGA
              <br />
              本地联调界面 · 比赛链路尚未完成实机验收
            </p>
          </div>
        )}
        {modal === "commands" && (
          <div className="command-dialog-content">
            {live.enabled ? (
              <SimulatorCommands />
            ) : (
              <>
                <p className="local-only-note">
                  本地演练，不发送比赛控制指令。选择操作后可查看本地处理结果。
                </p>
                <CommandArea operator robotId={selected} />
              </>
            )}
          </div>
        )}
        {modal === "events" && (
          <div className="station-events">
            {available && events.length ? (
              events.map((event) => (
                <article key={event.id} className={`station-event ${event.level}`}>
                  <time>
                    {new Date(event.timestamp).toLocaleTimeString("zh-CN", { hour12: false })}
                  </time>
                  <p>{event.message}</p>
                  <span>
                    {event.level === "critical"
                      ? "严重"
                      : event.level === "warning"
                        ? "注意"
                        : "信息"}
                  </span>
                </article>
              ))
            ) : (
              <p>暂无赛事事件</p>
            )}
          </div>
        )}
      </dialog>
      {notice && (
        <button className="station-notice" onClick={() => setNotice("")} role="status">
          {notice} ×
        </button>
      )}
    </main>
  );
}
