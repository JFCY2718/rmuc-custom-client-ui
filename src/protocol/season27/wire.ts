import protobuf from "protobufjs";
import schema from "./rmuc_2027.proto?raw";

export const UPLINK_TOPICS = [
  "KeyboardMouseControl",
  "CustomControl",
  "MapClickCmd",
  "AssemblyCommand",
  "RobotPerformanceSelectionCommand",
  "CommonCommand",
  "RuneActivateCommand",
  "DartCommand",
  "SentryCtrlCommand",
] as const;
export const DOWNLINK_TOPICS = [
  "GameStatus",
  "GlobalUnitStatus",
  "GlobalLogisticsStatus",
  "GlobalSpecialMechanism",
  "Event",
  "RobotInjuryStat",
  "RobotRespawnStatus",
  "RobotStaticStatus",
  "RobotDynamicStatus",
  "RobotModuleStatus",
  "RobotPosition",
  "Buff",
  "PenaltyInfo",
  "RobotPathPlanInfo",
  "MapClickInfo",
  "RadarInfoToClient",
  "CustomByteBlock",
  "TechCoreMotionStateSync",
  "RobotPerformanceSelectionSync",
  "RuneStatusSync",
  "SentryStatusSync",
  "DartSelectTargetStatusSync",
  "SentryCtrlResult",
] as const;
export type UplinkTopic = (typeof UPLINK_TOPICS)[number];
export type DownlinkTopic = (typeof DOWNLINK_TOPICS)[number];

// uint64 values stay exact. Small values are numbers for convenient state projection.
function normalize(value: unknown): unknown {
  if (ArrayBuffer.isView(value))
    return new Uint8Array(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
  if (protobuf.util.Long && value instanceof protobuf.util.Long) {
    const decimal = String(value);
    const number = Number(decimal);
    return Number.isSafeInteger(number) ? number : decimal;
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]));
  return value;
}

