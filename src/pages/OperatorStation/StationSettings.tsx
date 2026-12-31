import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Binary,
  Cable,
  MapPinned,
  Crosshair,
  Download,
  MonitorCog,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Video,
} from "lucide-react";
import { isTauri } from "@tauri-apps/api/core";
import { useVideoMetrics } from "../../platform/tauri/video/useVideoMetrics";
import { downloadJsonFile, makeExportFilename } from "../../utils/fileTransfer";
import { DEFAULT_HEVC_CODEC } from "../../platform/tauri/video/hevcDecoder";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import { SEASON_BASELINE, BASELINE_2027 } from "../../protocol/official/seasonBaseline";
import { TopicDiagnostics } from "./TopicDiagnostics";
import { SimulatorSettings } from "./SimulatorSettings";
import type { DisplayOptions, DisplayScope } from "./preferences";
import { HudSettings } from "./HudSettings";
import { ByteSettings, type useByteLayout } from "./ByteSettings";
import { CaptureControlsPanel } from "./MatchVideo";
import type { CaptureControls } from "./useMatchVideo";
import { PreflightPanel, type PreflightResult } from "./PreflightPanel";
import { CalibrationSettings } from "./CalibrationSettings";
import type { CalibrationSettingsValue } from "./calibration";
import type { StationFrame, VideoController } from "./stationModel";

export type SettingsPage =
  "connection" | "video" | "hud" | "diagnostics" | "tools" | "calibration" | "bytes";
