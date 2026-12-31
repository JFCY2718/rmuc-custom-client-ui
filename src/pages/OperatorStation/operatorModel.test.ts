import { describe, expect, it } from "vitest";
import {
  buffLevel,
  groundStatus,
  LINEUP_27,
  PICTURE_HOLD_MS,
  pictureOnStage,
  postureEffect,
  sourceMismatch,
} from "./stationModel";
import { eventClock, matchClock, mapPoint, ratio, objectiveCaption } from "./operatorModel";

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
    const base = { x: 8.6, y: 50 };
    expect(objectiveCaption(base, [])).toBe("below");
    expect(objectiveCaption(base, [{ x: 6, y: 61 }])).toBe("above");
    expect(
      objectiveCaption(base, [
        { x: 6, y: 61 },
        { x: 12, y: 43 },
      ])
    ).toBe("hidden");
    expect(objectiveCaption({ x: 91.4, y: 50 }, [{ x: 6, y: 61 }])).toBe("below");
    // Outposts sit off the centre line, so the caption follows the pin's own height.
    expect(objectiveCaption({ x: 39.2, y: 76 }, [{ x: 38, y: 61 }])).toBe("below");
    expect(objectiveCaption({ x: 39.2, y: 76 }, [{ x: 38, y: 85 }])).toBe("above");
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
  it("times events like the match clock when live and like the slider in a replay", () => {
    const event = { timestamp: 154000, clock: 266 };
    expect(eventClock(event)).toBe("04:26");
    expect(eventClock(event, 0)).toBe("02:34");
    expect(eventClock({ timestamp: 1000 }, 5000)).toBe("00:00");
    expect(eventClock({ timestamp: 0 })).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  });
  it("gives the main area to the camera only while it has a recent picture", () => {
    type Video = Parameters<typeof pictureOnStage>[0];
    const video = (status: Video["status"], frameAgeMs?: number, running = true) =>
      pictureOnStage({ status, running, stats: { frameAgeMs } as Video["stats"] });
    expect(video("playing")).toBe(true);
    expect(video("stalled", PICTURE_HOLD_MS - 1)).toBe(true);
    expect(video("stalled", PICTURE_HOLD_MS)).toBe(false);
    expect(video("waiting")).toBe(false);
    expect(video("stalled", 100, false)).toBe(false);
    expect(video("idle")).toBe(false);
  });
  it("never reads a picture and telemetry from different links as one robot", () => {
    type Args = Parameters<typeof sourceMismatch>;
    const check = (source: Args[0]["source"], sourceLive: boolean, link: string, video: object) =>
      sourceMismatch({ source, sourceLive, config: { source: link } } as Args[0], video as Args[1]);
    expect(check("demo", false, "simulator", { status: "playing", source: "simulator" })).toBe(
      true
    );
    expect(check("demo", false, "simulator", { status: "idle", source: "referee" })).toBe(false);
    const referee = { status: "playing", source: "referee" };
    expect(check("development", true, "simulator", referee)).toBe(true);
    expect(check("development", true, "referee", referee)).toBe(false);
  });
});
