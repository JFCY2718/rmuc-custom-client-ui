import type { PlayControl } from "./usePlayback";
import type { LocalClip } from "./useMatchVideo";
import { useEffect, useRef, useState } from "react";
import { FileInput, History, Pause, Play, RotateCcw, SkipBack, SkipForward, X } from "lucide-react";
import { readTextFile } from "../../utils/fileTransfer";
import { MAX_RECORDING_SIZE, prepareReplay, type Replay } from "../../state/live/recording";
import { EventList } from "./Details";
import { matchClock } from "./operatorModel";
import { TRAINING_EVENTS, ROUND_LENGTH } from "../../state/live/training";
export function ReplayStrip({
  control,
  run,
  onExit,
  videoDuration,
}: {
  control: PlayControl;
  run: Replay | null;
  onExit: () => void;
  videoDuration?: number;
}) {
  const total = run?.duration ?? videoDuration ?? ROUND_LENGTH;
  const events = run?.events ?? (videoDuration ? [] : TRAINING_EVENTS);
  const position = control.time;
  return (
    <section className="replay-strip" aria-label="复盘控制">
      <button
        className="icon-btn"
        aria-label="后退 5 秒"
        onClick={() => control.seek(position - 5000)}
      >
        <SkipBack />
      </button>
      <button
        className="play-btn"
        onClick={control.toggle}
        aria-label={control.playing ? "暂停复盘" : "继续复盘"}
      >
        {control.playing ? <Pause /> : position >= total ? <RotateCcw /> : <Play />}
      </button>
      <button
        className="icon-btn"
        aria-label="前进 5 秒"
        onClick={() => control.seek(position + 5000)}
      >
        <SkipForward />
      </button>
      <b>{matchClock(position / 1000)}</b>
      <div className="time-slider">
        <div className="time-range">
          {total > 0 &&
            events
              .slice(0, 256)
              .map((e, i) => (
                <i
                  key={i}
                  className={e.level}
                  style={{ left: (100 * (e.timestamp - (run?.start ?? 0))) / total + "%" }}
                />
              ))}
        </div>
        <input
          type="range"
          aria-label="复盘时间"
          value={Math.round(position)}
          min={0}
          max={total}
          step={1}
          onChange={(e) => control.seek(Number(e.target.value))}
        />
      </div>
      <span>{matchClock(total / 1000)}</span>
      <select
        aria-label="回放速度"
        value={control.speed}
        onChange={(e) => control.setSpeed(Number(e.target.value))}
      >
        {[0.25, 0.5, 1, 2, 4].map((n) => (
          <option key={n} value={n}>
            {n}×
          </option>
        ))}
      </select>
      <button className="small-button" onClick={onExit}>
        <X />
        结束复盘
      </button>
    </section>
  );
}
export function Timeline({
  control,
  run,
  onReview,
  loadLatest,
  showHistory,
  canLoad,
  children,
  videoOnly,
}: {
  showHistory?: () => void;
  children?: React.ReactNode;
  videoOnly: boolean;
  control: PlayControl;
  run: Replay | null;
  onReview: (r: Replay | null, paired?: LocalClip) => void;
  loadLatest: () => void;
  canLoad: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<number>();
  const pending = useRef<AbortController | null>(null);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
      pending.current?.abort();
    },
    []
  );
  const switchSource = (next: () => void) => {
    generation.current++;
    pending.current?.abort();
    setProgress(undefined);
    setLoading(false);
    setError("");
    next();
  };
  const load = async (file: File) => {
    const request = ++generation.current;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setError("");
    setProgress(undefined);
    setLoading(true);
    try {
      if (/\.zip$/i.test(file.name)) {
        setProgress(0);
        const { openReplayArchive } = await import("./replayArchive");
        const result = await openReplayArchive(file, {
          signal: controller.signal,
          progress: (n) => {
            if (request === generation.current) setProgress(n);
          },
        });
        if (request === generation.current) onReview(result.run, result.clip);
        return;
      }
      if (file.size > MAX_RECORDING_SIZE) throw new Error("文件过大，最大支持 24 MB");
      const contents = await readTextFile(file);
      if (request !== generation.current) return;
      const r = prepareReplay(JSON.parse(contents));
      onReview(r);
    } catch (e) {
      if (request === generation.current)
        setError("导入失败 · " + (e instanceof Error ? e.message : String(e)));
    } finally {
      if (request === generation.current) {
        pending.current = null;
        setProgress(undefined);
        setLoading(false);
      }
    }
  };
  return (
    <section className="station-panel replay-log" aria-label="复盘事件">
      <header className="rail-title">
        <h2>
          <History />
          事件时间线
        </h2>
        {showHistory && (
          <button
            className="icon-btn"
            title="历史会话"
            aria-label="历史会话"
            onClick={() => switchSource(showHistory)}
          >
            <History />
          </button>
        )}
        <button
          className="text-action"
          title="载入遥测 JSON 或含录像的 ZIP 复盘包"
          onClick={() => {
            if (loading) switchSource(() => {});
            else input.current?.click();
          }}
        >
          <FileInput />
          {loading ? "取消载入" : "导入记录"}
        </button>
      </header>
      <input
        ref={input}
        type="file"
        aria-label="导入遥测文件"
        accept=".json,.zip,application/json,application/zip"
        hidden
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          if (f) void load(f);
          e.currentTarget.value = "";
        }}
      />
      <div className="replay-type">
        <span>
          {videoOnly
            ? "视频 · 未载入遥测"
            : run
              ? "已载入 " + run.recording.entries.length + " 条遥测"
              : "内置演练 · 7 分钟"}
        </span>
        {run && <button onClick={() => switchSource(() => onReview(null))}>内置演练</button>}
        {canLoad && <button onClick={() => switchSource(loadLatest)}>最近会话</button>}
      </div>
      {progress !== undefined ? <p role="status">正在校验和载入复盘包 · {progress}%</p> : children}
      {error && <p role="alert">{error}</p>}
      <EventList
        events={run?.events ?? (videoOnly ? [] : TRAINING_EVENTS)}
        origin={run?.start ?? 0}
        position={control.time}
        seek={(n) => {
          control.seek(n);
          control.setPlaying(false);
        }}
        filterable={false}
      />
    </section>
  );
}
