import { describe, expect, it } from "vitest";
import { FrameTimings } from "./frameTimings";

describe("frame timing distribution", () => {
  it("reports nearest-rank age bounds and counts gaps between actual paints independently", () => {
    const d = new FrameTimings();
    expect(d.snapshot()).toMatchObject({
      p95DrawFrameAgeMs: null,
      p99DrawFrameAgeMs: null,
      longestDrawGapMs: null,
    });
    for (let i = 0; i < 100; i++) {
      const age = i === 0 ? 125.5 : i <= 4 ? 13.42 : 2.06;
      d.add(age, 1000 + i * 16 + (i >= 20 ? 39 : 0));
    }
    expect(d.snapshot()).toEqual({
      p95DrawFrameAgeMs: 2.1,
      p99DrawFrameAgeMs: 13.5,
      slowFrames: 1,
      drawGaps: 1,
      longestDrawGapMs: 55,
    });
  });
  it("ignores invalid clock samples, accepts zero, keeps boundaries and caps oversized buckets", () => {
    const d = new FrameTimings();
    d.add(0, 0);
    d.add(-1, 20);
    d.add(NaN, 21);
    d.add(100, NaN);
    d.add(2000 / 60, 50);
    d.add(10000, 1);
    expect(d.snapshot()).toMatchObject({
      drawGaps: 0,
      longestDrawGapMs: 50,
      slowFrames: 0,
      p95DrawFrameAgeMs: 33.4,
    });
    d.add(1500, 100.5);
    expect(d.snapshot()).toMatchObject({
      drawGaps: 1,
      longestDrawGapMs: 50.5,
      slowFrames: 1,
      p99DrawFrameAgeMs: 1000,
    });
  });
});
