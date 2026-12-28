import { describe, expect, it } from "vitest";
import protobuf from "protobufjs";
import schema from "./rmuc_2027.proto?raw";
import { createSeason27Codec, DOWNLINK_TOPICS, UPLINK_TOPICS } from "./wire";

const codec = createSeason27Codec();
const roundtrip = (topic: string, value: Record<string, unknown>) =>
  codec.decode(topic, codec.encode(topic, value));

describe("2027 V1.0.0 wire", () => {
  it("defines exactly 23 downlinks and 9 uplinks, all backed by independent messages", () => {
    expect(DOWNLINK_TOPICS).toHaveLength(23);
    expect(UPLINK_TOPICS).toHaveLength(9);
    for (const topic of [...DOWNLINK_TOPICS, ...UPLINK_TOPICS])
      expect(() => roundtrip(topic, {})).not.toThrow();
    expect(() => codec.encode("AirSupportStatusSync", {})).toThrow("Unknown 2027 topic");
  });

  it("preserves absent optional, explicit 0/false, original uppercase and bytes", () => {
    expect(roundtrip("GameStatus", {})).toEqual({});
    expect(roundtrip("GameStatus", { current_stage: 0, is_paused: false })).toEqual({
      current_stage: 0,
      is_paused: false,
    });
    expect(
      roundtrip("GlobalUnitStatus", { outpost_R_health: 0, outpost_B_status: 0, total_CP_ally: 0 })
    ).toMatchObject({ outpost_R_health: 0, outpost_B_status: 0, total_CP_ally: 0 });
    for (const topic of ["CustomControl", "CustomByteBlock"]) {
      const result = roundtrip(topic, { data: new Uint8Array([0, 128, 255]) });
      expect(result.data).toBeInstanceOf(Uint8Array);
      expect(result.data).toEqual(new Uint8Array([0, 128, 255]));
    }
    expect(
      roundtrip("MapClickCmd", { robot_id: new Uint8Array([101, 107, 0, 0, 0, 0, 0]) }).robot_id
    ).toBeInstanceOf(Uint8Array);
  });

  it("matches wire field numbers/types instead of relying on roundtrip alone", () => {
    expect([
      ...codec.encode("RobotDynamicStatus", {
        current_heat: 1.5,
        reserved: 0,
        current_buffer_energy: 80,
      }),
    ]).toEqual([0x15, 0, 0, 0xc0, 0x3f, 0x20, 0, 0x28, 80]);
    expect(
      codec.decode("GlobalUnitStatus", new Uint8Array([0x20, 10, 0x48, 20, 0x78, 30]))
    ).toMatchObject({ outpost_R_health: 10, outpost_B_health: 20, total_CP_ally: 30 });
    const bytes = codec.encode("KeyboardMouseControl", {
      mouse_x: -2,
      keyboard_value: 65535,
      mid_button_down: false,
    });
    expect(codec.decode("KeyboardMouseControl", bytes)).toEqual({
      mouse_x: -2,
      keyboard_value: 65535,
      mid_button_down: false,
    });
  });

  it("roundtrips every declared scalar and repeated field against protobufjs reflection", () => {
    const root = protobuf.parse(schema, { keepCase: true }).root;
    for (const topic of [...DOWNLINK_TOPICS, ...UPLINK_TOPICS]) {
      if (topic === "RadarInfoToClient") continue;
      const type = root.lookupType(`rmuc.season27.${topic}`);
      const value: Record<string, unknown> = {};
      for (const field of type.fieldsArray) {
        const scalar =
          field.type === "bool"
            ? false
            : field.type === "string"
              ? "1,101"
              : field.type === "bytes"
                ? new Uint8Array([0, 255])
                : field.type === "float"
                  ? 1.5
                  : 1;
        value[field.name] = field.repeated ? [scalar, scalar] : scalar;
      }
      expect(roundtrip(topic, value), topic).toEqual(value);
    }
  });

  it("keeps uint64 exact and rejects unsafe inputs, unknown fields, and truncated payloads", () => {
    expect(
      roundtrip("GlobalLogisticsStatus", { total_economy_obtained: "18446744073709551615" })
    ).toEqual({ total_economy_obtained: "18446744073709551615" });
    expect(() =>
      codec.encode("GlobalLogisticsStatus", { total_economy_obtained: Number.MAX_SAFE_INTEGER + 1 })
    ).toThrow();
    expect(() =>
      codec.encode("GlobalLogisticsStatus", { total_economy_obtained: "18446744073709551616" })
    ).toThrow();
    expect(() => codec.encode("GameStatus", { is_paused: "false" })).toThrow();
    expect(() => codec.encode("GlobalUnitStatus", { outpost_r_health: 10 })).toThrow(
      "unknown field"
    );
    expect(() => codec.decode("RobotDynamicStatus", new Uint8Array([0xff]))).toThrow();
  });

  it("supports radar nested, packed and unpacked forms without inventing coordinates", () => {
    const records = [
      { target_pos_x: 0, target_pos_y: 1200, is_high_light: 2 },
      { target_pos_x: 300, target_pos_y: 400, is_high_light: 0 },
    ];
    expect(roundtrip("RadarInfoToClient", { RadarSingleRobotInfo: records })).toEqual({
      RadarSingleRobotInfo: records,
    });
    const raw = [100, 200, 1, 300, 400, 2];
    expect(roundtrip("RadarInfoToClient", { RadarSingleRobotInfo: raw })).toEqual({
      RadarSingleRobotInfo: raw,
    });
    expect(codec.decode("RadarInfoToClient", new Uint8Array([8, 100, 8, 200, 1, 8, 1]))).toEqual({
      RadarSingleRobotInfo: [100, 200, 1],
    });
    expect(() => codec.decode("RadarInfoToClient", new Uint8Array([10, 255]))).toThrow();
  });
});
