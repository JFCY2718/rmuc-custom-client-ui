import {
  useEffect,
  useRef,
  useState,
  type RefObject,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Check, Download, FileInput, LocateFixed, RotateCcw } from "lucide-react";
import {
  COLORS,
  DEFAULT_DISPLAY,
  DISPLAY_FILE_LIMIT,
  parseDisplayFile,
  shareDisplay,
  SLIDER_LIMITS,
  type DisplayOptions,
  type DisplayScope,
} from "./preferences";
import type { StationFrame, VideoController } from "./stationModel";
import { SIDE_NAMES } from "../../state/live/season27Telemetry";
import { downloadJsonFile, makeExportFilename, readTextFile } from "../../utils/fileTransfer";
import { Sight } from "./Sight";
import picture from "../../assets/season27/arena.png";

type Props = {
  options: DisplayOptions;
  setOptions: (next: DisplayOptions) => void;
  scope: DisplayScope;
  frame: StationFrame;
  canvas: RefObject<HTMLCanvasElement | null>;
  video: VideoController;
};
function SightPreview({ canvas, video, frame, options: o, setOptions: set }: Props) {
  const screen = useRef<HTMLCanvasElement>(null);
  const live = video.status === "playing" && video.stats.width > 0 && video.stats.height > 0;
  const demo = frame.source === "demo" && video.status === "idle" && video.source === "simulator";
  const aspect = live ? video.stats.width / video.stats.height : 16 / 9;
  useEffect(() => {
    const preview = screen.current,
      source = canvas.current;
    if (!live || !preview || !source) return;
    const context = preview.getContext("2d");
    if (!context) return;
    const render = () => context.drawImage(source, 0, 0, preview.width, preview.height);
    render();
    const handle = window.setInterval(render, 125);
    return () => window.clearInterval(handle);
  }, [canvas, live, aspect]);
  const place = (e: PointerEvent<HTMLDivElement>) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    set({
      ...o,
      reticle: true,
      offsetX: Math.round(1000 * ((e.clientX - left) / width - 0.5)),
      offsetY: Math.round(1000 * ((e.clientY - top) / height - 0.5)),
    });
  };
  const nudge = (e: KeyboardEvent) => {
    const delta: Record<string, [number, number]> = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      Home: [0, 0],
    };
    if (!Object.hasOwn(delta, e.key)) return;
    e.preventDefault();
    const [x, y] = delta[e.key],
      step = e.shiftKey ? 10 : 1;
    set({
      ...o,
      reticle: true,
      offsetX: e.key === "Home" ? 0 : o.offsetX + x * step,
      offsetY: e.key === "Home" ? 0 : o.offsetY + y * step,
    });
  };
  return (
    <div className="sight-tuner">
      <div
        className="sight-preview"
        tabIndex={0}
        role="group"
        aria-label="准星位置预览"
        aria-describedby="position-help"
        style={{ aspectRatio: aspect }}
        onKeyDown={nudge}
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId);
            place(e);
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) place(e);
        }}
      >
        {live ? (
          <canvas
            ref={screen}
            width={640}
            height={Math.max(1, Math.round(640 / aspect))}
            aria-hidden="true"
          />
        ) : demo ? (
          <img src={picture} draggable={false} alt="离线场景示意" />
        ) : null}
        <span>{live ? "图传预览" : demo ? "场景示意" : "位置参考"}</span>
        <i aria-hidden="true" />
        {o.reticle ? <Sight options={o} /> : <b>准星已隐藏</b>}
      </div>
      <div className="sight-center">
        <span>
          X {(o.offsetX / 10).toFixed(1)}% · Y {(o.offsetY / 10).toFixed(1)}%
        </span>
        <button className="text-action" onClick={() => set({ ...o, offsetX: 0, offsetY: 0 })}>
          <LocateFixed />
          居中
        </button>
      </div>
    </div>
  );
}
const sightLabels = { range: "刻度", ring: "环形", cross: "十字", dot: "中心点" };
const colorLabels = ["荧光绿", "白色", "琥珀", "青色", "红色"];
function DisplayFiles({
  options,
  setOptions,
  target,
}: Pick<Props, "options" | "setOptions"> & { target: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [pending, preview] = useState<ReturnType<typeof parseDisplayFile>>();
  const [busy, setBusy] = useState(false);
  const [applied, setApplied] = useState(false);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    []
  );
  const reset = () => {
    generation.current++;
    setBusy(false);
    preview(undefined);
    setError("");
    setApplied(false);
  };
  const load = async (file: File) => {
    reset();
    const request = generation.current;
    setBusy(true);
    try {
      if (file.size > DISPLAY_FILE_LIMIT) throw new Error("画面方案不能超过 8 KiB");
      const text = await readTextFile(file);
      if (request === generation.current) preview(parseDisplayFile(text));
    } catch (err) {
      if (request === generation.current)
        setError(err instanceof Error ? err.message : "无法读取画面方案");
    } finally {
      if (request === generation.current) setBusy(false);
    }
  };
  const hidden = pending
    ? [
        [pending.reticle, "准星"],
        [pending.compass, "方向刻度"],
        [pending.vitals, "机体数据"],
        [pending.opponents, "对方位置"],
      ]
        .filter(([value]) => !value)
        .map(([, name]) => name)
        .join("、")
    : "";
  return (
    <>
      <div className="section-head hud-file-actions">
        <h3>画面与准星</h3>
        <div className="inline-actions">
          <button
            className="text-action"
            aria-label="导入画面方案"
            title="导入准星、显示和告警，保留本机声音设置"
            onClick={() => (busy ? reset() : fileRef.current?.click())}
          >
            <FileInput />
            {busy ? "取消" : "导入"}
          </button>
          <input
            hidden
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            aria-label="画面方案文件"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void load(file);
            }}
          />
          <button
            className="text-action"
            aria-label="导出画面方案"
            title="保存当前准星、显示和告警阈值"
            onClick={() =>
              downloadJsonFile(makeExportFilename("rmuc-display"), shareDisplay(options))
            }
          >
            <Download />
            导出
          </button>
          <button
            className="text-action"
            onClick={() => {
              reset();
              setOptions({ ...DEFAULT_DISPLAY, sound: options.sound });
            }}
          >
            <RotateCcw />
            恢复默认
          </button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {pending && (
        <section className="hud-import" aria-label="确认画面方案">
          <strong>替换{target}</strong>
          <p>
            {colorLabels[COLORS.indexOf(pending.sightColor)]} · {sightLabels[pending.sight]} · 宽度{" "}
            {pending.size}% · 水平 {(pending.offsetX / 10).toFixed(1)}% · 垂直{" "}
            {(pending.offsetY / 10).toFixed(1)}%
          </p>
          <p>
            血量 ≤ {pending.lowHp}% · 热量 ≥ {pending.highHeat}% · 弹量 ≤ {pending.lowAmmo} 发
          </p>
          <p>
            {hidden ? "将隐藏" + hidden + "。" : "各项显示均已开启。"}
            声音、网络、标定和自定义数据保持不变。
          </p>
          <div className="inline-actions">
            <button
              className="primary-action"
              onClick={() => {
                setOptions({ ...pending, sound: options.sound });
                reset();
                setApplied(true);
              }}
            >
              应用画面方案
            </button>
            <button className="text-action" onClick={reset}>
              取消导入
            </button>
          </div>
        </section>
      )}
      {applied && <p role="status">画面方案已应用到{target}。</p>}
    </>
  );
}