const tabs = [
  ["connection", "数据连接", Cable],
  ["video", "视频图传", Video],
  ["hud", "画面与准星", Crosshair],
  ["calibration", "地图标定", MapPinned],
  ["bytes", "自定义数据", Binary],
  ["diagnostics", "链路诊断", Activity],
  ["tools", "工作台", MonitorCog],
] as const;
function VideoSettings({
  video,
  metrics,
  capture,
}: {
  video: VideoController;
  metrics: Record<string, number>;
  capture: CaptureControls;
}) {
  const { running, busy, status, stats, codec, source } = video;
  const ms = (n: number | null) => (n === null ? "—" : n.toFixed(1) + " ms");
  const referee = source === "referee";
  return (
    <section aria-label="图传设置">
      <div className="section-head">
        <h3>视频图传</h3>
        <span className={"mini-flag" + (status === "playing" ? " good" : "")}>
          {
            {
              playing: "正在接收",
              waiting: "等待关键帧",
              idle: "未启动",
              stalled: "视频中断",
              starting: "正在启动",
              error: "连接失败",
            }[status]
          }
        </span>
      </div>
      <div className="settings-grid">
        <label>
          图传来源
          <select
            aria-label="图传来源（与数据连接分开选择）"
            disabled={running || busy}
            value={source}
            onChange={(e) => video.setSource(e.target.value as "simulator" | "referee")}
          >
            <option value="simulator">本机模拟器</option>
            <option value="referee">裁判系统</option>
          </select>
        </label>
        <label>
          HEVC codec
          <input
            aria-label="HEVC codec"
            value={codec}
            spellCheck={false}
            onChange={(e) => video.setCodec(e.target.value)}
            disabled={running || busy}
          />
        </label>
      </div>
      <div className="connection-hint">
        <Video />
        <div>
          <b>UDP {referee ? "192.168.12.2" : "127.0.0.1"}:3334 / HEVC</b>
          <p>
            {referee
              ? "先启动本机图传监听，再连接 MQTT，避免错过解码参数集。请确认官方选手端显示正常。"
              : "连接后双击便携包 training 目录的 video.cmd，或在项目目录执行以下命令。"}
          </p>
          {!referee && <code>node simulator/video-sender.mjs --loops 100</code>}
        </div>
      </div>
      <div className="inline-actions">
        {running ? (
          <>
            <button
              className="primary-action"
              disabled={busy}
              onClick={async () => {
                await capture.finish();
                await video.restart();
              }}
            >
              <RefreshCw />
              重新接收
            </button>
            <button
              className="small-button"
              disabled={busy}
              onClick={async () => {
                await capture.finish();
                await video.stop();
              }}
            >
              <Square />
              断开图传
            </button>
          </>
        ) : (
          <button
            className="primary-action"
            disabled={!isTauri() || busy || !codec.trim()}
            onClick={() => void video.start()}
          >
            <Play />
            {referee ? "连接裁判图传" : "连接本地图传"}
          </button>
        )}
        <button
          className="text-action"
          disabled={running || busy}
          onClick={() => video.setCodec(DEFAULT_HEVC_CODEC)}
        >
          <RotateCcw />
          恢复编码配置
        </button>
      </div>
      <CaptureControlsPanel capture={capture} ready={status === "playing"} />
      {video.error && <p role="alert">{video.error}</p>}
      {!isTauri() && <p>此环境仅可预览。接收图传需使用桌面版。</p>}
      <div className="data-grid">
        {[
          ["视频尺寸", stats.width ? stats.width + " × " + stats.height : "—"],
          ["绘制帧率", stats.fps + " FPS"],
          ["距上帧", stats.frameAgeMs === null ? "—" : stats.frameAgeMs + " ms"],
          ["解码帧", stats.decoded],
          ["解码丢弃", stats.dropped],
          ["解码队列", stats.decodeQueueSize],
          ["收到分片", metrics.packets_received ?? "—"],
          ["重组完成", metrics.frames_completed ?? "—"],
          ["过期帧", metrics.frames_expired ?? "—"],
          ["迟到分片", metrics.packets_dropped_late ?? "—"],
          ["参数集", stats.parametersReady ? "已收到" : "未收到"],
          ["解码恢复", stats.recoveries],
          ["后端排队", ms(stats.backendFrameAgeMs)],
          ["重组到前端", ms(stats.bridgeFrameAgeMs)],
          ["重组到绘制", ms(stats.drawFrameAgeMs)],
          ["平均绘制耗时¹", ms(stats.meanDrawFrameAgeMs)],
          [
            "P95 耗时¹",
            stats.p95DrawFrameAgeMs === 1000 ? "≥ 1000 ms" : ms(stats.p95DrawFrameAgeMs),
          ],
          [
            "P99 耗时¹",
            stats.p99DrawFrameAgeMs === 1000 ? "≥ 1000 ms" : ms(stats.p99DrawFrameAgeMs),
          ],
          ["最大绘制耗时¹", stats.decoded ? ms(stats.maxDrawFrameAgeMs) : "—"],
          ["超两帧周期¹", stats.slowFrames],
          ["绘制间隔 > 50 ms", stats.drawGaps],
          ["最长绘制间隔", ms(stats.longestDrawGapMs)],
          ["后端积压丢帧", metrics.frames_dropped_backpressure ?? "—"],
          ["后端超时丢帧", metrics.frames_dropped_stale ?? "—"],
          ["后端队列峰值", metrics.frame_queue_peak ?? "—"],
          ["后端待取帧", metrics.frame_queue_depth ?? "—"],
          ["队列峰值", stats.decodeQueuePeak],
          ["待输出帧", stats.pendingOutputCount],
          ["最早待输出帧", ms(stats.oldestPendingAgeMs)],
          ["队列等待次数", stats.backpressureWaits],
          ["最长队列等待", ms(stats.maxBackpressureWaitMs)],
          ["重置时未输出", stats.discardedInFlight],
        ].map(([name, v]) => (
          <div key={name}>
            <span>{name}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <p className="video-latency-note">
        ¹ 从本机重组完成至画布绘制的时间，不含相机、编码、无线传输与显示器延迟。 P95 和 P99
        为本次已绘制帧的第 95 和第 99 百分位，按 0.1 ms 向上取整。 两帧周期按 60 FPS 计算，约 33.3
        ms。绘制间隔由相邻两次绘制完成时间计算，包含断流。
        {stats.recoveryReason && "最近一次恢复 · " + stats.recoveryReason}
      </p>
    </section>
  );
}
export function StationSettings({
  initial,
  video,
  canvas,
  scope,
  options,
  setOptions,
  onDeveloper,
  onControl,
  frame,
  capture,
  bytes,
  calibration,
  onCalibration,
}: {
  scope: DisplayScope;
  canvas: React.RefObject<HTMLCanvasElement | null>;
  bytes: ReturnType<typeof useByteLayout>;
  frame: StationFrame;
  capture: CaptureControls;
  calibration: CalibrationSettingsValue;
  onCalibration: (v: CalibrationSettingsValue) => void;
  initial: SettingsPage;
  video: VideoController;
  options: DisplayOptions;
  setOptions: (next: DisplayOptions) => void;
  onDeveloper: () => Promise<void>;
  onControl?: () => void;
}) {
  const [tab, setTab] = useState(initial);
  const [preflight, setPreflight] = useState<PreflightResult>();
  const receiver = useVideoMetrics(video);
  const { metrics: current, metricsError: problem } = receiver;
  const live = useSimulatorStore();
  const report = () => {
    const at = Date.now();
    const topics = live.config.season === 2027 ? live.topicSummary(at) : [];
    downloadJsonFile(makeExportFilename("rmuc-diagnostics"), {
      at: new Date(at).toISOString(),
      preflight,
      control: live.control?.read().status
        ? ((s) => ({
            real: s.real,
            robot: s.robot,
            armed: s.armed,
            driving: s.driving,
            stage: s.stage,
            frames: s.frames,
            inputAcked: s.inputAcked,
            pendingInputs: s.pendingInputs,
            hz: s.hz,
            longestGapMs: s.longestGapMs,
            commands: s.commands,
            acknowledged: s.acknowledged,
            unconfirmed: s.unconfirmed,
            release: s.release,
            reason: s.reason,
            subscriptions: s.subscriptions,
          }))(live.control.read().status!)
        : undefined,
      source: live.enabled
        ? live.matchProfile === "Competition"
          ? "referee-control"
          : live.matchProfile === "Rehearsal"
            ? "localhost-rehearsal"
            : live.config.source === "referee"
              ? "referee-readonly"
              : "localhost-simulator"
        : "offline",
      baseline: live.config.season === 2027 ? BASELINE_2027 : SEASON_BASELINE,
      config: live.config,
      status: live.status,
      received: live.received,
      malformed: live.malformed,
      lastMalformed: live.lastMalformed
        ? {
            topic: live.lastMalformed.topic,
            at: live.lastMalformed.at,
            bytes: live.lastMalformed.bytes,
          }
        : undefined,
      reconnects: live.reconnects,
      retryAttempt: live.retryAttempt,
      reconnectExhausted: live.reconnectExhausted,
      dropped: live.dropped,
      calibration: {
        enabled: calibration.enabled,
        points: calibration.controls.length,
        rms: calibration.fit?.rms,
        validationRms: calibration.fit?.validationRms,
        maxError: calibration.fit?.maxError,
        units: "map-percent",
      },
      lastPacketAt: topics.length
        ? Math.max(...topics.map((t) => t.at ?? 0)) || null
        : live.received
          ? live.telemetry.game.updatedAt
          : null,
      frequencyWindowSeconds: 5,
      error: live.error,
      commands: live.commands,
      topics,
      video: {
        source: video.source,
        codec: video.codec,
        status: video.status,
        stats: video.stats,
        ...receiver,
        error: video.error,
      },
    });
  };
  return (
    <div className="settings-layout">
      <nav className="drawer-nav" aria-label="设置分类">
        {tabs.map(([id, name, Icon]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            <Icon />
            {name}
          </button>
        ))}
      </nav>
      <div className="drawer-body" hidden={tab !== "connection"}>
        <SimulatorSettings onExport={report} onControl={onControl} />
      </div>
      {tab !== "connection" && (
        <div className="drawer-body" key={tab}>
          {tab === "video" && <VideoSettings video={video} metrics={current} capture={capture} />}
          {tab === "video" && problem && <p role="alert">{problem}</p>}
          {tab === "bytes" &&
            (frame.modern ? (
              <ByteSettings
                key={[frame.config.season, frame.config.team, frame.config.robot].join("/")}
                frame={frame}
                layout={bytes.layout}
                onChange={bytes.update}
                error={bytes.error}
              />
            ) : (
              <p>队伍自定义数据适用于 2027 通信协议。</p>
            ))}
          {tab === "calibration" && (
            <CalibrationSettings
              config={frame.config}
              value={calibration}
              onChange={onCalibration}
            />
          )}
          {tab === "hud" && (
            <HudSettings
              options={options}
              setOptions={setOptions}
              video={video}
              frame={frame}
              scope={scope}
              canvas={canvas}
            />
          )}
          {tab === "diagnostics" && (
            <section>
              <div className="section-head">
                <h3>链路诊断</h3>
                <button className="text-action" onClick={report}>
                  <Download />
                  导出诊断
                </button>
              </div>
              <div className="data-grid">
                {[
                  ["接收消息", live.received],
                  ["异常消息", live.malformed],
                  ["丢弃消息", live.dropped],
                  ["重连次数", live.reconnects],
                  ["图传帧率", video.stats.fps + " FPS"],
                  ["过期帧", current.frames_expired ?? "—"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </div>
                ))}
              </div>
              {live.error && <p role="alert">{live.error}</p>}
              {live.lastMalformed && (
                <details className="settings-fold">
                  <summary>
                    最近解码异常 · {live.lastMalformed.topic} · {live.lastMalformed.bytes} B
                  </summary>
                  <p>
                    {new Date(live.lastMalformed.at).toLocaleTimeString("zh-CN", { hour12: false })}{" "}
                    · {live.lastMalformed.message}
                  </p>
                </details>
              )}
              {problem && <p role="alert">{problem}</p>}
              <PreflightPanel video={video} result={preflight} setResult={setPreflight} />
              {live.telemetry.field?.radarUnsupported && (
                <p role="alert">
                  雷达载荷与当前 {live.config.radarSlots ?? 8}{" "}
                  组排列不符，已保留原始数据并停止投点。请检查数据连接中的地图范围与坐标。
                </p>
              )}
              {live.config.season === 2027 && live.enabled ? (
                <TopicDiagnostics key={live.sessionId} />
              ) : (
                <p>连接 2027 数据源后可展开查看各主题的最后一包。导出诊断不包含消息正文。</p>
              )}
            </section>
          )}
          {tab === "tools" && (
            <section>
              <h3>开发工作台</h3>
              <p>保留 2026 协议诊断、布局编辑和验证工具。进入时将断开当前 MQTT 与图传会话。</p>
              {capture.recording && <p>进入工作台时将停止录像，录像仍保留在本机内存。</p>}
              <button
                className="small-button"
                disabled={video.busy || live.busy}
                onClick={() => void onDeveloper()}
                aria-label="进入工作台 ↗"
              >
                进入工作台
                <ArrowUpRight />
              </button>
              <h4>操作快捷键</h4>
              <div className="shortcut-list">
                {[
                  ["V", "切换作战视图与地图"],
                  ["F", "切换全屏"],
                  ["Z", "专注视图"],
                  ["C", "打开指令面板"],
                  ["F8", "授权后，在作战视图启动键鼠"],
                  ["F10", "撤销全部接管"],
                  ["R", "切换准星"],
                  ["E", "查看事件"],
                  ["1/3/4/7", "切换观察机体"],
                  ["Esc", "停止键鼠、关闭面板或退出专注"],
                ].map(([k, msg]) => (
                  <div key={k}>
                    <kbd>{k}</kbd>
                    {msg}
                  </div>
                ))}
              </div>
              <h4>RMUC 2027 自定义终端</h4>
              <p>
                依据 2027 比赛规则 V1.1.0 与通信协议 V1.0.0，兼容 2026 通信协议
                V2.0.0。官方设备尚待实测。2027 地图按规则图 4-4、4-5 绘制，机体图为通用示意。
              </p>
              <p>
                战术视角与联调工作流参考复旦大学星云 EGA 的 RM26_Client 及 Dreamer
                DataServer。旧版图标许可见项目素材目录。
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
