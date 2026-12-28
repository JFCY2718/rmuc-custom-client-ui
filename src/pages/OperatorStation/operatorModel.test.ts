import { describe, expect, it } from "vitest";
import { buffLevel, postureEffect, groundStatus, LINEUP_27 } from "./stationModel";
import { matchClock, mapPoint, ratio, objectiveCaption } from "./operatorModel";

describe("operator presentation", () => {
  it("counts only fresh ground HP and excludes both air slots even if radar includes them", () => {
    const units = LINEUP_27.map((role, i) => ({
      ...role,
      hp: i === 1 ? 0 : 400,
      enemyHp: i === 1 || i === 2 ? 0 : 100,
    }));
    expect(groundStatus(units).alive).toBe(3);
    expect(groundStatus(units, true).alive).toBe(2);
    expect(groundStatus(units.slice(0, 3)).alive).toBeUndefined();
    expect(groundStatus(units).slots.map((s) => s.number)).toEqual(["01", "03", "04", "07"]);
    expect(groundStatus(units.map((u) => ({ ...u, hp: 0 }))).alive).toBe(0);
  });
  it("keeps clock and meter values finite and bounded", () => {
    expect(matchClock(420)).toBe("07:00");
    expect(matchClock(-1)).toBe("00:00");
    expect(matchClock(NaN)).toBe("00:00");
    expect(ratio(10, 0)).toBe(0);
    expect(ratio(200, 100)).toBe(100);
    expect(ratio(NaN, 100)).toBe(0);
  });
  it("keeps objective labels clear of the moving units without displacing a map coordinate", () => {
    expect(objectiveCaption(23, [])).toBe("below");
    expect(objectiveCaption(23, [{ x: 20, y: 61 }])).toBe("above");
    expect(
      objectiveCaption(23, [
        { x: 20, y: 61 },
        { x: 26, y: 43 },
      ])
    ).toBe("hidden");
    expect(objectiveCaption(77, [{ x: 20, y: 61 }])).toBe("below");
  });
  it("shows signed modifiers with their protocol units and independent posture flags", () => {
    expect(buffLevel(1, 25)).toBe("25%");
    expect(buffLevel(2, -50)).toBe("-50%");
    expect(buffLevel(3, 75)).toBe("75/s");
    expect(buffLevel(4, 0)).toBe("0%");
    expect(buffLevel(7, undefined)).toBe("—");
    expect(postureEffect({ is_powered: true, is_weakened: true })).toBe("强化 · 弱化");
    expect(postureEffect({ is_powered: false })).toBe("—");
  });
  it("mirrors display and click coordinates without changing canonical positions", () => {
    const original = { x: 24, y: 71 };
    const displayed = mapPoint(original.x, original.y, true);
    expect(displayed).toEqual({ x: 76, y: 29 });
    expect(mapPoint(displayed.x, displayed.y, true)).toEqual(original);
    expect(mapPoint(-10, 101, false)).toEqual({ x: 0, y: 100 });
    expect(mapPoint(NaN, Infinity, false)).toEqual({ x: 0, y: 0 });
  });
});
