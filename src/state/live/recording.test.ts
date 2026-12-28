import { describe, expect, it } from "vitest";
import { createOfficialV2Codec } from "../../protocol/protobuf/official-v2/createOfficialV2Codec";
import type { DownlinkTopic } from "../../protocol/season27/wire";
import { DEFAULT_SIMULATOR, TERMINAL_2027, emptyTelemetry } from "./liveTelemetry";
import { TelemetryRecorder, applyPacket, cleanConfig, codec27, prepareReplay } from "./recording";

const config = { ...TERMINAL_2027 };
const base64 = (payload: Uint8Array) => btoa(String.fromCharCode(...payload));
const entry = (at: number, topic: DownlinkTopic, data: Record<string, unknown>) => [
  at,
  topic,
  base64(codec27.encode(topic, data)),
];
const tape = (entries: unknown[], settings = config) => ({
  format: "rmuc-telemetry/1",
  config: { ...settings },
  entries,
});

describe("recording and replay correctness", () => {
  it("persists explicitly selected ten-slot radar and refuses unknown orders", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      target_pos_x: (i + 1) * 100,
      target_pos_y: 200,
      is_high_light: 1,
    }));
    const log = tape([entry(100, "RadarInfoToClient", { RadarSingleRobotInfo: rows })], {
      ...config,
      radarSlots: 10,
    });
    expect(prepareReplay(log).frame(0).field?.enemies.sentry?.position?.x).toBeCloseTo(500 / 28);
    expect(prepareReplay(log).config.radarSlots).toBe(10);
    expect(() => prepareReplay({ ...log, config: { ...config, radarSlots: 9 } })).toThrow();
    expect(prepareReplay({ ...log, config }).frame(0).field?.radarUnsupported).toBe(true);
  });
  it("uses the season-specific wire format and refuses uplink or oversized telemetry", () => {
    const payload = codec27.encode("RobotDynamicStatus", {
      current_heat: 1.5,
      current_buffer_energy: 0,
      current_health: 0,
    });
    const { decoded, next } = applyPacket(
      emptyTelemetry(config),
      config,
      "RobotDynamicStatus",
      payload,
      100
    );
    expect(decoded).toEqual({ current_heat: 1.5, current_buffer_energy: 0, current_health: 0 });
    expect(next.game.robots.infantry1).toMatchObject({ heat: 1.5, energy: 0, hp: 0 });
    expect(() =>
      applyPacket(next, config, "SentryCtrlCommand" as DownlinkTopic, new Uint8Array(), 101)
    ).toThrow();
    expect(() => applyPacket(next, config, "GameStatus", new Uint8Array(16385), 101)).toThrow();
    expect(() =>
      applyPacket(next, config, "RobotDynamicStatus", new Uint8Array([255]), 101)
    ).toThrow();
  });

  it("splits trend lines across consecutive rounds even with sparse intermediate packets", () => {
    const replay = prepareReplay(
      tape([
        entry(0, "GameStatus", { current_round: 1 }),
        entry(0, "RobotDynamicStatus", { current_health: 0 }),
        entry(1000, "GameStatus", { current_stage: 5 }),
        entry(1400, "GameStatus", { current_round: 2 }),
        entry(1400, "RobotDynamicStatus", { current_health: 200 }),
        entry(2000, "GameStatus", { current_round: 2 }),
      ])
    );
    expect(replay.samples.map((s) => [s.time, s.segment, s.robots.infantry1?.hp])).toEqual([
      [0, 0, 0],
      [1000, 0, 0],
      [2000, 1, 200],
    ]);
    expect(replay.frame(1400).field?.roundId).toEqual(2);
  });

  it("preserves backward compatibility for exported 2026 configurations without a season", () => {
    const old = createOfficialV2Codec();
    const encoded = base64(
      old.encode("RobotDynamicStatus", {
        current_health: 0,
        current_heat: 1,
        current_chassis_energy: 40,
      })
    );
    const replay = prepareReplay(
      tape([[100, "RobotDynamicStatus", encoded]], { ...DEFAULT_SIMULATOR })
    );
    expect(replay.config.season).toBe(2026);
    expect(replay.frame(0).game.robots.hero).toMatchObject({ hp: 0, heat: 1, chassisEnergy: 40 });
    expect(() => prepareReplay(tape([[100, "AirSupportStatusSync", ""]]))).toThrow();
  });

  it("snapshots omit unrelated configuration and do not expose mutable internal tuple references", () => {
    const settings = { ...config, secret: "do-not-export" };
    expect(cleanConfig(settings)).not.toHaveProperty("secret");
    const recorder = new TelemetryRecorder(settings);
    expect(recorder.snapshot()).toBeNull();
    recorder.append(
      100,
      "RobotDynamicStatus",
      codec27.encode("RobotDynamicStatus", { current_health: 12 })
    );
    const first = recorder.snapshot()!;
    first.entries[0][0] = 999;
    first.entries[0][2] = "broken";
    first.config.robot = "sentry";
    expect(recorder.snapshot()!.entries[0][0]).toBe(100);
    expect(recorder.snapshot()!.entries[0][2]).not.toBe("broken");
    expect(recorder.snapshot()!.config.robot).toBe("infantry1");
  });

  it("keeps recorder times monotonic and evicts records outside the ten minute window", () => {
    const recorder = new TelemetryRecorder(config);
    recorder.append(100, "GameStatus");
    recorder.append(50, "RobotDynamicStatus");
    expect(recorder.snapshot()!.entries.map(([at]) => at)).toEqual([100, 100]);
    recorder.append(600100, "GameStatus");
    expect(recorder.snapshot()!.entries).toHaveLength(3);
    recorder.append(600101, "GameStatus");
    expect(recorder.snapshot()!.entries.map(([at]) => at)).toEqual([600100, 600101]);
  });

  it("cannot erase the last playable snapshot with a late or duplicate disconnect", () => {
    const recorder = new TelemetryRecorder(config);
    recorder.append(100, "disconnect");
    expect(recorder.snapshot()).toBeNull();
    recorder.append(
      10000,
      "RobotDynamicStatus",
      codec27.encode("RobotDynamicStatus", { current_health: 180 })
    );
    recorder.append(12000, "GameStatus");
    const previous = recorder.snapshot();
    recorder.append(612001, "disconnect");
    expect(recorder.snapshot()).toEqual(previous);
    expect(prepareReplay(recorder.snapshot()).frame(0).game.robots.infantry1.hp).toBe(180);
    recorder.append(612002, "GameStatus");
    recorder.append(612003, "disconnect");
    recorder.append(1212004, "disconnect");
    expect(recorder.snapshot()!.entries).toEqual([
      [612002, "GameStatus", ""],
      [612003, "disconnect", ""],
    ]);
    expect(prepareReplay(recorder.snapshot()).frame(1).game.link.mqtt).toBe("offline");
  });

  it("carries a rejected ID across a window cut without inventing raw packets or stale telemetry", () => {
    const recorder = new TelemetryRecorder(config);
    const id = (robot_id: number) => codec27.encode("RobotStaticStatus", { robot_id });
    const hp = (current_health: number) => codec27.encode("RobotDynamicStatus", { current_health });
    recorder.append(0, "RobotStaticStatus", id(103));
    recorder.append(10, "RobotDynamicStatus", hp(180));
    recorder.append(600010, "RobotDynamicStatus", hp(135));
    const exported = JSON.parse(JSON.stringify(recorder.snapshot()));
    expect(exported.initialIdentityMismatch).toBe(103);
    expect(exported.entries.map(([t]: [number]) => t)).toEqual([10, 600010]);
    const run = prepareReplay(exported);
    expect(run.recording).toEqual(exported);
    for (const t of [0, 600000]) {
      expect(run.frame(t).field?.identityMismatch).toBe(103);
      expect(run.frame(t).seen).toEqual({});
      expect(run.frame(t).field?.packets.RobotStaticStatus).toBeUndefined();
    }
    expect(run.samples.every((s) => !s.robots.infantry1)).toBe(true);
    recorder.append(600011, "RobotStaticStatus", id(3));
    recorder.append(600012, "RobotDynamicStatus", hp(150));
    const restored = prepareReplay(recorder.snapshot());
    expect(restored.frame(0).field?.identityMismatch).toBe(103);
    expect(restored.frame(2).field?.identityMismatch).toBeUndefined();
    expect(restored.frame(2).game.robots.infantry1.hp).toBe(150);
    recorder.append(1200012, "GameStatus");
    expect(recorder.snapshot()).not.toHaveProperty("initialIdentityMismatch");
    expect(prepareReplay(recorder.snapshot()).frame(0).seen["infantry1.hp"]).toBe(600012);
  });

  it("forgets an old mismatch when reconnecting after a disconnect outside the tape window", () => {
    const recorder = new TelemetryRecorder(config);
    recorder.append(0, "RobotStaticStatus", codec27.encode("RobotStaticStatus", { robot_id: 103 }));
    recorder.append(600001, "disconnect");
    expect(prepareReplay(recorder.snapshot()).frame(0).field?.identityMismatch).toBe(103);
    recorder.append(
      600100,
      "RobotDynamicStatus",
      codec27.encode("RobotDynamicStatus", { current_health: 172 })
    );
    const resumed = prepareReplay(recorder.snapshot());
    expect(resumed.frame(0).field?.identityMismatch).toBeUndefined();
    expect(resumed.frame(0).seen["infantry1.hp"]).toBe(600100);
  });

  it("clears the preceding mismatched identity on disconnect and validates optional identity metadata", () => {
    const recorder = new TelemetryRecorder(config);
    recorder.append(0, "RobotStaticStatus", codec27.encode("RobotStaticStatus", { robot_id: 0 }));
    recorder.append(1, "disconnect");
    recorder.append(2, "GameStatus");
    recorder.append(600002, "GameStatus");
    expect(recorder.snapshot()).not.toHaveProperty("initialIdentityMismatch");
    const data = recorder.snapshot()!;
    for (const mismatch of [null, 3, -1, 103.5, "103", 0x100000000])
      expect(() => prepareReplay({ ...data, initialIdentityMismatch: mismatch })).toThrow(/身份/);
    expect(() =>
      prepareReplay({ ...data, config: DEFAULT_SIMULATOR, initialIdentityMismatch: 103 })
    ).toThrow(/身份/);
  });

  it("rejects invalid recorder input before mutating a previously valid capture", () => {
    const recorder = new TelemetryRecorder(config);
    recorder.append(100, "GameStatus");
    for (const at of [NaN, Infinity, -1, 0.5, 8640000000000001])
      expect(() => recorder.append(at, "GameStatus")).toThrow();
    expect(() => recorder.append(200, "KeyboardMouseControl" as DownlinkTopic)).toThrow();
    expect(() => recorder.append(200, "GameStatus", new Uint8Array(16385))).toThrow();
    expect(() => recorder.append(200, "disconnect", new Uint8Array([0]))).toThrow();
    expect(recorder.snapshot()!.entries).toHaveLength(1);
    expect(() => new TelemetryRecorder({ ...config, robot: "engineer" })).toThrow();
  });

  it("bounds base64 memory and keeps the newest messages within its budget", () => {
    const recorder = new TelemetryRecorder(config);
    const payload = new Uint8Array(16384);
    for (let i = 0; i < 600; i++) recorder.append(i, "GameStatus", payload);
    const entries = recorder.snapshot()!.entries;
    expect(entries.reduce((size, record) => size + record[2].length, 0)).toBeLessThanOrEqual(
      12 * 1024 * 1024
    );
    expect(entries.at(-1)?.[0]).toBe(599);
    expect(entries[0][0]).toBeGreaterThan(0);
  });

  it("seeks consistently at packet, checkpoint, duplicate-time and end boundaries", () => {
    const replay = prepareReplay(
      tape([
        entry(1000, "RobotDynamicStatus", { current_health: 10 }),
        entry(1000, "RobotDynamicStatus", { current_health: 20 }),
        entry(2999, "RobotDynamicStatus", { current_health: 30 }),
        entry(3000, "RobotDynamicStatus", { current_health: 40 }),
        entry(3000, "GlobalLogisticsStatus", { remaining_economy: 0 }),
        entry(5000, "RobotDynamicStatus", { current_health: 50 }),
      ])
    );
    expect(replay.start).toBe(1000);
    expect(replay.duration).toBe(4000);
    for (const [offset, health] of [
      [-1, 20],
      [0, 20],
      [1998, 20],
      [1999, 30],
      [2000, 40],
      [4000, 50],
      [99999, 50],
    ])
      expect(replay.frame(offset).game.robots.infantry1.hp, `offset ${offset}`).toBe(health);
    expect(replay.frame(NaN).game.robots.infantry1.hp).toBe(20);
    expect(replay.frame(2000).seen.economy).toBe(3000);
  });

  it("resets freshness, identity, and positions at disconnect and permits deterministic backwards seeking", () => {
    const replay = prepareReplay(
      tape([
        entry(1000, "RobotDynamicStatus", { current_health: 100 }),
        entry(1100, "RobotPosition", { x: 1, y: 1 }),
        [2000, "disconnect", ""],
        entry(3000, "GlobalLogisticsStatus", { remaining_economy: 50 }),
      ])
    );
    expect(replay.frame(0).seen["infantry1.hp"]).toBe(1000);
    const disconnected = replay.frame(1000);
    expect(disconnected.seen).toEqual({});
    expect(disconnected.field).toBeUndefined();
    expect(disconnected.game.link.mqtt).toBe("offline");
    const connected = replay.frame(2000);
    expect(connected.game.link.mqtt).toBe("online");
    expect(connected.seen["infantry1.position"]).toBeUndefined();
    expect(connected.seen.economy).toBe(3000);
    expect(replay.frame(0).game.robots.infantry1.hp).toBe(100);
  });

  it("does not let callers mutate cached replay frames, event objects, or retained input tuples", () => {
    const input = tape([
      entry(1000, "Event", { event_id: 10 }),
      entry(3000, "RobotDynamicStatus", { current_health: 5 }),
    ]);
    const replay = prepareReplay(input);
    (input.entries[0] as unknown[])[0] = 9999;
    input.config.robot = "sentry";
    replay.config.robot = "hero";
    const frame = replay.frame(0);
    frame.game.events[0].text = "mutated";
    frame.game.robots.infantry1.hp = 999;
    replay.events[0].text = "also mutated";
    expect(replay.frame(0).game.events[0].text).toBe("对方飞镖闸门开启");
    expect(replay.frame(2000).game.robots.infantry1.hp).toBe(5);
    expect(replay.recording.entries[0][0]).toBe(1000);
    expect(replay.recording.config.robot).toBe("infantry1");
  });

  it("rejects malformed import structure, invalid configuration, timestamps, direction and payloads", () => {
    const valid = entry(1000, "GameStatus", {});
    const invalid: unknown[] = [
      null,
      {},
      { ...tape([valid]), format: "other" },
      tape([]),
      tape(new Array(60001)),
      tape([valid], { ...config, team: "other" as "red" }),
      tape([valid], { ...config, robot: "engineer" }),
      tape([valid], { ...config, source: "referee", port: 1883 }),
      tape([[NaN, "GameStatus", ""]]),
      tape([[-1, "GameStatus", ""]]),
      tape([[1.5, "GameStatus", ""]]),
      tape([[8640000000000001, "GameStatus", ""]]),
      tape([
        [1001, "GameStatus", ""],
        [1000, "GameStatus", ""],
      ]),
      tape([
        [0, "GameStatus", ""],
        [600001, "GameStatus", ""],
      ]),
      tape([[1000, "SentryCtrlCommand", ""]]),
      tape([[1000, "unknown", ""]]),
      tape([[1000, "disconnect", "AA=="]]),
      tape([[1000, "disconnect", ""]]),
      tape([[1000, "GameStatus", "???"]]),
      tape([[1000, "GameStatus", "/w=="]]),
      tape([[1000, "GameStatus", base64(new Uint8Array(16385))]]),
      tape([[1000, "GameStatus"]]),
      tape([entry(1000, "GlobalUnitStatus", { robot_health: [1, 2, 3] })]),
    ];
    for (let i = 0; i < invalid.length; i++)
      expect(() => prepareReplay(invalid[i]), `invalid case ${i}`).toThrow();
  });

  it("retains blue identity and zero values on a recorder-to-import roundtrip", () => {
    const blue = { ...config, team: "blue" as const };
    const recorder = new TelemetryRecorder(blue);
    recorder.append(
      0,
      "RobotStaticStatus",
      codec27.encode("RobotStaticStatus", { robot_id: 103, max_health: 225 })
    );
    recorder.append(
      0,
      "RobotDynamicStatus",
      codec27.encode("RobotDynamicStatus", { current_health: 0, current_heat: 0 })
    );
    const replay = prepareReplay(JSON.parse(JSON.stringify(recorder.snapshot())));
    expect(replay.duration).toBe(0);
    expect(replay.config.team).toBe("blue");
    expect(replay.frame(0).field?.identityMismatch).toBeUndefined();
    expect(replay.frame(0).game.robots.infantry1.hp).toBe(0);
    expect(replay.frame(0).seen["infantry1.hp"]).toBe(0);
  });
});
