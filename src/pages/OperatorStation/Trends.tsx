import { useMemo, useState } from "react";
import { ChartNoAxesCombined, Download, UsersRound } from "lucide-react";
import type { RobotId } from "../../state/game/gameState";
import type { Replay } from "../../state/live/recording";
import {
  metrics,
  sampleTelemetry,
  samplesCsv,
  trendValues,
  type Metric,
} from "../../state/live/replaySamples";
import { trainingFrame, INITIAL_TRAINING, ROUND_LENGTH } from "../../state/live/training";
import { downloadBlob, makeExportFilename } from "../../utils/fileTransfer";
import { matchClock } from "./operatorModel";
import { display, type StationFrame, type Unit } from "./stationModel";
import type { PlayControl } from "./usePlayback";
import "./trends.css";

export function Trends({
  frame,
  run,
  control,
  unit,
  onSelect,
  onClose,
}: {
  frame: StationFrame;
  run: Replay | null;
  control: PlayControl;
  unit: Unit;
  onSelect: (id: RobotId) => void;
  onClose: () => void;
}) {
  const [metric, setMetric] = useState<Metric>("hp");
  const samples = useMemo(
    () =>
      run?.samples ??
      Array.from({ length: ROUND_LENGTH / 1000 + 1 }, (_, i) =>
        sampleTelemetry(trainingFrame(i * 1000, INITIAL_TRAINING, unit.id), i * 1000, 0)
      ),
    [run, unit.id]
  );
  const data = useMemo(() => trendValues(samples, unit.id, metric), [samples, metric, unit.id]);
  const value = metric === "economy" ? frame.economy : unit[metric];
  const total = run?.duration ?? ROUND_LENGTH;
  const jump = (t: number) => {
    control.setPlaying(false);
    control.seek(t);
  };
  const save = () =>
    downloadBlob(
      makeExportFilename("rmuc-" + unit.number + "-trend").replace(".json", ".csv"),
      new Blob([samplesCsv(samples, unit.id)], { type: "text/csv;charset=utf-8" })
    );
  return (
    <section className="squad-panel station-panel trend-panel" aria-label="数据趋势">
      <header className="rail-title">
        <h2>
          <ChartNoAxesCombined />
          数据趋势
        </h2>
        <div className="row-actions">
          <select
            aria-label="趋势机体"
            value={unit.id}
            onChange={(e) => onSelect(e.target.value as RobotId)}
          >
            {frame.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.number} {u.name}
              </option>
            ))}
          </select>
          <button
            className="icon-btn"
            title="导出 1 秒采样 CSV"
            aria-label="导出趋势 CSV"
            onClick={save}
          >
            <Download />
          </button>
          <button
            className="icon-btn"
            title="返回机体状态"
            aria-label="返回机体状态"
            onClick={onClose}
          >
            <UsersRound />
          </button>
        </div>
      </header>
      <div className="trend-view">
        <div className="trend-choices">
          {(Object.keys(metrics) as Metric[]).map((k) => (
            <button key={k} aria-pressed={k === metric} onClick={() => setMetric(k)}>
              {metrics[k]}
            </button>
          ))}
          <b title="当前时刻，原始遥测">{display(value)}</b>
        </div>
        {data ? (
          <>
            <div className="trend-plot" title="按秒采样。拖动定位，缺失数据处断开。">
              <svg
                viewBox="0 0 1000 100"
                preserveAspectRatio="none"
                focusable="false"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="currentColor" stopOpacity=".23" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 6H1000M0 50H1000M0 94H1000"
                  stroke="#39424b"
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
                {data.segments.map((s, i) => (
                  <g key={i}>
                    <path d={s.area} fill="url(#trend-fill)" />
                    <path
                      d={s.line}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                ))}
              </svg>
              <i style={{ left: Math.min(100, (100 * control.time) / Math.max(total, 1)) + "%" }} />
              <input
                aria-label="趋势时间"
                aria-valuetext={matchClock(control.time / 1000)}
                type="range"
                min={0}
                max={total}
                step={1}
                value={control.time}
                onChange={(e) => jump(Number(e.target.value))}
              />
            </div>
            <div className="trend-caption">
              <span>{matchClock(0)}</span>
              <span>1 秒采样 · {data.count} 点</span>
              <span>{matchClock(total / 1000)}</span>
            </div>
            <div className="trend-extrema">
              {(
                [
                  ["最低", data.low],
                  ["最高", data.high],
                ] as const
              ).map(([label, s]) => (
                <button key={label} onClick={() => jump(s.time)} title={"跳到" + label + "采样点"}>
                  {label}
                  <b>{+s.value.toFixed(2)}</b>
                  <time>{matchClock(s.time / 1000)}</time>
                </button>
              ))}
            </div>
          </>
        ) : (
          <p>这段记录没有所选机体的{metrics[metric]}数据</p>
        )}
      </div>
    </section>
  );
}
