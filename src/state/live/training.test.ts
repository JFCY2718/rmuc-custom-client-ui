import { describe, expect, it } from "vitest";
import {
  INITIAL_TRAINING,
  ROUND_LENGTH,
  TRAINING_START,
  rehearse,
  supplyCost,
  trainingFrame,
  TRAINING_CONFIG,
} from "./training";
import { GROUND } from "./season27Telemetry";
import { asFrame, urgent } from "../../pages/OperatorStation/stationModel";
import type { RobotId } from "../game/gameState";
const common = (
  cmd_type: number,
  role: RobotId = "infantry1",
  at = TRAINING_START,
  param = 0,
  changes = INITIAL_TRAINING
) => rehearse(changes, "CommonCommand", { cmd_type, param }, at, role);
const view = (at: number, changes = INITIAL_TRAINING, robot: RobotId = "infantry1") =>
  asFrame(trainingFrame(at, changes, robot), { ...TRAINING_CONFIG, robot }, at, "demo");
describe("seven-minute local exercises", () => {
  it("makes every time and ground unit deterministic, including the 0 and 420 second boundaries", () => {
    for (const at of [0, 1, 60999, TRAINING_START, 320000, 362000, 418050, ROUND_LENGTH]) {
      for (const role of GROUND) {
        const first = view(at, INITIAL_TRAINING, role);
        const second = view(at, INITIAL_TRAINING, role);
        expect(first).toEqual(second);
        expect(first.clock).toBe(420 - Math.floor(at / 1000));
        expect(first.raw.currentRobot).toBe(role);
        expect(
          first.units.every(
            (u) => u.hp !== undefined && u.maxHp !== undefined && u.hp <= u.maxHp && u.position
          )
        ).toBe(true);
        expect(first.events.every((e) => e.timestamp <= at)).toBe(true);
      }
    }
    expect(view(ROUND_LENGTH).end).toContain("红方获胜");
    expect(view(0).events).toEqual([]);
    expect(() => trainingFrame(NaN)).toThrow();
    expect(() => trainingFrame(0, INITIAL_TRAINING, "aerial")).toThrow();
  });
  it("updates defense as outposts change hands and rebuilds the destroyed outpost at 500 HP", () => {
    expect(view(0).blue.shield).toBe(0);
    expect(view(37000).red.shield).toBe(1);
    expect(view(89000).blue.shield).toBe(1);
    expect(view(118000).blue.shield).toBe(0);
    expect(view(295000).blue).toMatchObject({
      outpost: 500,
      shield: 2,
      outpostControl: { owner: "red", temporary: false },
    });
    expect(view(TRAINING_START).teamAmmunition).toEqual([0, 168, 96, 208]);
  });
  it("keeps direct and remote ammunition scoped to the acting robot", () => {
    const paid = common(1, "infantry2", TRAINING_START, 20);
    const remote = common(5, "sentry", TRAINING_START, 0, paid);
    expect(view(TRAINING_START, remote).economy).toBe(250);
    expect(view(TRAINING_START + 5999, remote).units.map((u) => u.ammo)).toEqual([
      0, 168, 116, 208,
    ]);
    expect(view(TRAINING_START + 6000, remote, "sentry").units.map((u) => u.ammo)).toEqual([
      0, 168, 116, 308,
    ]);
    expect(view(TRAINING_START).economy).toBe(420);
    expect(() => common(1, "hero", TRAINING_START, 10)).toThrow(/42/);
    expect(() => common(2, "hero", TRAINING_START, 1)).toThrow(/安装/);
    expect(() => common(2, "infantry1", TRAINING_START, 1)).toThrow(/17/);
    expect(() => common(1, "sentry", TRAINING_START, 500)).toThrow(/金币/);
    expect(() => common(1, "sentry", TRAINING_START, 1010)).toThrow(/上限/);
    expect(() => common(1, "sentry", TRAINING_START, 19)).toThrow(/10/);
  });
  it("uses rulebook currency intervals and rounded-up costs", () => {
    expect([60, 61, 360, 361].map((t) => view(t * 1000).economy)).toEqual([220, 320, 720, 1020]);
    expect([60, 61, 320].map((s) => supplyCost(4, 0, s, 5))).toEqual([180, 260, 580]);
    expect([60, 61, 62, 64].map((s) => supplyCost(6, 0, s, 5))).toEqual([70, 71, 71, 72]);
    const heavy = common(2, "hero", 255000, 4);
    const unit = view(255000, heavy, "hero").units[0];
    expect(unit).toMatchObject({ limit: 300, ammo: 9, maxHp: 600 });
  });
  it("delays healing, does not heal dead robots and does not transfer orders", () => {
    const paid = common(6, "infantry2");
    expect(view(TRAINING_START + 5999, paid).units[2].hp).toBe(168);
    expect(view(TRAINING_START + 6000, paid).units[2].hp).toBe(225);
    expect(view(TRAINING_START + 6000, paid).units[1].hp).toBe(268);
    expect(() => common(6, "infantry2", TRAINING_START + 300, 0, paid)).toThrow(/等待/);
    const failed = common(6, "infantry1", 317000);
    expect(view(323000, failed).units[1].hp).toBe(0);
    expect(view(367000, failed).units[1].hp).toBe(30);
    expect(() => common(6, "infantry1", 321000)).toThrow(/先复活/);
  });
  it("distinguishes paid and free respawn and never carries stale progress", () => {
    const before = view(322000);
    expect(before.units[1]).toMatchObject({ hp: 0, heat: 0, energy: 60 });
    expect(urgent(before, before.units[1])?.text).toContain("2 / 45");
    expect(() => common(3, "infantry1", 364999)).toThrow(/读条/);
    expect(() => common(4, "sentry", 322000)).toThrow(/无需/);
    const paid = common(4, "infantry1", 322000);
    const returned = view(322000, paid);
    expect(returned.units[1].hp).toBe(300);
    expect(returned.respawn?.is_pending_respawn).toBe(false);
    expect(returned.economy).toBe(before.economy! - 580);
    const free = common(3, "infantry1", 365000);
    expect(view(365000, free).units[1].hp).toBe(30);
    expect(view(365000, free).economy).toBe(view(365000).economy);
  });
  it("updates only the selected role’s performance and the shared sentry mode", () => {
    const tuned = rehearse(
      INITIAL_TRAINING,
      "RobotPerformanceSelectionCommand",
      { chassis: 2, shooter: 1, sentry_control: 1 },
      TRAINING_START,
      "infantry1"
    );
    const f = view(TRAINING_START, tuned);
    expect(f.units[1]).toMatchObject({ maxHp: 250, limit: 72 });
    expect(f.units[2]).toMatchObject({ maxHp: 225, limit: 200 });
    expect(f.units[3]).toMatchObject({ maxHp: 200, limit: 100 });
    const posture = rehearse(
      tuned,
      "SentryCtrlCommand",
      { command_id: 11 },
      TRAINING_START,
      "sentry"
    );
    expect(view(TRAINING_START, posture).sentry).toMatchObject({ posture_id: 2, is_powered: true });
    expect(view(TRAINING_START, tuned).sentry?.is_powered).toBe(false);
  });
  it("uses the damaged base logistics factor on progress and delayed healing without double-counting", () => {
    expect(view(362000).respawn).toMatchObject({
      total_respawn_progress: 45,
      current_respawn_progress: 42,
      can_free_respawn: false,
    });
    expect(view(365000).respawn?.can_free_respawn).toBe(true);
    const free = common(3, "infantry1", 365000);
    const healed = common(6, "infantry1", 365001, 0, free);
    expect(view(371001, healed).units[1].hp).toBe(198);
    const twice = common(6, "infantry1", 371002, 0, healed);
    expect(view(371003, twice).units[1].hp).toBe(198);
    expect(view(377002, twice).units[1].hp).toBe(300);
  });
  it("accounts for independent sentry posture budgets, cooldown, weakening and supervisor costs", () => {
    const cmd = (c: number, t: number, prev = INITIAL_TRAINING) =>
      rehearse(prev, "SentryCtrlCommand", { command_id: c }, t, "infantry1");
    expect(view(0).sentry?.posture_id).toBe(3);
    expect(view(180001).sentry?.is_weakened).toBe(true);
    const attacking = cmd(10, 156000);
    expect(view(156000, attacking).economy).toBe(370);
    expect(view(156000, attacking).units[3].heat).toBe(0);
    expect(() => cmd(11, 160999, attacking)).toThrow(/冷却/);
    const defending = cmd(11, 161000, attacking);
    expect(view(175999, defending).sentry?.is_powered).toBe(true);
    expect(view(176000, defending).sentry?.is_powered).toBe(false);
    const back = cmd(10, 176000, defending);
    expect(view(185999, back).sentry?.is_powered).toBe(true);
    expect(view(186000, back).sentry?.is_powered).toBe(false);
    expect(() => cmd(10, 186000, back)).toThrow(/15 秒/);
    const remote = cmd(3, 156000);
    expect(view(161999, remote).units[3].ammo).toBe(208);
    expect(view(162000, remote).units.map((u) => u.ammo)).toEqual([0, 168, 96, 308]);
    expect(view(162000, remote).economy).toBe(220);
    const stock = cmd(1, 156000);
    expect(view(156000, stock).units[3].ammo).toBe(408);
    expect(() => cmd(1, 156010, stock)).toThrow(/累积/);
    expect(() => cmd(6, 156000)).toThrow(/存活/);
  });
  it("limits practice map marks, expires them, and uses the actual elapsed gate state", () => {
    const data = {
      type: 1,
      mode: 2,
      is_send_all: 2,
      robot_id: new Uint8Array(7),
      map_x: 14,
      map_y: 7.5,
    };
    const mark = rehearse(INITIAL_TRAINING, "MapClickCmd", data, 0, "hero");
    expect(view(7999, mark).serverMark).toEqual({ x: 50, y: 50 });
    expect(view(8000, mark).serverMark).toBeUndefined();
    expect(() => rehearse(mark, "MapClickCmd", data, 2000, "hero")).toThrow(/3 秒/);
    const gate = (at: number, prev = INITIAL_TRAINING, fire = false) =>
      rehearse(prev, "DartCommand", { open: true, launch_confirm: fire, target_id: 1 }, at, "hero");
    expect(() => gate(29000)).toThrow(/暂无/);
    const open = gate(30000);
    expect(view(36999, open).dart?.open).toBe(1);
    expect(() => gate(36999, open, true)).toThrow(/尚未/);
    expect(view(37000, open).dart?.open).toBe(2);
    let shots = open;
    for (let i = 0; i < 4; i++) shots = gate(37000 + i * 2000, shots, true);
    expect(() => gate(46000, shots, true)).toThrow(/4 枚/);
    expect(view(67000, shots).dart?.open).toBe(0);
    expect(() => gate(68000, shots)).toThrow(/暂无/);
    expect(gate(240000, open).dart?.uses).toBe(2);
  });
  it("requires assembly prerequisites, reflects the heavy unit's rank and expires level four", () => {
    const assembly = (t: number, operation: number, difficulty: number, c = INITIAL_TRAINING) =>
      rehearse(c, "AssemblyCommand", { operation, difficulty }, t, "hero");
    expect(view(0).units[0]).toMatchObject({ maxHp: 400, level: 1 });
    expect(view(124000).units[0]).toMatchObject({ maxHp: 500, level: 7 });
    expect(() => assembly(0, 0, 2)).toThrow(/等级/);
    const third = assembly(156000, 0, 3);
    expect(view(156000, third).core?.basic_state).toBe(2);
    expect(() => assembly(167000, 1, 3, third)).toThrow(/尚未/);
    const done = assembly(170000, 1, 3, third);
    expect(view(173000, done).units[0]).toMatchObject({ maxHp: 600, level: 10, limit: 300 });
    const fourth = assembly(180000, 0, 4, done);
    expect(view(182000, fourth).core?.remain_time_all).toBe(45);
    expect(view(227000, fourth).core?.basic_state).toBe(1);
    expect(() => assembly(227000, 1, 4, fourth)).toThrow(/限时/);
    const once = assembly(195000, 1, 4, fourth);
    expect(() => assembly(196000, 0, 4, once)).toThrow(/限一次/);
  });
  it("does not mutate input or reuse event IDs when the local history wraps", () => {
    let edited = INITIAL_TRAINING;
    for (let i = 0; i < 60; i++)
      edited = rehearse(edited, "CustomControl", { data: Uint8Array.of(23) }, 1000, "infantry1");
    expect(new Set(edited.messages.map((m) => m.id)).size).toBe(50);
    expect(INITIAL_TRAINING.messages).toEqual([]);
  });
});