export function createSeason27Codec() {
  const root = protobuf.parse(schema, { keepCase: true }).root;
  const topics = new Set<string>([...UPLINK_TOPICS, ...DOWNLINK_TOPICS]);
  function typeFor(topic: string) {
    if (!topics.has(topic)) throw new Error(`Unknown 2027 topic: ${topic}`);
    return root.lookupType(`rmuc.season27.${topic}`);
  }

  function validateNumbers(type: protobuf.Type, data: Record<string, unknown>) {
    for (const field of type.fieldsArray) {
      const value = data[field.name];
      if (value === undefined || value === null) continue;
      for (const item of field.repeated && Array.isArray(value) ? value : [value]) {
        if (field.type === "uint32" || field.type === "int32") {
          const min = field.type === "uint32" ? 0 : -0x80000000;
          const max = field.type === "uint32" ? 0xffffffff : 0x7fffffff;
          if (typeof item !== "number" || !Number.isInteger(item) || item < min || item > max)
            throw new Error(`${type.name}.${field.name}: integer out of range`);
        } else if (
          field.type === "float" &&
          (typeof item !== "number" ||
            !Number.isFinite(item) ||
            Math.abs(item) > 3.4028234663852886e38)
        )
          throw new Error(`${type.name}.${field.name}: invalid float`);
        else if (field.resolvedType instanceof protobuf.Type && item && typeof item === "object")
          validateNumbers(field.resolvedType, item as Record<string, unknown>);
      }
    }
  }

  // The PDF's radar declaration lacks a field number and contradicts its child
  // message. Nested field-1 records are supported alongside raw uint32 payloads.
  // Packed integers and messages share wire type 2, so inherently ambiguous bytes
  // are interpreted as nested ONLY when complete x/y/highlight records validate.
  // Numeric arrays remain raw; they are never guessed into map coordinates.
  function decodeRadar(payload: Uint8Array): Record<string, unknown> {
    const reader = protobuf.Reader.create(payload);
    const entries: Record<string, unknown>[] = [];
    const raw: number[] = [];
    let variant: "nested" | "raw" | undefined;
    while (reader.pos < reader.len) {
      const tag = reader.uint32();
      if (tag >>> 3 !== 1) {
        if (!(tag >>> 3)) throw new Error("Invalid radar field number");
        reader.skipType(tag & 7);
        continue;
      }
      if ((tag & 7) === 0) {
        if (variant === "nested") throw new Error("Mixed radar wire variants");
        variant = "raw";
        raw.push(reader.uint32());
      } else if ((tag & 7) === 2) {
        const bytes = reader.bytes();
        let record: Record<string, unknown> | undefined;
        try {
          const child = protobuf.Reader.create(bytes);
          const fields: Record<string, unknown> = {};
          const names = ["", "target_pos_x", "target_pos_y", "is_high_light"];
          while (child.pos < child.len) {
            const field = child.uint32();
            if ((field & 7) !== 0 || field >>> 3 < 1 || field >>> 3 > 3)
              throw new Error("Not a radar record");
            fields[names[field >>> 3]] = child.uint32();
          }
          if (
            Object.hasOwn(fields, "target_pos_x") &&
            Object.hasOwn(fields, "target_pos_y") &&
            typeof fields.is_high_light === "number" &&
            fields.is_high_light <= 2
          )
            record = fields;
        } catch {
          /* Try the PDF's stated repeated uint32 variant below. */
        }
        if (record) {
          if (variant === "raw") throw new Error("Mixed radar wire variants");
          variant = "nested";
          entries.push(record);
        } else {
          if (variant === "nested") throw new Error("Incomplete or mixed radar record");
          variant = "raw";
          const packed = protobuf.Reader.create(bytes);
          while (packed.pos < packed.len) raw.push(packed.uint32());
        }
      } else throw new Error("Invalid radar wire type");
    }
    return { RadarSingleRobotInfo: variant === "nested" ? entries : raw };
  }

  return {
    decode(topic: string, payload: Uint8Array): Record<string, unknown> {
      const type = typeFor(topic);
      if (topic === "RadarInfoToClient") return decodeRadar(payload);
      // toObject without defaults/oneofs preserves optional presence and field case.
      return normalize(type.toObject(type.decode(payload), { defaults: false })) as Record<
        string,
        unknown
      >;
    },
    encode(topic: string, data: Record<string, unknown>): Uint8Array {
      const type = typeFor(topic);
      type.resolveAll();
      validateNumbers(type, data);
      // Reject typos and invalid types before fromObject's permissive coercion.
      for (const key of Object.keys(data))
        if (!type.fields[key]) throw new Error(`${topic}: unknown field ${key}`);
      if (
        topic === "RadarInfoToClient" &&
        Array.isArray(data.RadarSingleRobotInfo) &&
        data.RadarSingleRobotInfo.every((item) => typeof item === "number")
      ) {
        const writer = protobuf.Writer.create();
        const numbers = data.RadarSingleRobotInfo as number[];
        if (numbers.some((value) => !Number.isInteger(value) || value < 0 || value > 0xffffffff))
          throw new Error("Radar uint32 out of range");
        if (numbers.length) {
          writer.uint32(10).fork();
          for (const value of numbers) writer.uint32(value);
          writer.ldelim();
        }
        return writer.finish();
      }
      const converted = { ...data };
      // Accept exact decimal strings for uint64, but never unsafe JS numbers.
      for (const field of type.fieldsArray) {
        const value = converted[field.name];
        if (field.type === "uint64" && value !== undefined) {
          if (
            (typeof value === "number" && (!Number.isSafeInteger(value) || value < 0)) ||
            (typeof value === "string" &&
              (!/^\d+$/.test(value) || BigInt(value) > 0xffffffffffffffffn))
          )
            throw new Error(`${topic}.${field.name}: invalid uint64`);
          if (typeof value === "string")
            converted[field.name] = (
              type.fromObject({ [field.name]: value }) as unknown as Record<string, unknown>
            )[field.name];
        }
      }
      const error = type.verify(converted);
      if (error) throw new Error(`${topic}: ${error}`);
      return type.encode(type.create(converted)).finish();
    },
  };
}
