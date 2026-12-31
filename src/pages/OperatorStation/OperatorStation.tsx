import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  CircuitBoard,
  Clock3,
  Coins,
  Crosshair,
  Download,
  Expand,
  Gauge,
  History,
  Map as MapIcon,
  Megaphone,
  Minimize,
  PanelRightOpen,
  Pause,
  Play,
  Radio,
  ScanLine,
  Settings,
  ShieldCheck,
  Signal,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { RobotId } from "../../state/game/gameState";
import { useGameState } from "../../state/game/useGameState";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import { useClientRuntimeStore } from "../../state/runtime/useClientRuntimeStore";
import {
  DEFAULT_SIMULATOR,
  emptyTelemetry,
  TERMINAL_2027,
  localTrainingConfig,
} from "../../state/live/liveTelemetry";
import {
  DRILLS,
  INITIAL_TRAINING,
  rehearse,
  ROUND_LENGTH,
  TRAINING_CONFIG,
  TRAINING_START,
  trainingFrame,
} from "../../state/live/training";
import { prepareReplay, type Replay } from "../../state/live/recording";
import { numeric, type MapPoint } from "../../state/live/season27Telemetry";
import type { UplinkTopic } from "../../protocol/season27/wire";
import { useLocalVideo } from "../../platform/tauri/video/useLocalVideo";
import { downloadJsonFile, makeExportFilename } from "../../utils/fileTransfer";
import { CommandArea } from "../../components/CommandArea/CommandArea";
import { eventClock, isEditing, matchClock } from "./operatorModel";
import {
  asFrame,
  display,
  pictureOnStage,
  sourceMismatch,
  urgent,
  type Source,
} from "./stationModel";
import { TeamText } from "./Artwork";
import { EventFeed, FocusClock, MatchStrip, Roster } from "./MatchPanels";
import { TacticalMap } from "./TacticalMap";
import { StageNotices, UnitConsole } from "./UnitConsole";
import { Viewport } from "./Viewport";
import { SimulatorCommands } from "./SimulatorSettings";
import { StationSettings, type SettingsPage } from "./StationSettings";
import { Commands } from "./Commands";
import { EventList, MatchInfo, UnitInfo } from "./Details";
import { useDisplay } from "./preferences";
import { usePlayback } from "./usePlayback";
import { ReplayStrip, Timeline } from "./Playback";
import { useByteLayout } from "./ByteSettings";
import { CompareSelector, VideoCompare } from "./MatchVideo";
import { SessionHistoryPanel } from "./SessionHistoryPanel";
import { alignClip } from "./clipAlignment";
import { useMatchVideo, type LocalClip } from "./useMatchVideo";
import {
  calibrationStorageKey,
  loadCalibration,
  type CalibrationSettingsValue,
} from "./calibration";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-700-italic.css";
import "./operatorStation.css";
import "./dialogs.css";
import "./responsive.css";
import { ControlPanel, DriveButtons, InputReadout } from "./ControlPanel";
import { useControl } from "./useControl";
import "./control.css";

type Modal =
  | "control"
  | "history"
  | "settings"
  | "commands"
  | "events"
  | "match"
  | "details"
  | "review"
  | "video"
  | "source";
type View = "video" | "map" | "replay";
const sourceNames = {
  demo: "离线演示",
  camera: "仅图传",
  development: "本地调试",
  locked: "正式连接锁定",
  replay: "遥测复盘",
  live: "已连接",
};
function playAlert(audio: AudioContext) {
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  const now = audio.currentTime;
  osc.type = "sine";
  osc.frequency.value = 930;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.045, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}
