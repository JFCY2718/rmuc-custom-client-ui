import { describe, expect, it } from "vitest";
import { matchClock, mapPoint, ratio } from "./operatorModel";

describe("operator presentation", () => {
  it("keeps clock and meter values finite and bounded", () => {
    expect(matchClock(420)).toBe("07:00");
    expect(matchClock(-1)).toBe("00:00");
    expect(matchClock(NaN)).toBe("00:00");
    expect(ratio(10, 0)).toBe(0);
    expect(ratio(200, 100)).toBe(100);
    expect(ratio(NaN, 100)).toBe(0);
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
