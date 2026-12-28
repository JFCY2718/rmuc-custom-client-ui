import type { RobotId } from "../../state/game/gameState";
import type { SimulatorConfig } from "../../state/live/liveTelemetry";
import type { StationFrame } from "./stationModel";

export const BYTE_TYPES = ["u8", "i8", "u16", "i16", "u32", "i32", "f32"] as const;
export type ByteType = (typeof BYTE_TYPES)[number];
export type ByteField = {
  label: string;
  unit: string;
  offset: number;
  type: ByteType;
  endian: "le" | "be";
  scale: number;
  precision: number;
  bit?: number;
  alarm?: { min?: number; max?: number };
};
export type ByteLayout = { format: "rmuc-byte-layout/1"; fields: ByteField[] };
export const MAX_BYTE_LAYOUT_JSON = 8192;
export const BYTE_PACKET_TTL = 3000;
const widths: Record<ByteType, number> = { u8: 1, i8: 1, u16: 2, i16: 2, u32: 4, i32: 4, f32: 4 };
export const emptyByteLayout = (): ByteLayout => ({ format: "rmuc-byte-layout/1", fields: [] });
export const byteWidth = (type: ByteType) => widths[type];

function object(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
  )
    throw new Error("配置必须为普通 JSON 对象");
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => !allowed.includes(key)))
    throw new Error("配置包含未知字段");
  return record;
}
const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
function text(value: unknown, max: number, required: boolean): string {
  if (
    typeof value !== "string" ||
    value.length > max ||
    [...value].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) ||
    (required && !value.trim())
  )
    throw new Error(
      required ? "标签需为 1–16 字符，不能含控制字符" : "单位最多 8 字符，不能含控制字符"
    );
  return value;
}

/** No expression evaluation, implicit schema, coercion or inferred field values. */
export function parseByteLayout(input: unknown): ByteLayout {
  const root = object(input, ["format", "fields"]);
  if (root.format !== "rmuc-byte-layout/1" || !Array.isArray(root.fields) || root.fields.length > 4)
    throw new Error("请选择 rmuc-byte-layout/1 配置，最多 4 个字段");
  const fields = Array.from(root.fields).map((value): ByteField => {
    const field = object(value, [
      "label",
      "unit",
      "offset",
      "type",
      "endian",
      "scale",
      "precision",
      "bit",
      "alarm",
    ]);
    if (!BYTE_TYPES.includes(field.type as ByteType)) throw new Error("不支持的数据型别");
    const type = field.type as ByteType;
    if (
      !Number.isInteger(field.offset) ||
      (field.offset as number) < 0 ||
      (field.offset as number) + widths[type] > 300
    )
      throw new Error("偏移与字段长度必须在 0–299 字节内");
    if (field.endian !== "le" && field.endian !== "be") throw new Error("大小端需为 le 或 be");
    if (!finite(field.scale) || Math.abs(field.scale) > 1e9)
      throw new Error("倍率需为 ±1e9 范围内的有限数值");
    if (
      !Number.isInteger(field.precision) ||
      (field.precision as number) < 0 ||
      (field.precision as number) > 6
    )
      throw new Error("精度需为 0–6 位小数");
    const result: ByteField = {
      label: text(field.label, 16, true),
      unit: text(field.unit, 8, false),
      offset: field.offset as number,
      type,
      endian: field.endian,
      scale: field.scale,
      precision: field.precision as number,
    };
    if (Object.hasOwn(field, "bit")) {
      if (
        type === "f32" ||
        !Number.isInteger(field.bit) ||
        (field.bit as number) < 0 ||
        (field.bit as number) >= widths[type] * 8
      )
        throw new Error("位标记需位于整数型别有效位内（从 0 开始）");
      result.bit = field.bit as number;
    }
    if (Object.hasOwn(field, "alarm")) {
      const alarm = object(field.alarm, ["min", "max"]);
      if (
        !Object.keys(alarm).length ||
        Object.values(alarm).some((item) => !finite(item)) ||
        (finite(alarm.min) && finite(alarm.max) && alarm.min > alarm.max)
      )
        throw new Error("报警阈值需为有限数值，最小值不能大于最大值");
      result.alarm = { ...alarm } as ByteField["alarm"];
    }
    return result;
  });
  return { format: "rmuc-byte-layout/1", fields };
}
export function decodeByteLayout(json: string): ByteLayout {
  if (typeof json !== "string" || json.length > MAX_BYTE_LAYOUT_JSON)
    throw new Error("配置文件超过 8 KB");
  return parseByteLayout(JSON.parse(json));
}
export const serializeByteLayout = (layout: ByteLayout) =>
  JSON.stringify(parseByteLayout(layout), null, 2);