export function OperatorStation({ onDeveloper }: { onDeveloper: () => void }) {
  const mode = useClientRuntimeStore((s) => s.runtime.mode);
  const live = useSimulatorStore();
  const { canvas, ...video } = useLocalVideo();
  const matchesSource = live.enabled && live.config.source === video.source;
  const capture = useMatchVideo(
    canvas,
    video,
    matchesSource &&
      live.status === "connected" &&
      live.telemetry.field?.identityMismatch === undefined
      ? live.sessionId
      : undefined
  );
  const [clip, setClip] = useState<LocalClip | null>(null);
  const [showClip, setShowClip] = useState(false);
  const [offset, setOffset] = useState(0);
  const [issue, flagAlignment] = useState<string>();
  const [clipRevision, reviseClip] = useState(0);
  // The two pickers resolve independently. Always pair a newly read file
  // with the latest successful selection, even before React commits it.
  const reviewInputs = useRef<{ run: Replay | null; clip: LocalClip | null }>({
    run: null,
    clip: null,
  });
  const [calibrations, remember] = useState<Record<string, CalibrationSettingsValue>>({});
  const [view, setView] = useState<View>("video");
  const [focus, setFocus] = useState(false);
  const [full, setFull] = useState(false);
  const [selection, select] = useState<{ context: string; id: RobotId } | null>(null);
  const [enemy, setEnemy] = useState<RobotId>();
  const [modal, setModal] = useState<Modal | null>(null);
  const [page, setPage] = useState<SettingsPage>("connection");
  const [command, setCommand] = useState<UplinkTopic>("CommonCommand");
  const commandOrigin = useRef<{ topic: UplinkTopic; link: string | null } | null>(null);
  const [notice, setNotice] = useState("");
  const [session, setSession] = useState({ cycle: 0, changes: INITIAL_TRAINING });
  const [run, setRun] = useState<Replay | null>(null);
  const [flip, setFlip] = useState<{ context: string; value: boolean } | null>(null);
  const [mark, setMark] = useState<{ context: string; point: MapPoint } | null>(null);
  const root = useRef<HTMLElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const reviewing = view === "replay";
  const receivingVideo = video.running || video.busy || video.status !== "idle";
  const source: Source = reviewing
    ? "replay"
    : live.enabled
      ? "live"
      : receivingVideo
        ? "camera"
        : mode === "official_locked"
          ? "locked"
          : mode === "dev_official"
            ? "development"
            : "demo";
  const training = source === "demo";
  const developerGame = useGameState(undefined, source === "development");
  const videoOnly = reviewing && !!clip && !run;
  const play = usePlayback(
    training || reviewing,
    run?.duration ?? clip?.duration ?? ROUND_LENGTH,
    reviewing
  );
  const changes = session.cycle === play.cycle ? session.changes : INITIAL_TRAINING;
  const context = reviewing
    ? "replay-" + (run?.start ?? "default")
    : live.enabled
      ? "session-" + live.sessionId
      : training
        ? "demo-" + play.cycle
        : source;
  const baseConfig = reviewing
    ? (run?.config ?? TRAINING_CONFIG)
    : live.enabled
      ? live.config
      : source === "development"
        ? DEFAULT_SIMULATOR
        : TERMINAL_2027;
  const storedFit = useMemo(() => loadCalibration(baseConfig), [baseConfig]);
  const fitKey = calibrationStorageKey(baseConfig);
  const calibration = calibrations[fitKey] ?? storedFit;
  const selected = selection?.context === context ? selection.id : baseConfig.robot;
  const builtIn = training || (reviewing && !run);
  const config = builtIn ? { ...baseConfig, robot: selected } : baseConfig;
  const [options, setOptions, scope] = useDisplay(
    source === "camera" || source === "locked" || videoOnly ? null : config
  );
  const mirrored = flip?.context === context ? flip.value : config.team === "blue";
  const mapFit = calibration.enabled ? calibration.fit : null;
  // A live session can survive both a new TCP connection and a new round.
  // Bind the committed point and the in-progress cursor to the same field.
  const mapContext =
    source === "live" && live.matchProfile
      ? JSON.stringify([
          context,
          live.connectionId,
          live.telemetry.field?.roundId,
          live.telemetry.field?.identityMismatch,
          live.telemetry.field?.projectionSince,
          live.telemetry.field?.packets.GameStatus?.data.current_stage === 4,
          mapFit?.forward,
        ])
      : context;
  const waypoint = mark?.context === mapContext ? mark.point : null;
  // Reverting a calibration must not resurrect a previously invalidated point.
  if (mark && !waypoint) setMark(null);
  const now = reviewing
    ? (run?.start ?? 0) + play.time
    : training
      ? play.time
      : Math.max(play.now, live.telemetry.game.updatedAt);
  const state = videoOnly
    ? emptyTelemetry(config)
    : reviewing && run
      ? run.frame(play.time)
      : live.enabled
        ? live.telemetry
        : source === "locked" || source === "camera"
          ? emptyTelemetry(config)
          : source === "development"
            ? { game: developerGame, seen: {}, currentRobot: config.robot }
            : trainingFrame(play.time, reviewing ? INITIAL_TRAINING : changes, selected);
  const frame = asFrame(state, config, now, source);
  if (videoOnly) frame.phase = "仅视频";
  if (source === "camera") frame.phase = "遥测未连接";
  const bytes = useByteLayout(frame.config);
  const unit = frame.units.find((x) => x.id === selected) ?? frame.units[0];
  const refMode =
    (live.enabled && live.config.source === "referee") ||
    (receivingVideo && video.source === "referee");
  const matchMode = source === "live" && !!live.matchProfile;
  const controlsReal = live.matchProfile === "Competition";
  // Without a camera picture the battle view shows the map, never a stand-in image.
  const picture = pictureOnStage(video);
  const mismatch = sourceMismatch(frame, video);
  const standby = view === "video" && !picture;
  const readyScreen = view === "video" && unit.id === live.config.robot;
  const identityMismatch = frame.raw.field?.identityMismatch;
  const desk = useControl(
    live.control,
    root,
    video,
    identityMismatch !== undefined
      ? "收到的是 " + identityMismatch + " 号机体的数据，请核对阵营和编号"
      : receivingVideo && !matchesSource
        ? "图传与遥测来源不符，请先断开不匹配的图传"
        : "",
    readyScreen && modal === null && matchMode,
    setNotice
  );
  const prepareDrive = () => {
    setModal(null);
    setView("video");
    setFocus(false);
    select(null);
  };
  const commandAllowed =
    training ||
    source === "development" ||
    (live.enabled &&
      (matchMode || !refMode) &&
      live.status === "connected" &&
      (matchMode || frame.available) &&
      frame.raw.field?.identityMismatch === undefined &&
      !live.busy);
  const alert =
    receivingVideo && live.enabled && !matchesSource ? undefined : urgent(frame, unit, options);
  const latest = frame.events[0];
  const changeUnit = (id: RobotId) => select({ id, context });
  const toggleView = () => {
    setFocus(false);
    setView((v) => (v === "map" ? "video" : "map"));
  };
  const openSettings = (p: SettingsPage = "connection") => {
    setPage(p);
    setModal("settings");
  };
  const commands = (topic: UplinkTopic = "CommonCommand") => {
    if (commandAllowed) {
      setCommand(topic);
      setModal("commands");
    }
  };
  const takeover = (topic?: UplinkTopic) => {
    commandOrigin.current = topic ? { topic, link: live.connectionId } : null;
    setModal("control");
  };
  const details = (id?: RobotId) => {
    setEnemy(id);
    setModal("details");
  };
  const onMark = (p: MapPoint | null) => setMark(p ? { context: mapContext, point: p } : null);
  const resetTraining = (at = TRAINING_START) => {
    reviewInputs.current = { run: null, clip: null };
    setSession({ cycle: 0, changes: INITIAL_TRAINING });
    setClip(null);
    setShowClip(false);
    setMark(null);
    select(null);
    setRun(null);
    setFlip(null);
    play.setTime(at);
    play.setSpeed(1);
    play.setPlaying(true);
  };
  const exitReview = (next: View = "video") => {
    setView(next);
    resetTraining();
  };
  const chooseClip = (item: LocalClip | null, record = reviewInputs.current.run, reset = false) => {
    reviewInputs.current = { run: record, clip: item };
    setClip(item);
    setShowClip(!!item);
    reviseClip((n) => n + 1);
    const next = alignClip(item, record);
    setOffset(next.offset);
    flagAlignment(next.issue);
    play.setPlaying(false);
    if (!record) play.setTime(0);
    else if (reset || (item && !next.issue)) play.setTime(Math.max(0, next.offset));
  };
  const review = (record: Replay | null, paired?: LocalClip) => {
    chooseClip(record ? (paired ?? reviewInputs.current.clip) : null, record, true);
    setView("replay");
    setRun(record);
    setModal(null);
    setMark(null);
    select(null);
    setFlip(null);
    play.setPlaying(false);
    play.setSpeed(1);
    setFocus(false);
  };
  const loadPrevious = (id: number) => {
    if (live.enabled || video.running || video.busy || live.busy) return;
    const record = live.recording(id);
    if (!record) {
      setModal(null);
      setNotice("该会话已移除。");
      return;
    }
    try {
      review(prepareReplay(record, id));
    } catch {
      setModal(null);
      setNotice("历史会话无法解析。");
    }
  };
  const startReview = () => {
    if (matchMode && desk.armed) desk.disarm();
    if (live.enabled || video.running || video.busy || live.busy) {
      setModal("review");
      return;
    }
    const tape = live.recording();
    try {
      review(tape ? prepareReplay(tape, live.sessionId) : null);
    } catch {
      setNotice("记录无法解析，请检查会话文件。");
    }
  };
  const goTo = (next: View) => {
    if (next === view) return;
    if (next === "replay") {
      startReview();
      return;
    }
    if (reviewing) exitReview(next);
    else {
      setView(next);
      setFocus(false);
    }
  };
  // A normal launch never connects. Only the bundled, user-requested local drill can
  // consume this flag once. It always uses loopback and ignores saved team settings.
  const startBundledDrill = useEffectEvent((id: number, competition = false) => {
    const drill = localTrainingConfig(id);
    if (
      !drill ||
      mode !== "mock" ||
      live.enabled ||
      live.busy ||
      receivingVideo ||
      video.source !== "simulator" ||
      reviewing ||
      modal
    )
      return;
    setNotice(
      (competition ? "已启动本机比赛演练 · 仅接收 · " : "已启动本机联调 · 2027 ") +
        (drill.team === "blue" ? "蓝方" : "红方") +
        " " +
        (id % 100) +
        " 号 · 控制页 127.0.0.1:18080"
    );
    void video.start();
    void live.connect(drill, { remember: false, competition });
  });
  useEffect(() => {
    if (!isTauri()) return;
    let current = true;
    const task = setTimeout(() => {
      void invoke<number | { rehearsal: number } | null>("take_local_training_request")
        .then((requested) => {
          if (!current || requested === null) return;
          if (typeof requested === "number") startBundledDrill(requested);
          else startBundledDrill(requested.rehearsal, true);
        })
        .catch(() => {
          /* Unavailable on older shells. Fall back to the normal offline launch. */
        });
    }, 0);
    return () => {
      current = false;
      clearTimeout(task);
    };
  }, []);
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.current?.requestFullscreen();
    } catch {
      setNotice("当前环境未允许全屏，请尝试最大化窗口。");
    }
  };
  const toggleSound = () => {
    const on = !options.sound;
    if (on) {
      try {
        audio.current ??= new AudioContext();
        void audio.current.resume();
        playAlert(audio.current);
      } catch {
        setNotice("此设备无法播放提示音。");
        return;
      }
    }
    setOptions({ ...options, sound: on });
  };
  // Changes in HP, heat and countdown values must not trigger a tone on every packet.
  const alertKey = alert?.text.split(" · ")[0].replace(/\d+/g, "");
  const lastChime = useRef(-Infinity);
  useEffect(() => {
    if (!options.sound || !alertKey || reviewing || performance.now() - lastChime.current < 1600)
      return;
    lastChime.current = performance.now();
    try {
      audio.current ??= new AudioContext();
      if (audio.current.state === "running") playAlert(audio.current);
    } catch {
      /* A muted browser still shows the warning. */
    }
  }, [options.sound, alertKey, reviewing]);
  useEffect(() => {
    if (!options.sound) return;
    const arm = () => {
      try {
        audio.current ??= new AudioContext();
        if (audio.current.state === "suspended") void audio.current.resume();
      } catch {
        /* Visual alarms remain available. */
      }
    };
    window.addEventListener("pointerdown", arm);
    window.addEventListener("keydown", arm);
    return () => {
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("keydown", arm);
    };
  }, [options.sound]);
  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    []
  );
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);
  useLayoutEffect(() => {
    const el = dialog.current;
    if (modal && el && !el.open) el.showModal();
    if (!modal && el?.open) el.close();
  }, [modal]);
  useEffect(() => {
    const handle = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handle);
    return () => document.removeEventListener("fullscreenchange", handle);
  }, []);
  useLayoutEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        modal ||
        document.querySelector(".video-exit[open]") ||
        isEditing(e.target)
      )
        return;
      const k = e.key.toLowerCase();
      if (k === "escape" && focus) {
        setFocus(false);
        return;
      }
      if (k === "f8" && matchMode) {
        if (!desk.armed || !desk.status?.keyboard || desk.driveBlock) takeover();
        else if (!readyScreen) prepareDrive();
        else desk.start();
      } else if (k === "f") void toggleFull();
      else if (k === "e") setModal("events");
      else if (k === "v" && !reviewing) toggleView();
      else if (k === "z" && !reviewing) {
        setView("video");
        setFocus((active) => !active);
      } else if (k === "c" && commandAllowed) commands();
      else if (k === "r" && !reviewing) setOptions((o) => ({ ...o, reticle: !o.reticle }));
      else if (k === " " && reviewing && !(e.target instanceof HTMLButtonElement)) play.toggle();
      else if (k === "," && !reviewing) openSettings();
      else {
        const u = frame.units.find((item) => String(Number(item.number)) === k);
        if (!u) return;
        changeUnit(u.id);
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  const goDeveloper = async () => {
    if (desk.armed) desk.disarm();
    await capture.finish();
    if (!(await video.stop())) return;
    if (document.fullscreenElement)
      try {
        await document.exitFullscreen();
      } catch {
        setNotice("请先退出全屏");
        return;
      }
    if (await live.useDemo()) onDeveloper();
  };
  const titles: Record<Modal, string> = {
    control: "控制接管",
    history: "历史会话",
    settings: "客户端设置",
    events: "赛事事件",
    match: "比赛详情",
    details: "机体详情",
    review: "切换到复盘",
    commands: training ? "本地指令演练" : matchMode ? "比赛指令" : "指令联调",
    source: "数据来源",
    video: "图传状态",
  };
  const sourceLabel = live.enabled
    ? live.status === "connected"
      ? matchMode
        ? (controlsReal ? "实机" : "演练") + (desk.armed ? " · 接管" : " · 仅接收")
        : live.config.source === "referee"
          ? "裁判系统 · 只读"
          : "本机 MQTT"
      : live.status === "connecting"
        ? "连接中"
        : live.reconnectExhausted
          ? "重连已停止"
          : live.retryAttempt
            ? "重连中 · " + live.retryAttempt + "/10"
            : "MQTT 未连接"
    : sourceNames[source];
  const linkWarning =
    live.enabled && live.status === "connected"
      ? frame.raw.field?.identityMismatch !== undefined
        ? "机体身份不匹配，已暂停显示遥测"
        : frame.stale
          ? "遥测已过期，请检查发送端"
          : frame.raw.field?.radarUnsupported
            ? "雷达排列不符，已暂停雷达投点"
            : live.error
      : "";
  const timeline = reviewing ? (run?.start ?? 0) : training ? 0 : undefined;
  const tick = latest ? eventClock(latest.timestamp, timeline) : "";
  const exportRun = () => {
    const tape = live.recording();
    if (tape) downloadJsonFile(makeExportFilename("rmuc-telemetry"), tape);
  };
  const pilot = matchMode && <InputReadout desk={desk} />;
  const driveReady = desk.armed && !desk.driveBlock && readyScreen;
  const focusDrive = matchMode && desk.lock === "off" && (
    <button className="focus-drive" onClick={() => (driveReady ? desk.start() : takeover())}>
      <ShieldCheck />
      {driveReady ? "启动键鼠 · F8" : "控制接管"}
    </button>
  );
  const hasTape = live.hasRecording();
  const onSwitchMap = () => {
    setModal(null);
    setView("map");
    setFocus(false);
  };
  return (
    <main
      ref={root}
      className={
        "operator-station layout-" +
        (standby ? "standby" : view) +
        (view === "map" && !picture ? " no-picture" : "") +
        (focus ? " focus-mode" : "")
      }
      data-side={frame.config.team}
      data-source={source}
      data-competition={matchMode ? (controlsReal ? "real" : "local") : undefined}
      data-driving={desk.driving || undefined}
      tabIndex={-1}
    >
      <header className="station-topbar">
        <div className="station-brand" aria-label={"RMUC " + (frame.modern ? 2027 : 2026)}>
          <svg className="brand-symbol" viewBox="0 0 51 36" fill="currentColor" aria-hidden="true">
            <path d="M0 32 13 4h24l-3.4 7.3h-15L9 32zm12.5 0 8.3-17.6h12l5-10.4H49L39 24h-6l7 8H27l-6-8-3.6 8z" />
          </svg>
          <strong>RMUC</strong>
          <em>{frame.modern ? "2027" : "2026"}</em>
        </div>
        <nav className="view-switch" aria-label="主视图">
          {(
            [
              ["video", "作战视图", ScanLine],
              ["map", "战术地图", MapIcon],
              ["replay", "赛事复盘", History],
            ] as const
          ).map(([key, label, Icon]) => (
            <button key={key} aria-pressed={view === key} onClick={() => goTo(key)}>
              <Icon />
              {label}
            </button>
          ))}
        </nav>
        <div className="station-actions">
          <button
            className={
              "source-badge" +
              (live.enabled && (live.status !== "connected" || linkWarning) ? " bad" : "")
            }
            onClick={() => (reviewing ? exitReview() : setModal("source"))}
            title={reviewing ? "退出复盘" : linkWarning || "选择数据来源"}
          >
            {linkWarning ? <AlertTriangle aria-label="链路告警" /> : <i />}
            {reviewing ? "退出复盘" : sourceLabel}
            {reviewing ? <X /> : <ChevronDown />}
          </button>
          {training && !reviewing && (
            <button
              className="icon-btn"
              title={play.playing ? "暂停演示" : "继续演示"}
              aria-label={play.playing ? "暂停演示" : "继续演示"}
              onClick={play.toggle}
            >
              {play.playing ? <Pause /> : <Play />}
            </button>
          )}
          <span className="divider" />
          <button
            className="icon-btn sound-btn"
            title={options.sound ? "关闭告警提示音" : "开启告警提示音"}
            aria-label={options.sound ? "关闭告警提示音" : "开启告警提示音"}
            onClick={toggleSound}
          >
            {options.sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            className="icon-btn"
            title={full ? "退出全屏 (F)" : "全屏 (F)"}
            aria-label={full ? "退出全屏" : "全屏"}
            onClick={() => void toggleFull()}
          >
            {full ? <Minimize /> : <Expand />}
          </button>
          {!reviewing && (
            <button
              className="icon-btn"
              aria-label="设置"
              title="设置 (,)"
              onClick={() => openSettings()}
            >
              <Settings />
            </button>
          )}
        </div>
      </header>
      <MatchStrip frame={frame} reviewing={reviewing} onClick={() => setModal("match")} />
      <div className="station-workspace">
        {focus && source !== "camera" && <FocusClock frame={frame} />}
        {!reviewing && (
          <Viewport
            pilot={pilot}
            focusDrive={focusDrive}
            canvas={canvas}
            byteLayout={bytes.layout}
            frame={frame}
            video={video}
            unit={unit}
            picture={picture}
            mismatch={mismatch}
            small={view === "map"}
            focus={focus}
            options={options}
            setOptions={setOptions}
            onFocus={() => setFocus(!focus)}
            onView={toggleView}
            onDetails={() => details()}
            onSettings={() => openSettings("video")}
            onReticle={() => openSettings("hud")}
          />
        )}
        {reviewing && clip && showClip ? (
          <VideoCompare
            key={clipRevision}
            clip={clip}
            control={play}
            telemetry={!!run}
            issue={issue}
            total={run?.duration ?? clip.duration}
            offset={offset}
            setOffset={(ms) => {
              flagAlignment(undefined);
              setOffset(ms);
            }}
            toMap={() => setShowClip(false)}
          />
        ) : (
          <TacticalMap
            key={mapContext}
            frame={frame}
            calibration={mapFit}
            selected={unit.id}
            onSelect={changeUnit}
            expanded={view !== "video" || standby}
            full={view !== "video"}
            notice={
              view !== "replay" &&
              !(view === "video" && picture) && (
                <StageNotices frame={frame} unit={unit} options={options} mismatch={mismatch} />
              )
            }
            toggle={() => (reviewing ? exitReview() : toggleView())}
            mirrored={mirrored}
            onMirror={() => setFlip({ context, value: !mirrored })}
            waypoint={waypoint}
            onMark={onMark}
            onCommand={commandAllowed ? () => commands("MapClickCmd") : undefined}
            showOpponents={options.opponents}
            setShowOpponents={(value) => setOptions({ ...options, opponents: value })}
          />
        )}
        {standby && source !== "camera" && (
          <UnitConsole
            frame={frame}
            unit={unit}
            options={options}
            mismatch={mismatch}
            pilot={pilot}
            focusDrive={focusDrive}
            focus={focus}
            onFocus={() => setFocus(!focus)}
            onDetails={() => details()}
          />
        )}
        {reviewing && (
          <Timeline
            run={run}
            control={play}
            videoOnly={videoOnly}
            onReview={review}
            canLoad={hasTape}
            showHistory={live.pastSessions.length ? () => setModal("history") : undefined}
            loadLatest={startReview}
          >
            <CompareSelector
              sessionId={run?.sessionId ?? live.sessionId}
              recent={capture.clip}
              clip={clip}
              onSelect={chooseClip}
              show={showClip}
              onShow={setShowClip}
            />
          </Timeline>
        )}
        <Roster
          limits={options}
          review={reviewing && !videoOnly ? { run, control: play } : undefined}
          key={"roster-" + context}
          frame={frame}
          unit={unit}
          onSelect={changeUnit}
          onDetails={details}
        />
        {!reviewing && !picture && <EventFeed events={frame.events} origin={timeline} />}
      </div>
      {reviewing ? (
        <ReplayStrip
          control={play}
          run={run}
          videoDuration={videoOnly ? clip?.duration : undefined}
          onExit={() => exitReview()}
        />
      ) : (
        <div className="operator-deck">
          <button
            className={"event-preview " + (latest?.level ?? "")}
            onClick={() => setModal("events")}
            aria-label="赛事事件"
          >
            <span className="ticker-symbol">
              {latest?.level === "critical" ? <AlertTriangle /> : <Megaphone />}
            </span>
            <span className="event-name">赛事事件</span>
            <span className="divider" />
            <time>{tick}</time>
            <span className="event-text">
              <TeamText
                text={latest?.text ?? (frame.available ? "暂无赛事事件" : "等待遥测接入")}
              />
            </span>
            <ChevronRight />
          </button>
          <button
            className="resources"
            onClick={() => setModal("match")}
            aria-label="资源与场地机制"
          >
            <span title="队伍经济">
              <Coins />
              <small>金币</small>
              <b>{display(frame.economy)}</b>
            </span>
            {frame.modern && (
              <>
                <span title="己方科技等级">
                  <CircuitBoard />
                  <small>科技</small>
                  <b>Lv.{display(frame.tech)}</b>
                </span>
                <span className="rune-state" title="能量机关">
                  <Zap />
                  <small>能量机关</small>
                  <b>
                    {["—", "未激活", "激活中", "已激活"][numeric(frame.rune, "rune_status") ?? 0] ??
                      "—"}
                  </b>
                </span>
              </>
            )}
          </button>
          {matchMode && (
            <DriveButtons
              desk={desk}
              onOpen={() => takeover()}
              onPrepare={prepareDrive}
              eligible={readyScreen}
            />
          )}
          <button
            className="command-trigger"
            hidden={matchMode && desk.driving}
            disabled={source !== "camera" && !commandAllowed}
            onClick={() => (source === "camera" ? openSettings() : commands())}
          >
            {source === "camera" ? (
              <>
                <Radio />
                连接遥测
              </>
            ) : (
              <>
                {refMode && !matchMode ? <ShieldCheck /> : <PanelRightOpen />}
                {matchMode
                  ? "比赛指令"
                  : refMode
                    ? "裁判只读"
                    : live.enabled
                      ? "指令联调"
                      : "指令面板"}
                {(matchMode || !refMode) && <kbd>C</kbd>}
              </>
            )}
          </button>
        </div>
      )}
      <footer className="station-footer">
        <div>
          <button
            onClick={() => (reviewing ? setModal("events") : openSettings("diagnostics"))}
            className={linkWarning ? "link-warning" : undefined}
            title={linkWarning || undefined}
          >
            {linkWarning ? <AlertTriangle /> : <Activity />}
            {reviewing
              ? "复盘模式"
              : live.enabled
                ? live.received +
                  " 包 · 异常 " +
                  live.malformed +
                  (live.dropped ? " · 丢弃 " + live.dropped : "")
                : training
                  ? "演示数据"
                  : sourceLabel}
          </button>
          <span className="divider" />
          {!reviewing && (
            <button onClick={() => openSettings("video")}>
              <Signal />
              {video.status === "playing"
                ? video.stats.width + " × " + video.stats.height + " · " + video.stats.fps + " FPS"
                : video.status === "idle"
                  ? "图传未连接"
                  : video.status === "stalled"
                    ? "图传中断"
                    : video.status === "error"
                      ? "图传异常"
                      : "等待图传"}
            </button>
          )}
          {!reviewing && capture.recording && (
            <button className="record-live" onClick={() => void capture.finish()}>
              ● REC {matchClock(capture.elapsed / 1000)} · 停止
            </button>
          )}
          {reviewing && <span>{clip ? "本地视频" : "遥测"}回放 · 不发送指令</span>}
        </div>
        <div className="footer-shortcuts">
          {matchMode && (
            <button className="panic-button" onClick={desk.disarm} title="解除全部接管">
              <kbd>F10</kbd>解除接管
            </button>
          )}
          {!reviewing && !matchMode && (
            <>
              <button onClick={toggleView}>
                <kbd>V</kbd>切换视图
              </button>
              <button
                onClick={() => {
                  setView("video");
                  setFocus(true);
                }}
              >
                <kbd>Z</kbd>专注模式
              </button>
              {view === "video" && picture && (
                <button onClick={() => setOptions((o) => ({ ...o, reticle: !o.reticle }))}>
                  <kbd>R</kbd>切换准星
                </button>
              )}
            </>
          )}
          {!desk.driving && (
            <button onClick={() => setModal("events")}>
              <kbd>E</kbd>事件记录
            </button>
          )}
        </div>
      </footer>
      <dialog
        ref={dialog}
        className={"station-dialog " + (modal ?? "closed")}
        aria-label={modal ? titles[modal] : "操作面板"}
        onCancel={(e) => {
          e.preventDefault();
          setModal(null);
        }}
        onClose={(e) => {
          if (!e.currentTarget.open) setModal(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            const b = e.currentTarget.getBoundingClientRect();
            if (
              e.clientX < b.left ||
              e.clientX > b.right ||
              e.clientY < b.top ||
              e.clientY > b.bottom
            )
              setModal(null);
          }
        }}
      >
        <header>
          <h2>{modal && titles[modal]}</h2>
          <button className="icon-btn" aria-label="关闭面板" onClick={() => setModal(null)}>
            <X />
          </button>
        </header>
        {modal === "control" && matchMode && (
          <ControlPanel
            key={live.connectionId}
            desk={desk}
            real={controlsReal}
            config={live.config}
            onReady={(keyboard) => {
              const origin = commandOrigin.current;
              commandOrigin.current = null;
              // Restore only the tab. Old inputs and any prior approval must
              // never survive the authorization boundary.
              if (
                !keyboard &&
                commandAllowed &&
                origin &&
                origin.link === live.connectionId &&
                origin.topic !== "KeyboardMouseControl"
              )
                commands(origin.topic);
              else prepareDrive();
            }}
            onVideo={() => openSettings("video")}
          />
        )}
        {modal === "settings" && (
          <StationSettings
            initial={page}
            scope={scope}
            canvas={canvas}
            frame={frame}
            bytes={bytes}
            capture={capture}
            calibration={calibration}
            onCalibration={(value) => remember((prev) => ({ ...prev, [fitKey]: value }))}
            video={video}
            options={options}
            setOptions={setOptions}
            onDeveloper={goDeveloper}
            onControl={matchMode ? () => takeover() : undefined}
          />
        )}
        {modal === "history" && (
          <SessionHistoryPanel
            onLoad={
              live.enabled || video.running || video.busy || live.busy ? undefined : loadPrevious
            }
          />
        )}
        {modal === "events" && <EventList events={frame.events} origin={timeline} />}
        {modal === "match" && <MatchInfo frame={frame} />}
        {modal === "details" && (
          <UnitInfo
            frame={frame}
            unit={frame.units.find((u) => u.id === enemy) ?? unit}
            enemy={!!enemy}
          />
        )}
        {modal === "commands" &&
          (frame.modern ? (
            <Commands
              competition={
                matchMode
                  ? {
                      real: controlsReal,
                      armed: desk.armed && !desk.conflict,
                      reason: desk.block || desk.status?.reason || "请先接管",
                      epoch: String(desk.status?.epoch ?? 0),
                      stage: desk.status?.stage ?? null,
                      dartSwitch: !!desk.status?.dartSwitch,
                      dartPending: desk.status?.dartPending,
                      dartOpenBlock: desk.status?.dartOpenBlock,
                      mapCooldownMs: desk.status?.mapCooldownMs,
                      onDrive: prepareDrive,
                      onControl: takeover,
                    }
                  : undefined
              }
              key={context + "-" + live.connectionId}
              drill={training ? { changes, paused: !play.playing, toggle: play.toggle } : undefined}
              calibrated={calibration.enabled && !!calibration.fit}
              frame={frame}
              unit={unit}
              waypoint={waypoint}
              initial={command}
              onMap={onSwitchMap}
              onTraining={async (topic, d) => {
                setSession({
                  cycle: play.cycle,
                  changes: rehearse(changes, topic, d, play.time, unit.id),
                });
              }}
            />
          ) : (
            <div className="detail-body">
              {live.enabled ? (
                <SimulatorCommands key={live.connectionId} />
              ) : (
                <CommandArea operator robotId={unit.id} />
              )}
            </div>
          ))}
        {modal === "review" && (
          <div className="detail-body">
            <p>
              复盘会断开当前 MQTT 与图传。最近 10
              分钟的有效遥测保留在本机内存中，可先导出。复盘期间不会发送任何指令。
            </p>
            <div className="inline-actions">
              {hasTape && (
                <button className="small-button" onClick={exportRun}>
                  <Download />
                  导出遥测
                </button>
              )}
              <button
                className="primary-action"
                disabled={video.busy || live.busy}
                onClick={async () => {
                  await capture.finish();
                  if (!(await video.stop())) return;
                  if (!(await live.useDemo())) return;
                  const tape = live.recording();
                  try {
                    review(tape ? prepareReplay(tape, live.sessionId) : null);
                  } catch {
                    setModal(null);
                    setNotice("本次会话没有可复盘的有效记录。");
                  }
                }}
              >
                断开并进入复盘
              </button>
            </div>
          </div>
        )}
        {modal === "source" && (
          <div className="source-options detail-body">
            {linkWarning && (
              <button className="link-warning" onClick={() => openSettings("diagnostics")}>
                <AlertTriangle />
                <span>
                  <b>查看链路告警</b>
                  <small>{linkWarning}</small>
                </span>
                <ChevronRight />
              </button>
            )}
            <button
              aria-pressed={training}
              disabled={live.busy || video.busy || mode !== "mock"}
              onClick={async () => {
                await capture.finish();
                if (!(await video.stop()) || !(await live.useDemo())) return;
                video.setSource("simulator");
                resetTraining();
                setModal(null);
              }}
            >
              <Gauge />
              <span>
                <b>离线演示</b>
                <small>内置七分钟赛程，重新开始演练</small>
              </span>
              <ChevronRight />
            </button>
            <button onClick={() => openSettings()}>
              <Radio />
              <span>
                <b>连接遥测</b>
                <small>
                  {isTauri()
                    ? "本机联调、比赛演练、裁判只读或实机控制"
                    : "桌面版支持 MQTT 与 Protobuf"}
                </small>
              </span>
              <ChevronRight />
            </button>
            <button onClick={() => openSettings("video")}>
              <Crosshair />
              <span>
                <b>连接图传</b>
                <small>UDP 3334 · HEVC</small>
              </span>
              <ChevronRight />
            </button>
            {training && (
              <button
                onClick={() => {
                  play.toggle();
                  setModal(null);
                }}
              >
                <Pause />
                <span>
                  <b>{play.playing ? "暂停场景" : "继续场景"}</b>
                  <small>冻结或恢复演练时钟和机体数据</small>
                </span>
                <ChevronRight />
              </button>
            )}
            {training && !video.running && (
              <div className="drill-scenarios">
                {DRILLS.map((drill) => (
                  <button
                    key={drill.at}
                    onClick={() => {
                      resetTraining(drill.at);
                      setModal(null);
                    }}
                  >
                    <span>
                      <b>{drill.name}</b>
                      <small>{drill.description}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
            {live.pastSessions.length > 0 && (
              <button onClick={() => setModal("history")}>
                <History />
                <span>
                  <b>历史会话</b>
                  <small>{live.pastSessions.length} 段遥测 · 退出前请导出</small>
                </span>
                <ChevronRight />
              </button>
            )}
            {hasTape && (
              <button onClick={exportRun}>
                <Download />
                <span>
                  <b>导出遥测记录</b>
                  <small>最近一次连接，最多 10 分钟</small>
                </span>
                <ChevronRight />
              </button>
            )}
          </div>
        )}
      </dialog>
      {notice && (
        <button className="station-notice" role="status" onClick={() => setNotice("")}>
          <Clock3 />
          {notice}
          <X />
        </button>
      )}
    </main>
  );
}
