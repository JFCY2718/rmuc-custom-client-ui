import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { downloadJsonFile, makeExportFilename, readTextFile } from "../../utils/fileTransfer";
import type { SimulatorConfig } from "../../state/live/liveTelemetry";
import type { StationFrame, Unit } from "./stationModel";
import {
  BYTE_TYPES,
  MAX_BYTE_LAYOUT_JSON,
  byteStorageKey,
  byteWidth,
  decodeByteLayout,
  emptyByteLayout,
  freshCustomBytes,
  loadByteLayout,
  parseByteLayout,
  readByteFields,
  saveByteLayout,
  type ByteField,
  type ByteLayout,
  type ByteType,
} from "./byteLayout";
import "./byteLayout.css";

/** Call once in the station and share its result with settings and viewport. */
// eslint-disable-next-line react-refresh/only-export-components -- Shared hook stays with its two consumers in the requested module.
export function useByteLayout(config: Pick<SimulatorConfig, "season" | "team" | "robot">) {
  const key = byteStorageKey(config);
  const stored = useMemo(() => {
    try {
      return loadByteLayout(localStorage, key);
    } catch {
      return { layout: emptyByteLayout(), error: "此环境无法读取本地配置。" };
    }
  }, [key]);
  const [state, setState] = useState({ key, ...stored });
  const current = state.key === key ? state : stored;
  const update = useCallback(
    (value: ByteLayout) => {
      const layout = parseByteLayout(value);
      try {
        saveByteLayout(localStorage, key, layout);
      } catch {
        throw new Error("无法保存本地配置，请检查浏览器存储空间或权限。");
      }
      setState({ key, layout });
    },
    [key]
  );
  return { layout: current.layout, update, error: current.error };
}

export function ByteHud({
  frame,
  unit,
  layout,
}: {
  frame: StationFrame;
  unit: Pick<Unit, "id">;
  layout: ByteLayout;
}) {
  const bytes = freshCustomBytes(frame, unit.id);
  if (!bytes || !layout.fields.length) return null;
  const values = readByteFields(bytes, layout);
  return (
    <aside className="byte-hud" aria-label="队伍自定义数据">
      {values.map(({ field, text, alarm }, i) => (
        <div key={i} className={alarm ? "byte-alarm" : ""}>
          <span>{field.label}</span>
          <strong>
            {text}
            <small>{field.unit}</small>
          </strong>
        </div>
      ))}
    </aside>
  );
}

// Retain partial text such as '-' or '0.' while editing a multiplier/threshold.
// Only the parent validator can install it as an active numeric configuration.
function NumberEntry({
  value,
  onChange,
  placeholder,
  required = false,
}: {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const [draft, setDraft] = useState({ value, text: value === undefined ? "" : String(value) });
  const text = Object.is(value, draft.value)
    ? draft.text
    : value === undefined
      ? ""
      : String(value);
  return (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        const text = e.target.value;
        const number = text.trim() === "" ? (required ? NaN : undefined) : Number(text);
        setDraft({ value: number, text });
        onChange(number);
      }}
    />
  );
}

