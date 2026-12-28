import { describe, it, expect } from "vitest";
import { TERMINAL_2027 } from "./liveTelemetry";
import { TelemetryRecorder, prepareReplay, codec27 } from "./recording";
import { samplesCsv, trendValues } from "./replaySamples";
describe("replay metrics", () => {
  it("preserves real zeroes, interrupted data, stale ages and the last partial second", () => {
    const recorder = new TelemetryRecorder(TERMINAL_2027);
    const upload = (t: number, hp: number, heat: number) =>
      recorder.append(
        t,
        "RobotDynamicStatus",
        codec27.encode("RobotDynamicStatus", { current_health: hp, current_heat: heat })
      );
    upload(101, 139, 7.2);
    recorder.append(
      101,
      "GlobalLogisticsStatus",
      codec27.encode("GlobalLogisticsStatus", { remaining_economy: 230 })
    );
    upload(1101, 0, 0);
    recorder.append(1220, "disconnect");
    upload(1430, 140, 3);
    recorder.append(5511, "GameStatus", codec27.encode("GameStatus", { current_stage: 4 }));
    const { samples } = prepareReplay(recorder.snapshot());
    expect(samples.map((s) => s.time)).toEqual([0, 1000, 2000, 3000, 4000, 5000, 5410]);
    expect(samples.map((s) => s.robots.infantry1?.hp)).toEqual([
      139,
      0,
      140,
      140,
      140,
      undefined,
      undefined,
    ]);
    expect(samples.map((s) => s.robots.infantry1?.heat).slice(1)).toEqual([
      0,
      3,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    const series = trendValues(samples, "infantry1", "hp")!;
    expect(series.low).toMatchObject({ value: 0, time: 1000, segment: 0 });
    expect(series.high).toMatchObject({ value: 140, time: 2000, segment: 1 });
    expect(series.segments).toHaveLength(2);
    expect(trendValues(samples, "hero", "heat")).toBeUndefined();
    expect(trendValues(samples, "hero", "economy")?.count).toBe(2);
    const csv = samplesCsv(samples, "infantry1");
    expect(csv).toContain("1000,1,infantry1,0,0,,230\r\n");
    expect(csv).toContain("5000,2,infantry1,,,,\r\n");
  });
  it("uses the latest frame for a shared timestamp, even at the checkpoint limit", () => {
    const recorder = new TelemetryRecorder(TERMINAL_2027);
    for (let i = 0; i < 513; i++)
      recorder.append(
        100,
        "RobotDynamicStatus",
        codec27.encode("RobotDynamicStatus", { remaining_ammo: i })
      );
    const replay = prepareReplay(recorder.snapshot());
    const trend = trendValues(replay.samples, "infantry1", "ammo");
    expect(trend?.count).toBe(1);
    expect(trend?.high.value).toBe(512);
    expect(replay.frame(0).game.robots.infantry1.ammo).toBe(512);
    expect(trend?.segments[0].line).not.toMatch(/NaN|Infinity/);
  });
});
