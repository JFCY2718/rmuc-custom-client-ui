import { useEffect, useRef, useState } from "react";
import {
  Circle,
  Clapperboard,
  Download,
  FileVideo,
  Map,
  RefreshCcw,
  Trash2,
  Video,
  X,
} from "lucide-react";
import type { PlayControl } from "./usePlayback";
import {
  exportClip,
  loadLocalClip,
  cancelReplayExport,
  saveReplayArchive,
  type LocalClip,
  type CaptureControls,
} from "./useMatchVideo";
import { matchClock } from "./operatorModel";

export function CaptureControlsPanel({
  capture,
  ready,
}: {
  capture: CaptureControls;
  ready: boolean;
}) {
  const [deleting, ask] = useState(false);
  const { clip, recording, canRecord, begin, finish, message } = capture;
  const packing = capture.packing !== undefined;
  return (
    <div className="video-record">
      <div className="section-head">
        <h4>
          <Clapperboard />
          图传录像
        </h4>
        {recording && (
          <span className="record-live">
            <Circle />
            REC · {matchClock(capture.elapsed / 1000)}
          </span>
        )}
      </div>
      {clip ? (
        <>
          <p>
            已保存在内存 · {matchClock(clip.duration / 1000)} ·{" "}
            {(clip.file.size / 1048576).toFixed(1)} MB。可从赛事复盘载入，退出程序前请导出。
          </p>
          <div className="inline-actions">
            {clip.sessionId !== undefined && (
              <button
                className="primary-action"
                onClick={packing ? cancelReplayExport : () => void saveReplayArchive()}
              >
                <Download />
                {packing ? "取消打包 · " + capture.packing + "%" : "导出复盘包"}
              </button>
            )}
            <button className="small-button" disabled={packing} onClick={() => exportClip(clip)}>
              <Download />
              导出录像
            </button>
            <button
              className="text-action"
              disabled={packing}
              onClick={() => {
                if (deleting) {
                  capture.discard();
                  ask(false);
                } else ask(true);
              }}
            >
              <Trash2 />
              {deleting ? "确认删除本段录像" : "清除录像"}
            </button>
            {deleting && (
              <button className="text-action" onClick={() => ask(false)}>
                取消
              </button>
            )}
          </div>
          {clip.sessionId !== undefined && !capture.archiveMessage && (
            <p>复盘包将本段录像和同一连接的遥测保存为一个 ZIP，可从赛事复盘直接导入。</p>
          )}
          {capture.archiveMessage && <p role="status">{capture.archiveMessage}</p>}
        </>
      ) : (
        <>
          <p>
            {canRecord
              ? "仅录制图传原画面，无声音及叠加层。上限 10 分钟或约 256 MB，30 FPS 采样，断流后停止。"
              : "当前系统缺少录制支持。"}
          </p>
          <button
            className="small-button"
            disabled={!recording && (!ready || !canRecord)}
            onClick={() => (recording ? void finish() : begin())}
          >
            <Circle />
            {recording ? "停止录像" : "开始录像"}
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}

export function CompareSelector({
  recent,
  clip,
  onSelect,
  show,
  onShow,
  sessionId,
}: {
  sessionId?: number;
  recent: LocalClip | null;
  clip: LocalClip | null;
  onSelect: (clip: LocalClip | null) => void;
  show: boolean;
  onShow: (state: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    []
  );
  const load = async (file: File) => {
    const g = ++generation.current;
    setBusy(true);
    setError("");
    try {
      const parsed = await loadLocalClip(file);
      if (generation.current === g) onSelect(parsed);
    } catch (e) {
      if (generation.current === g) setError(String(e instanceof Error ? e.message : e));
    } finally {
      if (generation.current === g) setBusy(false);
    }
  };
  return (
    <div className="replay-video-actions">
      <input
        ref={input}
        type="file"
        accept=".mp4,.webm,.m4v,.mov"
        hidden
        aria-label="选择本地视频"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void load(f);
          e.currentTarget.value = "";
        }}
      />
      <button onClick={() => input.current?.click()} disabled={busy}>
        <FileVideo />
        {busy ? "正在读取…" : clip ? "更换视频" : "载入视频"}
      </button>
      {!clip && recent && (
        <button
          disabled={busy}
          onClick={() => {
            setError("");
            onSelect(recent);
          }}
        >
          <Clapperboard />
          {recent.sessionId !== undefined &&
          sessionId !== undefined &&
          recent.sessionId !== sessionId
            ? "上次录像"
            : "本次录像"}
        </button>
      )}
      {clip && (
        <>
          <button disabled={busy} onClick={() => onShow(!show)}>
            {show ? <Map /> : <Video />}
            {show ? "战术地图" : "对照视频"}
          </button>
          <button
            className="remove-reference"
            title="移除对照视频"
            aria-label="移除对照视频"
            disabled={busy}
            onClick={() => {
              setError("");
              onSelect(null);
            }}
          >
            <X />
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function VideoCompare({
  clip,
  control,
  telemetry,
  offset,
  setOffset,
  toMap,
  issue,
  total,
}: {
  issue?: string;
  total: number;
  clip: LocalClip;
  control: PlayControl;
  telemetry: boolean;
  offset: number;
  setOffset: (ms: number) => void;
  toMap: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const relative = control.time - offset;
  const covered = !issue && relative >= 0 && relative < clip.duration;
  const [rangeError, setRangeError] = useState(false);
  const playNow = control.playing && covered;
  const target = Math.max(0, Math.min(clip.duration, relative)) / 1000;
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const url = URL.createObjectURL(clip.file);
    el.src = url;
    return () => {
      el.pause();
      el.removeAttribute("src");
      el.load();
      URL.revokeObjectURL(url);
    };
  }, [clip]);
  useEffect(() => {
    const el = video.current;
    if (!el || !ready || issue) return;
    if (el.playbackRate !== control.speed) el.playbackRate = control.speed;
    const tolerance = playNow ? 0.14 * control.speed + 0.06 : 0.018;
    if (Math.abs(el.currentTime - target) > tolerance) el.currentTime = target;
    if (playNow && el.paused && !el.ended) {
      void el.play().catch((e) => {
        if (video.current !== el || e.name === "AbortError") return;
        control.setPlaying(false);
        setError("视频播放受限，请点击继续复盘重试。");
      });
    } else if (!playNow && !el.paused) el.pause();
  }, [control, playNow, target, ready, issue]);
  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    const ms = Math.round(n * 1000);
    if (
      !draft.trim() ||
      !Number.isFinite(ms) ||
      ms <= -clip.duration ||
      (total > 0 ? ms >= total : ms > 0)
    )
      setRangeError(true);
    else {
      setRangeError(false);
      setOffset(ms);
    }
    setDraft(null);
  };
  const setManually = (ms: number) => {
    setRangeError(false);
    setDraft(null);
    setOffset(ms);
  };
  const alignNow = () => setManually(control.time >= total ? 0 : control.time);
  return (
    <section className="station-panel compare-panel" aria-label="对照视频">
      <header className="rail-title">
        <h2>
          <Clapperboard />
          {telemetry ? "视频对照" : "本地视频"}
        </h2>
        <span title={clip.file.name}>{clip.file.name}</span>
        <button className="text-action" onClick={toMap}>
          <Map />
          地图
        </button>
      </header>
      <div className="compare-screen" onDoubleClick={control.toggle}>
        <video
          ref={video}
          muted
          playsInline
          preload="auto"
          aria-label="本地录像"
          onLoadedMetadata={() => setReady(true)}
          onPlaying={() => setError("")}
          onError={() => setError("视频解码失败，请选择本机支持的 MP4 或 WebM 视频。")}
        />
        {issue && !error ? (
          <div className="alignment-issue" role="status">
            <b>{issue}</b>
            <span>检查文件或手动指定对齐位置。</span>
            <div className="inline-actions">
              <button className="small-button" onClick={() => setManually(0)}>
                对齐到遥测起点
              </button>
              {control.time > 0 && control.time < total && (
                <button className="small-button" onClick={alignNow}>
                  对齐到当前时刻
                </button>
              )}
            </div>
          </div>
        ) : (
          (!covered || error) && (
            <div>
              {error || (relative < 0 ? "录像尚未开始" : "录像已结束")}
              {!error && relative < 0 && (
                <button className="small-button" onClick={() => control.seek(offset)}>
                  定位到录像开始
                </button>
              )}
            </div>
          )
        )}
      </div>
      {rangeError && (
        <div className="offset-warning" role="alert">
          偏移后没有重叠区间，已保留原值。请输入大于 {(-clip.duration / 1000).toFixed(3)} 且
          {total === 0 ? "不大于 0" : "小于 " + (total / 1000).toFixed(3)} 的秒数。
        </div>
      )}
      <div className="video-sync">
        <span>
          {matchClock(target)} / {matchClock(clip.duration / 1000)}
        </span>
        {telemetry ? (
          <>
            <label title="正值表示视频开始晚于遥测，可输入负值">
              起点偏移
              <input
                aria-label="视频起点偏移秒"
                type="number"
                step="0.1"
                value={draft ?? Number((offset / 1000).toFixed(3))}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
              />{" "}
              秒
            </label>
            <button
              className="text-action"
              title="把视频的第一帧对齐当前遥测时刻"
              disabled={control.time >= total}
              onClick={alignNow}
            >
              从此刻开始
            </button>
            <button
              className="icon-btn"
              title="清零偏移"
              aria-label="清零偏移"
              onClick={() => setManually(0)}
            >
              <RefreshCcw />
            </button>
          </>
        ) : (
          <span>仅播放视频 · 可导入配套遥测</span>
        )}
      </div>
    </section>
  );
}