export function HudSettings(props: Props) {
  const { scope, options: o, setOptions: set, frame } = props;
  const { team, season, robot } = frame.config;
  const role = frame.units.find((r) => r.id === robot);
  const target = scope.active
    ? (season ?? 2026) + " · " + SIDE_NAMES[team] + " " + role?.number + " " + role?.name
    : "通用画面设置";
  const slider = (key: keyof typeof SLIDER_LIMITS, label: string, unit = "%", scale = 1) => {
    const [min, max] = SLIDER_LIMITS[key];
    const value = scale === 1 ? String(o[key]) : (o[key] / scale).toFixed(1);
    return (
      <label key={key}>
        <span>{label}</span>
        <input
          type="range"
          aria-label={label}
          aria-valuetext={value + unit}
          value={o[key]}
          min={min}
          max={max}
          onChange={(e) => set({ ...o, [key]: Number(e.target.value) })}
        />
        <output>
          {value}
          {unit}
        </output>
      </label>
    );
  };
  return (
    <section className="hud-settings">
      <DisplayFiles key={target} options={o} setOptions={set} target={target} />
      <div className="profile-setting">
        <span>{target}</span>
        {scope.available ? (
          <button
            className="text-action"
            role="switch"
            aria-checked={scope.active}
            onClick={scope.toggle}
          >
            {scope.active ? "切回通用设置" : "此机体单独设置"}
          </button>
        ) : (
          <small>无连接身份</small>
        )}
      </div>
      {scope.failed && <p role="alert">本机存储不可用，本次更改仅在当前窗口生效。</p>}
      <div className="sight-tools">
        <SightPreview {...props} />
        <div>
          <div className="sight-picker">
            {(
              [
                ["range", "刻度"],
                ["cross", "十字"],
                ["ring", "环形"],
                ["dot", "中心点"],
              ] as const
            ).map(([name, label]) => (
              <button
                key={name}
                aria-pressed={o.sight === name}
                onClick={() => set({ ...o, sight: name, reticle: true })}
              >
                <svg viewBox="0 0 48 34" stroke={o.sightColor} fill="none" strokeWidth="1.4">
                  <circle cx="24" cy="17" r={name === "dot" ? 2 : 1} fill={o.sightColor} />
                  {name === "range" ? (
                    <path d="M3 17h15m12 0h15M24 6v6m-9 3v4m18-4v4m-12 4h6m-5 4h4" />
                  ) : name === "cross" ? (
                    <path d="M9 17h10m10 0h10M24 2v10m0 10v10" />
                  ) : name === "ring" ? (
                    <circle cx="24" cy="17" r="10" />
                  ) : null}
                </svg>
                {label}
              </button>
            ))}
          </div>
          <div className="color-picker">
            <span>准星颜色</span>
            {COLORS.map((color, i) => (
              <button
                key={color}
                aria-label={colorLabels[i]}
                style={{ background: color }}
                aria-pressed={o.sightColor === color}
                onClick={() => set({ ...o, sightColor: color })}
              >
                {o.sightColor === color && <Check />}
              </button>
            ))}
          </div>
          <div className="slider-list">
            {slider("size", "准星宽度")}
            {slider("offsetX", "水平偏移", "%", 10)}
            {slider("offsetY", "垂直偏移", "%", 10)}
          </div>
        </div>
      </div>
      <p id="position-help">
        点按或拖动预览定位，方向键微调 0.1%，按住 Shift 调整 1%，Home 居中。准星仅作画面参考。
      </p>
      <div className="toggle-list">
        {(
          [
            ["reticle", "参考准星"],
            ["compass", "顶部方向刻度"],
            ["vitals", "底部机体数据"],
            ["opponents", "显示对方位置"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="switch"
            aria-checked={o[key]}
            onClick={() => set({ ...o, [key]: !o[key] })}
          >
            {label}
            <i />
          </button>
        ))}
      </div>
      <h4>状态提醒</h4>
      <div className="slider-list">
        {slider("lowHp", "血量低至")}
        {slider("highHeat", "热量达到")}
        {slider("lowAmmo", "弹量低至", " 发")}
      </div>
      <p>
        顶部的声音开关对所有机体生效。单独设置按赛季、阵营和连接机体保存在本机，切回通用设置后仍可切回。
      </p>
    </section>
  );
}
