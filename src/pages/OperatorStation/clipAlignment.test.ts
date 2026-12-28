import { expect, it } from "vitest";
import { alignClip, clipIdentity } from "./clipAlignment";
import { TERMINAL_2027 } from "../../state/live/liveTelemetry";
const run = { duration: 7000, start: 10000, sessionId: 8 };
const camera = { startedAt: 12500, duration: 4000, sessionId: 8 };
it("recognizes partial overlaps and keeps the sign of the camera's clock offset", () => {
  expect(alignClip(camera, run)).toEqual({ offset: 2500 });
  expect(alignClip({ ...camera, startedAt: 8500 }, run)).toEqual({ offset: -1500 });
  expect(alignClip({ ...camera, startedAt: 10000 }, run)).toEqual({ offset: 0 });
  expect(alignClip(camera, null)).toEqual({ offset: 0 });
  expect(alignClip(null, run)).toEqual({ offset: 0 });
});
it("requires manual alignment of a different session, an unknown clock, or a disjoint video", () => {
  expect(alignClip({ ...camera, sessionId: 2 }, run).issue).toContain("不同连接");
  expect(alignClip({ ...camera, startedAt: undefined }, run).issue).toContain("起始时间");
  for (const startedAt of [0, 6000, 17000, 20000])
    expect(alignClip({ ...camera, startedAt }, run).issue).toContain("没有重叠");
  expect(alignClip({ ...camera, startedAt: 10000 }, { ...run, duration: 0 })).toEqual({
    offset: 0,
  });
});
it("does not silently reuse known ZIP or local capture metadata on overlapping clocks", () => {
  const imported = {
    ...camera,
    sessionId: undefined,
    identity: clipIdentity(TERMINAL_2027),
    source: "simulator" as const,
  };
  expect(alignClip(imported, { ...run, config: TERMINAL_2027 })).toEqual({ offset: 2500 });
  for (const [change, reason] of [
    [{ source: "referee" }, "来源"],
    [{ team: "blue" }, "阵营"],
    [{ robot: "sentry" }, "机体"],
    [{ season: 2026 }, "赛季"],
  ] as const)
    expect(
      alignClip(imported, { ...run, config: { ...TERMINAL_2027, ...change } }).issue
    ).toContain(reason);
  // External files have no reliable identity outside an archive.
  expect(alignClip(camera, { ...run, config: TERMINAL_2027 })).toEqual({ offset: 2500 });
});
