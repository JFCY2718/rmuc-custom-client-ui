import { describe, expect, it } from "vitest";
import {
  DEFAULT_DISPLAY,
  displayKey,
  parseDisplayFile,
  shareDisplay,
  readDisplay,
  readProfiles,
} from "./preferences";
import { unitAlerts, type Unit } from "./stationModel";

describe("operator profiles", () => {
  it("safely migrates old screen settings without trusting arbitrary CSS or incompatible types", () => {
    expect(
      readDisplay({
        offsetX: -555,
        offsetY: 12.6,
        lowAmmo: 0,
        highHeat: NaN,
        lowHp: 200,
        size: 0,
        sight: "triangle",
        sound: "on",
        sightColor: "url(https://invalid)",
      })
    ).toMatchObject({
      offsetX: -150,
      offsetY: 13,
      size: 12,
      lowAmmo: 0,
      highHeat: 85,
      lowHp: 75,
      sight: "range",
      sound: false,
      sightColor: DEFAULT_DISPLAY.sightColor,
    });
    expect(readDisplay({ sight: "ring", compass: false })).toEqual({
      ...DEFAULT_DISPLAY,
      sight: "ring",
      compass: false,
    });
  });
  it("transports all display properties without importing sound or other application settings", () => {
    const options = { ...DEFAULT_DISPLAY, sound: true, lowAmmo: 0, offsetY: 100, compass: false };
    const data = shareDisplay(options);
    expect(data.display).not.toHaveProperty("sound");
    expect({ ...parseDisplayFile(JSON.stringify(data)), sound: true }).toEqual(options);
    for (const change of [
      { sound: true },
      { sight: "foreign" },
      { sightColor: "url(//invalid)" },
      { lowAmmo: -1 },
      { offsetX: 4.3 },
      { size: undefined },
      { compass: 0 },
    ]) {
      expect(() =>
        parseDisplayFile(JSON.stringify({ ...data, display: { ...data.display, ...change } }))
      ).toThrow();
    }
    expect(() => parseDisplayFile(JSON.stringify({ ...data, config: { port: 3333 } }))).toThrow();
    expect(() => parseDisplayFile(JSON.stringify({ ...data, format: "rmuc-display/2" }))).toThrow();
    expect(() => parseDisplayFile(" ".repeat(8192) + JSON.stringify(data))).toThrow(/8 KiB/);
    expect(() => parseDisplayFile("{")).toThrow(/JSON/);
  });
  it("still opens a profile shared before the readouts at the sight could be turned off", () => {
    const data = shareDisplay({ ...DEFAULT_DISPLAY, size: 40 });
    const { aim, ...display } = data.display;
    expect(aim).toBe(true);
    expect(parseDisplayFile(JSON.stringify({ ...data, display }))).toMatchObject({
      aim: true,
      size: 40,
    });
    expect(() =>
      parseDisplayFile(JSON.stringify({ ...data, display: { ...display, aim: "yes" } }))
    ).toThrow();
  });
  it("keeps season, alliance and robot selection distinct", () => {
    const id = displayKey({ season: 2027, team: "red", robot: "infantry1" });
    expect(id).toBe("2027/red/infantry1");
    const values = readProfiles({
      [id]: { active: true, options: { reticle: false } },
      "not/valid": { active: true, options: {} },
      ["__proto__"]: { active: true, options: {} },
    });
    expect(Object.keys(values)).toEqual([id]);
    expect(values[id].options.reticle).toBe(false);
    expect(values[displayKey({ season: 2026, team: "red", robot: "infantry1" })]).toBeUndefined();
    expect(values[displayKey({ season: 2027, team: "blue", robot: "infantry1" })]).toBeUndefined();
  });
  it("treats thresholds as inclusive and needs real readings, capacities and usable heat range", () => {
    const role: Unit = { id: "infantry1", name: "步兵 1", number: "03", icon: "infantry" };
    expect(unitAlerts(role)).toEqual({ hp: false, heat: false, ammo: false });
    const data = { ...role, hp: 50, maxHp: 200, heat: 85, limit: 100, ammo: 10 };
    expect(unitAlerts(data)).toEqual({ hp: true, heat: true, ammo: true });
    expect(unitAlerts(data, { lowAmmo: 9, lowHp: 24, highHeat: 86 })).toEqual({
      hp: false,
      heat: false,
      ammo: false,
    });
    expect(unitAlerts({ ...role, hp: 0, maxHp: 0, heat: 0, ammo: 0, limit: 0 })).toEqual({
      hp: false,
      heat: false,
      ammo: false,
    });
  });
});
