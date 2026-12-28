import { describe, it, expect } from "vitest";
import { createOfficialV2Codec } from "../../protocol/protobuf/official-v2/createOfficialV2Codec";
import {
  applyLiveMessage,
  emptyTelemetry,
  DEFAULT_SIMULATOR,
  refereeClientId,
  localTrainingConfig,
  validSimulatorConfig,
} from "./liveTelemetry";
const config = { ...DEFAULT_SIMULATOR };
it("accepts the ten numeric 2027 launcher identities without inheriting ports or a referee source", () => {
  for (const id of [1, 3, 4, 6, 7, 101, 103, 104, 106, 107]) {
    const launch = localTrainingConfig(id)!;
    expect(launch).toMatchObject({
      season: 2027,
      source: "simulator",
      port: 3333,
      team: id > 100 ? "blue" : "red",
    });
    expect(refereeClientId(launch)).toBe(String(id));
    expect(validSimulatorConfig(launch)).toBe(true);
  }
  for (const id of [true, "3", null, 0, -1, 2, 5, 103.2, 203, NaN, { source: "referee" }])
    expect(localTrainingConfig(id)).toBeUndefined();
});
it("uses the connected robot identity for referee client IDs and rejects unsupported sources/ports", () => {
  expect(refereeClientId({ ...config, team: "red", robot: "hero" })).toBe("1");
  expect(refereeClientId({ ...config, team: "blue", robot: "sentry" })).toBe("107");
  expect(refereeClientId({ ...config, team: "blue", robot: "infantry3" })).toBe("105");
  expect(validSimulatorConfig({ ...config, source: "referee", port: 3333 })).toBe(true);
  expect(validSimulatorConfig({ ...config, source: "referee", port: 1883 })).toBe(false);
  expect(validSimulatorConfig({ ...config, source: "other" as "referee" })).toBe(false);
  expect(validSimulatorConfig({ ...config, source: undefined })).toBe(true);
});
describe("V2 wire codec and live projection", () => {
  const codec = createOfficialV2Codec();
  it("decodes independently written wire bytes including explicit zero presence", () => {
    expect(
      codec.decode("GameStatus", new Uint8Array([0x28, 4, 0x30, 60, 0x48, 0xff, 1, 0x50, 0xff, 1]))
    ).toEqual({ current_stage: 4, stage_countdown_sec: 60, game_result: 255, end_reason: 255 });
    expect(codec.decode("GameStatus", new Uint8Array([0x48, 0]))).toEqual({ game_result: 0 });
    expect(codec.decode("GameStatus", new Uint8Array())).toEqual({});
    expect(Array.from(codec.encode("SentryCtrlCommand", { command_id: 12 }))).toEqual([8, 12]);
  });
  it("rejects fabricated field names and malformed wire data", () => {
    expect(() => codec.encode("SentryCtrlCommand", { sentry_id: 1, command_type: 2 })).toThrow(
      "Unknown"
    );
    expect(() => codec.decode("GameStatus", new Uint8Array([255]))).toThrow();
  });
  it("does not clear economy when a GameStatus packet arrives", () => {
    let state = applyLiveMessage(
      emptyTelemetry(config),
      "GlobalLogisticsStatus",
      { remaining_economy: 250 },
      config,
      100
    );
    state = applyLiveMessage(
      state,
      "GameStatus",
      { current_stage: 4, game_result: 255 },
      config,
      200
    );
    expect(state.game.match.economy).toBe(250);
    expect(state.seen.economy).toBe(100);
    expect(state.seen.clock).toBeUndefined();
  });
  it("uses ally/enemy team context and the PDF five-robot ordering", () => {
    const blue = { ...config, team: "blue" as const };
    const state = applyLiveMessage(
      emptyTelemetry(blue),
      "GlobalUnitStatus",
      {
        base_health: 100,
        enemy_base_health: 200,
        robot_health: [1, 2, 3, 4, 7, 101, 102, 103, 104, 107],
      },
      blue,
      100
    );
    expect(state.game.match.blueBaseHp).toBe(100);
    expect(state.game.match.redBaseHp).toBe(200);
    expect(state.game.robots.sentry.hp).toBe(7);
    expect(state.seen["infantry3.hp"]).toBeUndefined();
  });
  it("uses connection/static context for ID-less dynamic messages", () => {
    let state = emptyTelemetry({ ...config, robot: "infantry1" });
    state = applyLiveMessage(
      state,
      "RobotDynamicStatus",
      { current_health: 0, current_heat: 20 },
      config,
      100
    );
    expect(state.game.robots.infantry1.hp).toBe(0);
    expect(state.seen["infantry1.hp"]).toBe(100);
    expect(state.seen["hero.hp"]).toBeUndefined();
    state = applyLiveMessage(
      state,
      "RobotStaticStatus",
      { robot_id: 7, max_health: 600 },
      config,
      200
    );
    state = applyLiveMessage(state, "RobotDynamicStatus", { current_health: 500 }, config, 300);
    expect(state.game.robots.sentry.hp).toBe(500);
    expect(state.game.robots.sentry.maxHp).toBe(600);
    expect(state.seen["sentry.heat"]).toBeUndefined();
  });
  it("does not route unknown/enemy IDs to hero and converts metres to preview coordinates", () => {
    let state = applyLiveMessage(
      emptyTelemetry(config),
      "RobotPosition",
      { robot_id: 999, x: 14, y: 7.5 },
      config,
      100
    );
    expect(Object.keys(state.seen)).toHaveLength(0);
    state = applyLiveMessage(
      state,
      "RobotPosition",
      { robot_id: 1, x: 14, y: 7.5, yaw: 90 },
      config,
      200
    );
    expect(state.game.robots.hero).toMatchObject({ x: 50, y: 50, yaw: 90 });
    expect(() => applyLiveMessage(state, "RobotPosition", { x: NaN }, config, 300)).toThrow();
  });
});
