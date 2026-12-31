import { describe, expect, it } from "vitest";
import {
  TERMINAL_2027,
  emptyTelemetry,
  type LiveTelemetry,
  type SimulatorConfig,
} from "./liveTelemetry";
import {
  applySeason27Message,
  describeEvent,
  fieldPacket,
  numeric,
  positionOf,
  routePoints,
} from "./season27Telemetry";
import type { DownlinkTopic } from "../../protocol/season27/wire";
import { freshCustomBytes } from "../../pages/OperatorStation/byteLayout";
import { asFrame } from "../../pages/OperatorStation/stationModel";
import { codec27, prepareReplay } from "./recording";

const config = { ...TERMINAL_2027 };
const blue = { ...config, team: "blue" as const };
const push = (
  state: LiveTelemetry,
  topic: DownlinkTopic,
  data: Record<string, unknown>,
  at = 100,
  settings: SimulatorConfig = config
) => applySeason27Message(state, topic, data, settings, at);
const radar = () =>
  Array.from({ length: 8 }, (_, i) => ({
    target_pos_x: 100 + i * 100,
    target_pos_y: 200 + i * 100,
    is_high_light: 1,
  }));

describe("2027 projection correctness", () => {
  it("stamps an event with the remaining time only while the match clock is running", () => {
    const at = (stage: number, seconds: number, wait: number) => {
      const data = { current_stage: stage, current_round: 1, stage_countdown_sec: seconds };
      const state = push(emptyTelemetry(config), "GameStatus", data);
      return push(state, "Event", { event_id: 11 }, 100 + wait).game.events[0];
    };
    expect(at(4, 231, 400)).toMatchObject({ timestamp: 500, clock: 231 });
    expect(at(4, 231, 1500).clock).toBeUndefined();
    expect(at(1, 90, 400).clock).toBeUndefined();
  });
  it("maps blue ally/enemy bases and eight ground HP values while keeping fixed R/B outposts", () => {
    const state = push(
      emptyTelemetry(blue),
      "GlobalUnitStatus",
      {
        base_health: 0,
        enemy_base_health: 9000,
        outpost_R_health: 100,
        outpost_B_health: 200,
        robot_health: [0, 13, 14, 17, 101, 103, 104, 107],
      },
      100,
      blue
    );
    expect(state.game.match).toMatchObject({
      blueBaseHp: 0,
      redBaseHp: 9000,
      redOutpostHp: 100,
      blueOutpostHp: 200,
    });
    expect([
      state.game.robots.hero.hp,
      state.game.robots.infantry1.hp,
      state.game.robots.infantry2.hp,
      state.game.robots.sentry.hp,
    ]).toEqual([0, 13, 14, 17]);
    expect(state.field?.enemies.sentry?.hp).toBe(107);
    expect(state.seen["engineer.hp"]).toBeUndefined();
    expect(state.seen["aerial.hp"]).toBeUndefined();
  });

  it("keeps optional absence distinct from zero and leaves unrelated state intact", () => {
    let state = push(emptyTelemetry(config), "RobotDynamicStatus", {
      current_health: 100,
      current_heat: 12,
      remaining_ammo: 30,
      current_buffer_energy: 40,
    });
    state = push(
      state,
      "RobotDynamicStatus",
      { current_health: 0, current_heat: 0, remaining_ammo: 0, current_buffer_energy: 0 },
      200
    );
    expect(state.game.robots.infantry1).toMatchObject({ hp: 0, heat: 0, ammo: 0, energy: 0 });
    const absent = push(state, "RobotDynamicStatus", {}, 300);
    expect(absent.game.robots.infantry1).toEqual(state.game.robots.infantry1);
    expect(absent.seen["infantry1.hp"]).toBe(200);
    state = push(state, "GlobalLogisticsStatus", { remaining_economy: 0 }, 300);
    state = push(
      state,
      "GameStatus",
      { current_stage: 0, stage_countdown_sec: 0, is_paused: false },
      400
    );
    expect(state.game.match.economy).toBe(0);
    expect(state.game.match.remainingSeconds).toBe(0);
    expect(fieldPacket(state, "GameStatus", 400)?.is_paused).toBe(false);
  });

  it("rejects wrong static identity, hides foreign details, and recovers only after matching identity", () => {
    let state = push(
      emptyTelemetry(blue),
      "RobotStaticStatus",
      { robot_id: 103, max_health: 225 },
      100,
      blue
    );
    state = push(state, "RobotDynamicStatus", { current_health: 200 }, 110, blue);
    state = push(state, "RobotStaticStatus", { robot_id: 3, max_health: 999 }, 120, blue);
    expect(state.field?.identityMismatch).toBe(3);
    expect(state.seen["infantry1.hp"]).toBeUndefined();
    expect(fieldPacket(state, "RobotStaticStatus", 120)).toBeUndefined();
    state = push(state, "RobotDynamicStatus", { current_health: 999 }, 130, blue);
    state = push(state, "RobotModuleStatus", { armor: 1 }, 140, blue);
    expect(fieldPacket(state, "RobotDynamicStatus", 140)).toBeUndefined();
    expect(fieldPacket(state, "RobotModuleStatus", 140)).toBeUndefined();
    expect(state.game.robots.infantry1.hp).toBe(200);
    state = push(state, "RobotStaticStatus", {}, 150, blue);
    expect(state.field?.identityMismatch).toBe(3);
    state = push(state, "RobotStaticStatus", { robot_id: 103, max_health: 225 }, 160, blue);
    state = push(state, "RobotDynamicStatus", { current_health: 0 }, 170, blue);
    expect(state.field?.identityMismatch).toBeUndefined();
    expect(state.game.robots.infantry1.hp).toBe(0);
    expect(state.currentRobot).toBe("infantry1");
  });

  it.each([4, 103])(
    "quarantines all derived values from ID %i while preserving raw diagnostics",
    (id) => {
      let state = push(emptyTelemetry(config), "RobotStaticStatus", { robot_id: 3 }, 10);
      const send = (t: number, topic: DownlinkTopic, data: Record<string, unknown>) => {
        state = push(state, topic, data, t);
      };
      send(20, "GameStatus", { current_round: 1, current_stage: 4 });
      send(30, "GlobalLogisticsStatus", { remaining_economy: 200 });
      send(40, "Buff", { robot_id: 3, buff_type: 1, buff_level: 25 });
      send(50, "Event", { event_id: 11 });
      send(60, "CustomByteBlock", { data: new Uint8Array([1]) });
      const before = asFrame(state, config, 60, "live");
      expect(freshCustomBytes(before)).toEqual(new Uint8Array([1]));
      expect(before.economy).toBe(200);
      send(1000, "RobotStaticStatus", { robot_id: id });
      send(1040, "CustomByteBlock", { data: new Uint8Array([111, 222]) });
      send(1050, "GlobalUnitStatus", {
        robot_health: [25, 30, 45, 60, 70, 80, 90, 100],
        base_health: 100,
        enemy_base_health: 9900,
      });
      send(1060, "Event", { event_id: 11 });
      send(1070, "GameStatus", { current_round: 2, current_stage: 4, stage_countdown_sec: 410 });
      send(1080, "RobotStaticStatus", { max_health: 500 });
      send(1090, "GlobalLogisticsStatus", { remaining_economy: 100 });
      send(1100, "RobotPosition", { robot_id: 3, x: 14, y: 7.5, yaw: 60 });
      send(1110, "RadarInfoToClient", { RadarSingleRobotInfo: radar() });
      send(1120, "Buff", { robot_id: 3, buff_type: 1, buff_level: 50 });
      send(1130, "SentryStatusSync", { posture_id: 2 });
      send(1140, "MapClickInfo", { type: 1, mode: 1, map_x: 10, map_y: 6 });
      send(1150, "RobotDynamicStatus", { current_heat: 80, remaining_ammo: 50 });
      expect(state.field?.identityMismatch).toBe(id);
      expect(state.field?.packets.GlobalUnitStatus?.data.base_health).toBe(100);
      expect(state.field?.packets.CustomByteBlock?.data.data).toEqual(new Uint8Array([111, 222]));
      expect(state.seen).toEqual({});
      expect(state.field?.buffs).toEqual({});
      expect(state.field?.enemies).toEqual({});
      expect(push(state, "RobotStaticStatus", { robot_id: 3 }, 990)).toBe(state);
      expect(() => push(state, "GlobalUnitStatus", { robot_health: [0] }, 1160)).toThrow();
      const during = asFrame(state, config, 1150, "live");
      send(2000, "RobotStaticStatus", { robot_id: 3, max_health: 200 });
      const after = asFrame(state, config, 2000, "live");
      for (const f of [during, after]) {
        expect(freshCustomBytes(f)).toBeUndefined();
        expect(f.events).toEqual([]);
        expect(f.economy).toBeUndefined();
        expect(f.red.base).toBeUndefined();
        expect(f.blue.base).toBeUndefined();
        expect(f.clock).toBeUndefined();
        expect(f.sentry).toBeUndefined();
        expect(f.serverMark).toBeUndefined();
        for (const u of f.units) {
          expect(u.hp).toBeUndefined();
          expect(u.enemyHp).toBeUndefined();
          expect(u.position).toBeUndefined();
          expect(u.target).toBeUndefined();
          expect(u.heat).toBeUndefined();
          expect(u.ammo).toBeUndefined();
        }
      }
      expect(state.field?.identityMismatch).toBeUndefined();
      expect(after.units.find((u) => u.id === config.robot)?.maxHp).toBe(200);
      expect(push(state, "CustomByteBlock", { data: new Uint8Array([99]) }, 1999)).toBe(state);
      expect(push(state, "Event", { event_id: 11 }, 1999)).toBe(state);
      send(2000, "CustomByteBlock", { data: new Uint8Array([0]) });
      expect(freshCustomBytes(asFrame(state, config, 2000, "live"))).toEqual(new Uint8Array([0]));
      expect(before.raw.field?.buffs.infantry1?.[1]?.data.buff_level).toBe(25);
      expect(before.events).toHaveLength(1);
    }
  );

  it("replays identity quarantine across checkpoints, sparse status and a round boundary", () => {
    const entry = (at: number, topic: DownlinkTopic, data: Record<string, unknown>) => [
      at,
      topic,
      btoa(String.fromCharCode(...codec27.encode(topic, data))),
    ];
    const tape = {
      format: "rmuc-telemetry/1",
      config,
      entries: [
        entry(0, "GameStatus", { current_round: 1 }),
        entry(50, "RobotStaticStatus", { robot_id: 103 }),
        entry(100, "RobotDynamicStatus", { current_health: 300 }),
        entry(110, "Event", { event_id: 11 }),
        entry(120, "GlobalLogisticsStatus", { remaining_economy: 500 }),
        entry(130, "CustomByteBlock", { data: new Uint8Array([11]) }),
        entry(2000, "GameStatus", { current_round: 2 }),
        entry(2200, "RobotStaticStatus", { max_health: 300 }),
        entry(2300, "RobotStaticStatus", { robot_id: 3 }),
        entry(2400, "RobotDynamicStatus", { current_health: 67 }),
        entry(2500, "Event", { event_id: 10 }),
      ],
    };
    const replay = prepareReplay(tape);
    expect(replay.frame(2200).field?.identityMismatch).toBe(103);
    expect(replay.frame(2300).seen["infantry1.hp"]).toBeUndefined();
    expect(freshCustomBytes(asFrame(replay.frame(2300), config, 2300, "replay"))).toBeUndefined();
    expect(replay.frame(2500).game.robots.infantry1.hp).toBe(67);
    expect(replay.events.map((e) => e.text)).toEqual(["对方飞镖闸门开启"]);
    expect(
      replay.samples.some((s) => s.economy !== undefined || s.robots.infantry1?.hp === 300)
    ).toBe(false);
    expect(replay.frame(1000).field?.identityMismatch).toBe(103);
  });

  it("handles blue commander 106 without assigning a ground slot or following another static robot", () => {
    const commander = { ...blue, robot: "aerial" as const };
    let state = push(
      emptyTelemetry(commander),
      "RobotStaticStatus",
      { robot_id: 106, max_health: 400 },
      100,
      commander
    );
    state = push(state, "RobotDynamicStatus", { current_health: 0 }, 200, commander);
    expect(state.game.robots.aerial.hp).toBe(0);
    expect(state.seen["infantry1.hp"]).toBeUndefined();
    state = push(state, "RobotPosition", { robot_id: 107, x: 14, y: 7.5, yaw: 0 }, 300, commander);
    expect(state.game.robots.sentry).toMatchObject({ x: 50, y: 50, yaw: 0 });
    expect(state.currentRobot).toBe("aerial");
    const wrongSide = push(state, "RobotPosition", { robot_id: 7, x: 1, y: 1 }, 400, commander);
    expect(wrongSide.seen["sentry.position"]).toBe(300);
  });

  it("expires topic packets exactly at TTL and rejects a future packet as fresh", () => {
    const state = push(emptyTelemetry(config), "RuneStatusSync", { rune_status: 3 }, 1000);
    expect(fieldPacket(state, "RuneStatusSync", 1000)).toEqual({ rune_status: 3 });
    expect(fieldPacket(state, "RuneStatusSync", 3999)).toBeDefined();
    expect(fieldPacket(state, "RuneStatusSync", 4000)).toBeUndefined();
    expect(fieldPacket(state, "RuneStatusSync", 999)).toBeUndefined();
    expect(fieldPacket(state, "RuneStatusSync", NaN)).toBeUndefined();
  });

  it("ignores same-topic old packets and cannot reset a newer round with an old GameStatus", () => {
    let state = push(
      emptyTelemetry(config),
      "GameStatus",
      { current_round: 2, current_stage: 4 },
      200
    );
    state = push(state, "GlobalLogisticsStatus", { remaining_economy: 123 }, 250);
    expect(push(state, "GameStatus", { current_round: 1 }, 100)).toBe(state);
    expect(push(state, "GlobalLogisticsStatus", { remaining_economy: 0 }, 50)).toBe(state);
    state = push(state, "GameStatus", { current_round: 3 }, 300);
    expect(state.seen.economy).toBeUndefined();
    expect(state.field?.packets.GlobalLogisticsStatus).toBeUndefined();
    expect(push(state, "GlobalLogisticsStatus", { remaining_economy: 100 }, 299)).toBe(state);
    expect(push(state, "RobotStaticStatus", { robot_id: 103 }, 299)).toBe(state);
    expect(() => push(state, "Event", {}, NaN)).toThrow();
  });

  it("clears a finished round when the same round number is played again", () => {
    let state = push(
      emptyTelemetry(config),
      "GameStatus",
      { current_round: 2, current_stage: 4 },
      100
    );
    state = push(state, "Event", { event_id: 11 }, 150);
    state = push(state, "GameStatus", { current_round: 2, current_stage: 5 }, 200);
    expect(state.game.events).toHaveLength(1);
    state = push(state, "GameStatus", { current_round: 2, current_stage: 1 }, 300);
    expect(state.game.events).toEqual([]);
    state = push(state, "Event", { event_id: 11 }, 350);
    state = push(state, "GameStatus", { current_round: 2, current_stage: 3 }, 400);
    expect(state.game.events).toHaveLength(1);
  });

  it("does not overwrite newer per-robot HP with older cross-topic global data", () => {
    let state = push(emptyTelemetry(config), "RobotDynamicStatus", { current_health: 50 }, 200);
    state = push(state, "GlobalUnitStatus", { robot_health: [1, 2, 3, 4, 5, 6, 7, 8] }, 100);
    expect(state.game.robots.infantry1.hp).toBe(50);
    expect(state.seen["infantry1.hp"]).toBe(200);
    expect(state.game.updatedAt).toBe(200);
    expect(state.game.robots.hero.hp).toBe(1);
  });

  it("maps radar enemy-first for blue without mirroring and respects fresh own position", () => {
    let state = push(
      emptyTelemetry(blue),
      "RobotPosition",
      { robot_id: 103, x: 14, y: 7.5 },
      1000,
      blue
    );
    const records = radar();
    state = push(state, "RadarInfoToClient", { RadarSingleRobotInfo: records }, 1500, blue);
    expect(state.field?.enemies.hero?.position).toEqual(positionOf(1, 2, blue));
    expect(state.field?.enemies.hero?.highlight).toBe(1);
    expect(state.game.robots.infantry1).toMatchObject({ x: 50, y: 50 });
    state = push(state, "RadarInfoToClient", { RadarSingleRobotInfo: records }, 2600, blue);
    expect(state.game.robots.infantry1).toMatchObject(positionOf(6, 7, blue)!);
  });

  it("prioritizes the commander's direct sentry fix, clears old yaw on fallback and follows every radar update", () => {
    const commander = { ...blue, robot: "aerial" as const };
    let state = push(
      emptyTelemetry(commander),
      "RobotPosition",
      { robot_id: 107, x: 14, y: 7.5, yaw: 20 },
      1000,
      commander
    );
    state = push(state, "RadarInfoToClient", { RadarSingleRobotInfo: radar() }, 1010, commander);
    const sentryAt = (at: number) =>
      asFrame(state, commander, at, "live").units.find((u) => u.id === "sentry");
    expect(sentryAt(1010)).toMatchObject({ position: { x: 50, y: 50 }, yaw: 20 });
    state = push(state, "RadarInfoToClient", { RadarSingleRobotInfo: radar() }, 2501, commander);
    expect(sentryAt(2501)?.position).toEqual(positionOf(8, 9, commander));
    expect(sentryAt(2501)?.yaw).toBeUndefined();
    state = push(
      state,
      "RobotPosition",
      { robot_id: 107, x: 14, y: 7.5, yaw: 21 },
      2000,
      commander
    );
    expect(sentryAt(2502)?.position).toEqual(positionOf(8, 9, commander));
    expect(sentryAt(2502)?.yaw).toBeUndefined();
    state = push(
      state,
      "RobotPosition",
      { robot_id: 107, x: 14, y: 7.5, yaw: 22 },
      2503,
      commander
    );
    expect(sentryAt(2503)).toMatchObject({ position: { x: 50, y: 50 }, yaw: 22 });
    const moved = radar();
    moved[5].target_pos_x = 1234;
    state = push(
      emptyTelemetry(blue),
      "RadarInfoToClient",
      { RadarSingleRobotInfo: radar() },
      2000,
      blue
    );
    state = push(state, "RadarInfoToClient", { RadarSingleRobotInfo: moved }, 3000, blue);
    expect(state.game.robots.infantry1).toMatchObject(positionOf(12.34, 7, blue)!);
    expect(state.seen["infantry1.position"]).toBe(3000);
  });

  it("never confuses the EN ten-slot radar order with the CN eight-slot order or HP slots", () => {
    const air = { ...config, radarSlots: 10 as const };
    const rows = [...radar(), ...radar().slice(0, 2)];
    const data = { RadarSingleRobotInfo: rows };
    let state = push(emptyTelemetry(config), "RadarInfoToClient", data);
    expect(state.field?.radarUnsupported).toBe(true);
    expect(state.field?.enemies.sentry?.position).toBeUndefined();
    state = push(emptyTelemetry(air), "RadarInfoToClient", data, 100, air);
    expect(state.field?.radarUnsupported).toBe(false);
    expect(state.field?.enemies.aerial?.position).toEqual(positionOf(4, 5, air));
    expect(state.field?.enemies.sentry?.position).toEqual(positionOf(5, 6, air));
    expect(state.game.robots.aerial).toMatchObject(positionOf(1, 2, air)!);
    expect(state.game.robots.sentry).toMatchObject(positionOf(2, 3, air)!);
    state = push(state, "GlobalUnitStatus", { robot_health: [1, 2, 3, 4, 5, 6, 7, 8] }, 150, air);
    expect(state.game.robots.sentry.hp).toBe(4);
    expect(state.field?.enemies.sentry?.hp).toBe(8);
    expect(state.field?.enemies.aerial?.hp).toBeUndefined();
    state = push(state, "RadarInfoToClient", { RadarSingleRobotInfo: radar() }, 200, air);
    expect(state.field?.radarUnsupported).toBe(true);
    expect(state.field?.enemies.aerial?.position).toBeUndefined();
    expect(state.seen["aerial.position"]).toBeUndefined();
  });
  it("immediately invalidates disappeared or out-of-field radar contacts rather than retaining old dots", () => {
    let state = push(emptyTelemetry(config), "RadarInfoToClient", {
      RadarSingleRobotInfo: radar(),
    });
    const previous = state;
    const records = radar();
    records[0] = { target_pos_x: 0, target_pos_y: 0, is_high_light: 0 };
    records[1] = { target_pos_x: 99999, target_pos_y: 1, is_high_light: 1 };
    state = push(state, "RadarInfoToClient", { RadarSingleRobotInfo: records }, 200);
    expect(state.field?.enemies.hero?.position).toBeUndefined();
    expect(state.seen["enemy.infantry1.position"]).toBeUndefined();
    expect(state.field?.enemies.infantry2?.position).toBeDefined();
    expect(previous.field?.enemies.hero?.position).toBeDefined();
    state = push(state, "RadarInfoToClient", { RadarSingleRobotInfo: [100, 200, 1] }, 300);
    expect(state.field?.radarUnsupported).toBe(true);
    for (const id of ["hero", "infantry1", "infantry2", "sentry"])
      expect(state.seen[`enemy.${id}.position`]).toBeUndefined();
  });

  it("does not invent coordinates for missing radar components or out-of-range highlights", () => {
    const records: Record<string, unknown>[] = radar();
    delete records[0].target_pos_x;
    records[1].is_high_light = 3;
    const state = push(emptyTelemetry(config), "RadarInfoToClient", {
      RadarSingleRobotInfo: records,
    });
    expect(state.field?.enemies.hero?.position).toBeUndefined();
    expect(state.field?.enemies.infantry1?.position).toBeUndefined();
    expect(state.field?.enemies.infantry2?.position).toBeDefined();
  });

  it("invalidates radar-provided allied contacts while preserving independent direct positions", () => {
    let state = push(
      emptyTelemetry(config),
      "RadarInfoToClient",
      { RadarSingleRobotInfo: radar() },
      100
    );
    state = push(state, "RobotPosition", { robot_id: 3, x: 14, y: 7.5 }, 200);
    expect(state.seen["hero.position"]).toBe(100);
    state = push(state, "RadarInfoToClient", { RadarSingleRobotInfo: [] }, 300);
    expect(state.seen["hero.position"]).toBeUndefined();
    expect(state.seen["infantry1.position"]).toBe(200);
    expect(state.game.robots.infantry1).toMatchObject({ x: 50, y: 50 });
    expect(state.field?.positionSources?.infantry1).toBe("direct");
  });

  it("validates coordinates and path offsets in the documented units and relative to the starting point", () => {
    expect(positionOf(0, 0, config)).toEqual({ x: 0, y: 100 });
    expect(positionOf(28, 15, config)).toEqual({ x: 100, y: 0 });
    expect(positionOf(-1, 0, config)).toBeUndefined();
    expect(positionOf(1, Infinity, config)).toBeUndefined();
    const path = { start_pos_x: 100, start_pos_y: 70, offset_x: [10, 20], offset_y: [0, 10] };
    expect(routePoints(path, config)).toEqual([
      positionOf(10, 7, config),
      positionOf(11, 7, config),
      positionOf(12, 8, config),
    ]);
    expect(routePoints({ ...path, offset_y: [0] }, config)).toEqual([]);
    expect(routePoints({ ...path, offset_x: [128, 0] }, config)).toEqual([]);
    expect(routePoints({ ...path, start_pos_x: 1000 }, config)).toEqual([]);
  });

  it("never refreshes invalid positions and rejects malformed HP arrays and oversized custom blocks atomically", () => {
    const state = push(emptyTelemetry(config), "RobotPosition", { x: 0, y: 0, yaw: 0 });
    expect(state.seen["infantry1.position"]).toBe(100);
    const invalid = push(state, "RobotPosition", { x: 29, y: 0 }, 200);
    expect(invalid.seen["infantry1.position"]).toBeUndefined();
    for (const hp of [
      [1, 2],
      [1, 2, 3, 4, 5, 6, 7, NaN],
      [1, 2, 3, 4, 5, 6, 7, -1],
    ])
      expect(() => push(state, "GlobalUnitStatus", { robot_health: hp })).toThrow();
    expect(() => push(state, "CustomByteBlock", { data: new Uint8Array(301) })).toThrow();
    expect(state.field?.packets.GlobalUnitStatus).toBeUndefined();
  });

  it("formats official event parameters, preserves assembly success zero and caps duplicate events", () => {
    expect(describeEvent({ event_id: 1, param: "1,101" })?.text).toBe("蓝方重装 击毁 红方重装");
    expect(describeEvent({ event_id: 15, param: "0" })?.text).toContain("成功");
    expect(describeEvent({ event_id: 9, param: "2,5" })?.text).toContain(
      "蓝方飞镖命中基地末端移动目标"
    );
    let state = push(emptyTelemetry(config), "Event", { event_id: 10 }, 100);
    state = push(state, "Event", { event_id: 10 }, 200);
    expect(state.game.events.filter((event) => event.text === "对方飞镖闸门开启")).toHaveLength(1);
    expect(numeric({ value: NaN }, "value")).toBeUndefined();
    expect(numeric({ value: 0 }, "value")).toBe(0);
  });
});