export function readByteFields(payload: Uint8Array, layout: ByteLayout) {
  const validated = parseByteLayout(layout);
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  return validated.fields.map((field) => {
    let value: number | undefined;
    if (field.offset + widths[field.type] <= payload.byteLength) {
      const at = field.offset,
        le = field.endian === "le";
      if (field.bit !== undefined) {
        const raw =
          widths[field.type] === 1
            ? view.getUint8(at)
            : widths[field.type] === 2
              ? view.getUint16(at, le)
              : view.getUint32(at, le);
        value = Math.floor(raw / 2 ** field.bit) % 2;
      } else
        switch (field.type) {
          case "u8":
            value = view.getUint8(at);
            break;
          case "i8":
            value = view.getInt8(at);
            break;
          case "u16":
            value = view.getUint16(at, le);
            break;
          case "i16":
            value = view.getInt16(at, le);
            break;
          case "u32":
            value = view.getUint32(at, le);
            break;
          case "i32":
            value = view.getInt32(at, le);
            break;
          case "f32":
            value = view.getFloat32(at, le);
            break;
        }
      value *= field.scale;
      if (!Number.isFinite(value)) value = undefined;
    }
    const alarm =
      value !== undefined &&
      ((field.alarm?.min !== undefined && value < field.alarm.min) ||
        (field.alarm?.max !== undefined && value > field.alarm.max));
    return {
      field,
      value,
      text: value === undefined ? "—" : value.toFixed(field.precision),
      alarm,
    };
  });
}

export function freshCustomBytes(
  frame: StationFrame,
  selectedRobot: RobotId = frame.config.robot
): Uint8Array | undefined {
  if (
    !frame.modern ||
    frame.config.season !== 2027 ||
    !frame.available ||
    frame.stale ||
    frame.source === "locked" ||
    selectedRobot !== frame.config.robot ||
    frame.raw.field?.identityMismatch !== undefined
  )
    return;
  const packet = frame.raw.field?.packets.CustomByteBlock;
  if (
    !packet ||
    !Number.isSafeInteger(packet.at) ||
    packet.at < 0 ||
    !Number.isFinite(frame.now) ||
    frame.now < packet.at ||
    frame.now - packet.at >= BYTE_PACKET_TTL
  )
    return;
  const value = packet.data.data;
  if (
    !ArrayBuffer.isView(value) ||
    Object.prototype.toString.call(value) !== "[object Uint8Array]" ||
    value.byteLength > 300
  )
    return;
  return new Uint8Array(value.buffer, value.byteOffset, value.byteLength).slice();
}

export function byteStorageKey(config: Pick<SimulatorConfig, "season" | "team" | "robot">) {
  return `rmuc.byte-layout/1/${config.season ?? 2026}/${config.team}/${config.robot}`;
}
export function loadByteLayout(
  storage: Pick<Storage, "getItem">,
  key: string
): { layout: ByteLayout; error?: string } {
  try {
    const json = storage.getItem(key);
    return { layout: json === null ? emptyByteLayout() : decodeByteLayout(json) };
  } catch {
    return {
      layout: emptyByteLayout(),
      error: "保存的字节布局不可用，当前未启用任何字段。请重新配置或导入。",
    };
  }
}
export function saveByteLayout(storage: Pick<Storage, "setItem">, key: string, layout: ByteLayout) {
  storage.setItem(key, serializeByteLayout(layout));
}
