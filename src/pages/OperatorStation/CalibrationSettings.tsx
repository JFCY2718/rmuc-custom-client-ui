import { useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Crosshair, Download, MapPinned, RotateCcw, Trash2, Undo2, Upload } from "lucide-react";
import type { SimulatorConfig } from "../../state/live/liveTelemetry";
import field from "../../assets/season27/field.webp";
import legacyField from "../../assets/official-2026/field-v2.2.0.png";
import {
  calibrationStorageKey,
  decodeCalibrationBackup,
  exportCalibrationBackup,
  fitCalibration,
  loadCalibration,
  metersToPercent,
  percentToMeters,
  saveCalibration,
  MAX_CALIBRATION_BACKUP_SIZE,
  type CalibrationImport,
  type CalibrationControl,
  type CalibrationSettingsValue,
  type Point,
} from "./calibration";
import "./calibration.css";
import { downloadJsonFile, makeExportFilename, readTextFile } from "../../utils/fileTransfer";

export type CalibrationSettingsProps = {
  config: SimulatorConfig;
  /** When controlled, the caller loads/resets value for each calibrationStorageKey. */
  value?: CalibrationSettingsValue;
  onChange: (value: CalibrationSettingsValue) => void;
};

/** The thumbnail always uses unrotated red coordinates, regardless of the current team. */
export function CalibrationSettings(props: CalibrationSettingsProps) {
  return <CalibrationEditor key={calibrationStorageKey(props.config)} {...props} />;
}