export function ByteSettings({
  frame,
  layout,
  onChange,
  error,
}: {
  frame: StationFrame;
  layout: ByteLayout;
  onChange: (layout: ByteLayout) => void;
  error?: string;
}) {
  const [editing, setEditing] = useState({ base: layout, value: layout, problem: "" });
  const draft = editing.base === layout ? editing.value : layout;
  const problem = editing.base === layout ? editing.problem : "";
  const input = useRef<HTMLInputElement>(null);
  const reads = useRef(0);
  const [pending, setPending] = useState<{ base: ByteLayout; value: ByteLayout; clear: boolean }>();
  const [reading, setReading] = useState(false);
  const review = pending?.base === layout ? pending : undefined;
  useEffect(
    () => () => {
      reads.current++;
    },
    []
  );
  const cancel = () => {
    reads.current++;
    setReading(false);
    setPending(undefined);
  };
  const bytes = freshCustomBytes(frame);
  const values = bytes ? readByteFields(bytes, layout) : [];
  const preview = review && bytes ? readByteFields(bytes, review.value) : [];
  const commit = (next: ByteLayout) => {
    cancel();
    try {
      onChange(parseByteLayout(next));
      setEditing({ base: layout, value: next, problem: "" });
    } catch (e) {
      setEditing({
        base: layout,
        value: next,
        problem: e instanceof Error ? e.message : String(e),
      });
    }
  };
  const edit = (index: number, patch: Partial<ByteField>) =>
    commit({
      ...draft,
      fields: draft.fields.map((field, i) => (i === index ? { ...field, ...patch } : field)),
    });
  const setBit = (index: number, value: number | undefined) => {
    const next = { ...draft, fields: draft.fields.map((field) => ({ ...field })) };
    if (value === undefined) delete next.fields[index].bit;
    else next.fields[index].bit = value;
    commit(next);
  };
  const setAlarm = (index: number, key: "min" | "max", value: number | undefined) => {
    const next = { ...draft, fields: draft.fields.map((field) => ({ ...field })) };
    const alarm = { ...next.fields[index].alarm };
    if (value === undefined) delete alarm[key];
    else alarm[key] = value;
    if (Object.keys(alarm).length) next.fields[index].alarm = alarm;
    else delete next.fields[index].alarm;
    commit(next);
  };
  const changeType = (index: number, type: ByteType) => {
    const next = { ...draft, fields: draft.fields.map((field) => ({ ...field })) };
    next.fields[index].type = type;
    if (type === "f32" || (next.fields[index].bit ?? 0) >= byteWidth(type) * 8)
      delete next.fields[index].bit;
    commit(next);
  };
  const importFile = async (file: File) => {
    cancel();
    const id = reads.current;
    setReading(true);
    try {
      if (file.size > MAX_BYTE_LAYOUT_JSON) throw new Error("配置文件超过 8 KB");
      const next = decodeByteLayout(await readTextFile(file));
      if (id !== reads.current) return;
      setPending({ base: layout, value: next, clear: false });
    } catch (e) {
      if (id !== reads.current) return;
      setEditing({
        base: layout,
        value: draft,
        problem: e instanceof Error ? e.message : String(e),
      });
    } finally {
      if (id === reads.current) setReading(false);
    }
  };
  return (
    <section className="byte-settings" aria-label="自定义数据布局">
      <div className="section-head">
        <h3>队伍自定义 HUD</h3>
        <span className="mini-flag">CustomByteBlock</span>
      </div>
      <p>
        格式由队伍自行定义，默认不解析任何字段。配置按赛季、阵营和连接机体保存，最多 4
        项；改动校验通过后立即生效。
      </p>
      <div className="inline-actions">
        <button
          className="small-button"
          disabled={draft.fields.length >= 4}
          onClick={() =>
            commit({
              ...draft,
              fields: [
                ...draft.fields,
                {
                  label: "新字段",
                  unit: "",
                  offset: 0,
                  type: "u8",
                  endian: "le",
                  scale: 1,
                  precision: 0,
                },
              ],
            })
          }
        >
          添加字段
        </button>
        <button
          className="text-action"
          onClick={() => (reading ? cancel() : input.current?.click())}
        >
          {reading ? "取消读取" : "导入 JSON"}
        </button>
        <button
          className="text-action"
          onClick={() =>
            downloadJsonFile(makeExportFilename("rmuc-byte-layout"), parseByteLayout(layout))
          }
        >
          导出 JSON
        </button>
        <button
          className="text-action"
          disabled={!draft.fields.length}
          onClick={() => {
            cancel();
            setPending({ base: layout, value: emptyByteLayout(), clear: true });
          }}
        >
          清空字段
        </button>
        <input
          ref={input}
          hidden
          type="file"
          accept=".json,application/json"
          aria-label="导入自定义数据布局"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) void importFile(file);
          }}
        />
      </div>
      {review && (
        <section aria-label="核对自定义数据布局" className="hud-import">
          <strong>
            {review.clear
              ? "清空本机体的 " + draft.fields.length + " 个字段？"
              : "导入 " +
                review.value.fields.length +
                " 个字段，替换当前 " +
                draft.fields.length +
                " 个字段"}
          </strong>
          {!review.clear && (
            <dl className="byte-preview">
              {review.value.fields.map((field, index) => (
                <div key={index} className={preview[index]?.alarm ? "byte-alarm" : ""}>
                  <dt>
                    {field.label} · 偏移 {field.offset} · {field.type} {field.endian.toUpperCase()}
                    {field.bit !== undefined && " · 位 " + field.bit} × {field.scale}
                  </dt>
                  <dd>
                    {preview[index]?.text ?? "—"} {field.unit}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <p>只影响当前赛季、阵营和连接机体。需要保留原布局时，可先导出 JSON。</p>
          <div className="inline-actions">
            <button className="primary-action" onClick={() => commit(review.value)}>
              {review.clear ? "确认清空字段" : "应用数据布局"}
            </button>
            <button className="text-action" onClick={cancel}>
              保留当前布局
            </button>
          </div>
        </section>
      )}
      {!draft.fields.length && (
        <p className="byte-empty">尚未定义字节布局。请按机器人端协议添加字段或导入队伍配置。</p>
      )}
      {draft.fields.map((field, i) => (
        <fieldset key={i} className="byte-field">
          <legend>字段 {i + 1}</legend>
          <div className="byte-field-head">
            <label>
              中文标签
              <input
                aria-label={`字段 ${i + 1} 标签`}
                maxLength={16}
                value={field.label}
                onChange={(e) => edit(i, { label: e.target.value })}
              />
            </label>
            <label>
              单位
              <input
                aria-label={`字段 ${i + 1} 单位`}
                maxLength={8}
                value={field.unit}
                onChange={(e) => edit(i, { unit: e.target.value })}
              />
            </label>
            <button
              className="text-action"
              aria-label={`删除字段 ${i + 1}`}
              onClick={() => commit({ ...draft, fields: draft.fields.filter((_, n) => n !== i) })}
            >
              删除
            </button>
          </div>
          <div className="byte-field-grid">
            <label>
              偏移（字节）
              <input
                type="number"
                min={0}
                max={299}
                step={1}
                value={field.offset}
                onChange={(e) => edit(i, { offset: Number(e.target.value) })}
              />
            </label>
            <label>
              型别
              <select
                value={field.type}
                onChange={(e) => changeType(i, e.target.value as ByteType)}
              >
                {BYTE_TYPES.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
            <label>
              大小端
              <select
                value={field.endian}
                onChange={(e) => edit(i, { endian: e.target.value as "le" | "be" })}
              >
                <option value="le">小端 LE</option>
                <option value="be">大端 BE</option>
              </select>
            </label>
            <label>
              倍率
              <NumberEntry
                required
                value={field.scale}
                onChange={(value) => edit(i, { scale: value ?? NaN })}
              />
            </label>
            <label>
              小数位
              <input
                type="number"
                min={0}
                max={6}
                step={1}
                value={field.precision}
                onChange={(e) => edit(i, { precision: Number(e.target.value) })}
              />
            </label>
            <label>
              位标记
              <select
                disabled={field.type === "f32"}
                value={field.bit ?? ""}
                onChange={(e) =>
                  setBit(i, e.target.value === "" ? undefined : Number(e.target.value))
                }
              >
                <option value="">完整数值</option>
                {Array.from({ length: byteWidth(field.type) * 8 }, (_, bit) => (
                  <option key={bit} value={bit}>
                    bit {bit}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="byte-alarm-grid">
            <label>
              低于此值报警
              <NumberEntry
                placeholder="不设"
                value={field.alarm?.min}
                onChange={(value) => setAlarm(i, "min", value)}
              />
            </label>
            <label>
              高于此值报警
              <NumberEntry
                placeholder="不设"
                value={field.alarm?.max}
                onChange={(value) => setAlarm(i, "max", value)}
              />
            </label>
          </div>
        </fieldset>
      ))}
      {(problem || error) && <p role="alert">{problem || error} 无效改动不会替换已生效的配置。</p>}
      <h4>当前包预览</h4>
      <p>
        {bytes
          ? `${bytes.length} / 300 字节 · 仅显示当前连接机体的新鲜数据`
          : "暂未收到当前机体的新鲜 CustomByteBlock 数据。"}
      </p>
      <pre className="byte-hex" aria-label="当前包十六进制">
        {bytes
          ? [...bytes]
              .map(
                (value, i) =>
                  (i && i % 16 === 0 ? "\n" : i ? " " : "") +
                  value.toString(16).toUpperCase().padStart(2, "0")
              )
              .join("") || "（空包）"
          : "—"}
      </pre>
      {!!layout.fields.length && (
        <dl className="byte-preview">
          {layout.fields.map((field, i) => (
            <div key={i} className={values[i]?.alarm ? "byte-alarm" : ""}>
              <dt>{field.label}</dt>
              <dd>
                {values[i]?.text ?? "—"} {field.unit}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p>
        偏移从 0
        开始；位标记先按所选大小端取无符号位，再乘倍率。报警比较换算后的数值，等于阈值不报警。短包或非有限浮点数显示
        —，过期或身份不符时隐藏 HUD。
      </p>
    </section>
  );
}