function CalibrationEditor({ config, value, onChange }: CalibrationSettingsProps) {
  const [local, setLocal] = useState(() => value ?? loadCalibration(config));
  const current = value ?? local;
  const [draft, setDraft] = useState({ x: "", y: "", mapX: "", mapY: "" });
  const [cursor, setCursor] = useState<Point>({ x: 50, y: 50 });
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [selected, setSelected] = useState(false);
  const [pending, setPending] = useState<(CalibrationImport & { base: string }) | null>(null);
  const [undo, setUndo] = useState<CalibrationSettingsValue | null>(null);
  const [notice, setNotice] = useState("");
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const signature = (state: CalibrationSettingsValue) =>
    JSON.stringify({ enabled: state.enabled, controls: state.controls });
  const modern = config.season === 2027;
  const image = modern ? field : legacyField;
  const publish = (next: CalibrationSettingsValue, atomic = false, remember = true) => {
    if (atomic) {
      try {
        saveCalibration(config, next);
      } catch (cause) {
        setStorageError(
          "保存失败，已保留原标定：" + (cause instanceof Error ? cause.message : String(cause))
        );
        return false;
      }
    }
    if (remember && JSON.stringify(next.controls) !== JSON.stringify(current.controls))
      setUndo(structuredClone(current));
    setPending(null);
    setReading(false);
    generation.current++;
    setLocal(next);
    onChange(next);
    setStorageError("");
    try {
      if (!atomic) saveCalibration(config, next);
    } catch (cause) {
      setStorageError(
        "本地保存失败，本页修改仍有效：" + (cause instanceof Error ? cause.message : String(cause))
      );
    }
    return true;
  };
  const stageImport = async (file: File) => {
    const request = ++generation.current;
    setReading(true);
    setError("");
    setNotice("");
    setPending(null);
    try {
      if (file.size > MAX_CALIBRATION_BACKUP_SIZE) throw new Error("标定备份超过32 KB");
      const imported = decodeCalibrationBackup(await readTextFile(file), config);
      if (request === generation.current) setPending({ ...imported, base: signature(current) });
    } catch (cause) {
      if (request === generation.current)
        setError(
          "导入失败，原标定未改变：" + (cause instanceof Error ? cause.message : String(cause))
        );
    } finally {
      if (request === generation.current) setReading(false);
    }
  };
  const confirmImport = () => {
    if (!pending) return;
    if (pending.base !== signature(current)) {
      setPending(null);
      setError("当前标定已变化，请重新导入并核对。");
      return;
    }
    if (publish(pending.next, true)) {
      setDraft({ x: "", y: "", mapX: "", mapY: "" });
      setSelected(false);
      setError("");
      setNotice(
        "已导入 " + pending.next.controls.length + " 组控制点；标定保持禁用，请验证后手动启用。"
      );
    }
  };
  const update = (controls: CalibrationControl[]) => {
    let fit: CalibrationSettingsValue["fit"] = null;
    setError("");
    if (controls.length >= 4) {
      try {
        fit = fitCalibration(controls);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    }
    // Any measurement edit requires an explicit re-enable.
    publish({ controls, fit, enabled: false });
  };
  const pick = (point: Point) => {
    setCursor(point);
    setSelected(true);
    setDraft((prev) => ({ ...prev, mapX: point.x.toFixed(3), mapY: point.y.toFixed(3) }));
  };
  const click = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pick({
      x: Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100)),
    });
  };
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const directions: Record<string, Point> = {
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
    };
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pick(cursor);
      return;
    }
    const delta = directions[event.key];
    if (delta) {
      event.preventDefault();
      const step = event.shiftKey ? 5 : 1;
      pick({
        x: Math.max(0, Math.min(100, cursor.x + delta.x * step)),
        y: Math.max(0, Math.min(100, cursor.y + delta.y * step)),
      });
    }
  };
  const add = () => {
    try {
      if (Object.values(draft).some((text) => !text.trim()))
        throw new Error("请填写实地米坐标，并在缩略图选点或填写图上百分比");
      if (current.controls.length >= 32) throw new Error("最多保存32组控制点");
      const world = metersToPercent(config, { x: Number(draft.x), y: Number(draft.y) });
      const map = { x: Number(draft.mapX), y: Number(draft.mapY) };
      if (
        !Number.isFinite(map.x) ||
        !Number.isFinite(map.y) ||
        map.x < 0 ||
        map.x > 100 ||
        map.y < 0 ||
        map.y > 100
      )
        throw new Error("图上百分比必须在0到100之间");
      if (
        current.controls.some(
          (point) =>
            Math.hypot(point.world.x - world.x, point.world.y - world.y) < 1e-6 ||
            Math.hypot(point.map.x - map.x, point.map.y - map.y) < 1e-6
        )
      )
        throw new Error("该实地点或图上点已存在，请选取其他位置");
      update([...current.controls, { id: crypto.randomUUID(), world, map }]);
      setDraft({ x: "", y: "", mapX: "", mapY: "" });
      setSelected(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };
  const input = (label: string, key: keyof typeof draft, max: number) => (
    <label>
      {label}
      <input
        type="number"
        inputMode="decimal"
        min={0}
        max={max}
        step="any"
        value={draft[key]}
        onChange={(event) => setDraft((prev) => ({ ...prev, [key]: event.target.value }))}
      />
    </label>
  );
  return (
    <section className="calibration-settings" aria-label="本地地图标定">
      <div className="section-head">
        <h3>本地地图标定</h3>
        <span className={"mini-flag" + (current.enabled ? " good" : "")}>
          {current.enabled ? "已启用" : "未启用"}
        </span>
      </div>
      <p>
        当前 {config.season ?? 2026} 赛季 · {config.mapWidth} × {config.mapHeight}{" "}
        m。标定仅保存在本机，按赛季和尺寸分别保存。
      </p>
      <p className="calibration-notice">
        <b>未经独立现场验证。</b>
        底图为示意。至少选择4个分散控制点，建议覆盖四角并增加中部点；留一检验只估计预测误差，不能证明实地坐标准确。
      </p>
      <div className="calibration-backup-actions inline-actions">
        <button
          className="small-button"
          disabled={!current.fit || current.controls.length < 4}
          onClick={() => {
            try {
              downloadJsonFile(
                makeExportFilename("rmuc-map-calibration"),
                exportCalibrationBackup(config, current.controls)
              );
              setError("");
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : String(cause));
            }
          }}
        >
          <Download />
          导出标定备份
        </button>
        <button
          className="small-button"
          disabled={reading}
          onClick={() => fileInput.current?.click()}
        >
          <Upload />
          {reading ? "正在读取备份…" : "导入标定备份"}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="导入标定备份文件"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void stageImport(file);
          }}
        />
      </div>
      <p className="calibration-caption">
        备份仅含赛季、地图尺寸和 4–32 组原始点：实地米坐标 / 红方原图百分比。不保存矩阵或启用状态。
      </p>
      {pending && (
        <section className="calibration-import-preview" aria-label="标定导入预览">
          <h4>
            待导入标定：{pending.next.controls.length} 组，将替换现有 {current.controls.length} 组
          </h4>
          <p>
            {pending.backup.season} 赛季 · {pending.backup.mapWidth} × {pending.backup.mapHeight} m
            · 拟合 RMS {pending.next.fit!.rms.toFixed(3)}% / 最大残差{" "}
            {pending.next.fit!.maxError.toFixed(3)}%；留一检验 RMS{" "}
            {pending.next.fit!.validationRms.toFixed(3)}% / 最大误差{" "}
            {pending.next.fit!.validationMaxError.toFixed(3)}%。
          </p>
          <p>尚未替换。确认后保持禁用；仍需独立现场验证。</p>
          <div className="inline-actions">
            <button className="small-button" onClick={confirmImport}>
              确认替换标定点
            </button>
            <button
              className="text-action"
              onClick={() => {
                setPending(null);
                generation.current++;
              }}
            >
              取消导入
            </button>
          </div>
        </section>
      )}
      <div
        className="calibration-thumbnail"
        role="button"
        tabIndex={0}
        aria-label="红方原始地图选点，方向键调整，Enter确认"
        onClick={click}
        onKeyDown={keys}
      >
        <img src={image} alt="红方未旋转的场地图，用于选取图上控制点" draggable={false} />
        {current.controls.map((point, index) => (
          <span
            key={point.id}
            className="calibration-marker"
            style={{ left: point.map.x + "%", top: point.map.y + "%" }}
          >
            {index + 1}
          </span>
        ))}
        {selected && (
          <span
            className="calibration-cursor"
            style={{ left: cursor.x + "%", top: cursor.y + "%" }}
          >
            <Crosshair />
          </span>
        )}
      </div>
      <p className="calibration-caption">
        缩略图固定为红方原始方向；不随蓝方视角旋转。实地米坐标原点在左下，图上百分比原点在左上。
      </p>
      <div className="settings-grid calibration-inputs">
        {input("实地 X（米）", "x", config.mapWidth)}
        {input("实地 Y（米）", "y", config.mapHeight)}
        {input("图上 X（%）", "mapX", 100)}
        {input("图上 Y（%）", "mapY", 100)}
      </div>
      <div className="inline-actions">
        <button className="small-button" disabled={current.controls.length >= 32} onClick={add}>
          <MapPinned />
          添加控制点
        </button>
        <small>{current.controls.length} / 32 组</small>
      </div>
      {current.controls.length > 0 && (
        <ol className="calibration-points" aria-label="标定控制点">
          {current.controls.map((point, index) => {
            const meters = percentToMeters(config, point.world);
            const residual = current.fit?.residuals.find((item) => item.id === point.id)?.distance;
            return (
              <li key={point.id}>
                <b>{index + 1}</b>
                <div>
                  <span>
                    实地 {meters.x.toFixed(2)}, {meters.y.toFixed(2)} m → 图上{" "}
                    {point.map.x.toFixed(2)}, {point.map.y.toFixed(2)}%
                  </span>
                  <small>
                    拟合残差 {residual === undefined ? "待计算" : residual.toFixed(3) + "%"}
                  </small>
                </div>
                <button
                  className="text-action"
                  aria-label={"删除控制点" + (index + 1)}
                  onClick={() => update(current.controls.filter((item) => item.id !== point.id))}
                >
                  <Trash2 />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {current.fit ? (
        <dl className="calibration-errors">
          <div>
            <dt>拟合 RMS / 最大残差</dt>
            <dd>
              {current.fit.rms.toFixed(3)} / {current.fit.maxError.toFixed(3)}%
            </dd>
          </div>
          <div>
            <dt>留一检验 RMS / 最大误差</dt>
            <dd>
              {current.fit.validationRms.toFixed(3)} / {current.fit.validationMaxError.toFixed(3)}%
            </dd>
          </div>
        </dl>
      ) : (
        <p>需要至少4组有效控制点，且去掉任一点后仍能拟合。误差单位为图上百分比距离。</p>
      )}
      <label className="calibration-enable">
        <input
          type="checkbox"
          checked={current.enabled}
          disabled={!current.fit}
          onChange={(event) => publish({ ...current, enabled: event.target.checked })}
        />
        <span>明确启用此本地标定；现场验证仍由操作人员完成</span>
      </label>
      <div className="inline-actions">
        <button
          className="text-action"
          onClick={() => {
            update([]);
            setDraft({ x: "", y: "", mapX: "", mapY: "" });
            setSelected(false);
            setNotice("已复位并禁用，可撤销上次修改以恢复控制点。");
          }}
        >
          <RotateCcw />
          复位并禁用
        </button>
        {undo && (
          <button
            className="text-action"
            onClick={() => {
              if (publish({ ...structuredClone(undo), enabled: false }, true, false)) {
                setUndo(null);
                setError("");
                setNotice("已恢复上次控制点，标定保持禁用。");
              }
            }}
          >
            <Undo2 />
            撤销上次修改
          </button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {storageError && <p role="alert">{storageError}</p>}
    </section>
  );
}
