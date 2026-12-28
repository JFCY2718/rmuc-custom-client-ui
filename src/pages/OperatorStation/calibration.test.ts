import { afterEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { CalibrationSettings } from "./CalibrationSettings";
import * as transfer from "../../utils/fileTransfer";
import { TERMINAL_2027 } from "../../state/live/liveTelemetry";
import {
  calibrationStorageKey,
  decodeCalibrationBackup,
  exportCalibrationBackup,
  fitCalibration,
  loadCalibration,
  metersToPercent,
  percentToMeters,
  projectCalibration,
  prepareCalibrationImport,
  saveCalibration,
  type CalibrationControl,
  type CalibrationSettingsValue,
  type Point,
} from "./calibration";

const affine = ({ x, y }: Point): Point => ({
  x: 0.8 * x + 0.1 * y + 5,
  y: -0.05 * x + 0.7 * y + 15,
});

describe("portable raw calibration backups", () => {
  const backup = () => exportCalibrationBackup(TERMINAL_2027, controls(affine));
  it("exports explicit units, season and dimensions with raw points only and imports disabled", () => {
    const original = controls(affine),
      data = exportCalibrationBackup(TERMINAL_2027, original);
    expect(Object.keys(data).sort()).toEqual(
      ["format", "season", "mapWidth", "mapHeight", "space", "points"].sort()
    );
    expect(data).toMatchObject({
      format: "rmuc-map-calibration/1",
      season: 2027,
      mapWidth: 28,
      mapHeight: 15,
      space: "world-meters/map-percent",
    });
    expect(data.points[0].world).toEqual({ x: 0, y: 15 });
    expect(data.points[3].world).toEqual({ x: 28, y: 0 });
    const imported = decodeCalibrationBackup(JSON.stringify(data), TERMINAL_2027);
    expect(imported.next.enabled).toBe(false);
    expect(imported.next.fit!.rms).toBeLessThan(1e-10);
    imported.next.controls.forEach((point, i) => {
      expect(point.world.x).toBeCloseTo(original[i].world.x, 12);
      expect(point.world.y).toBeCloseTo(original[i].world.y, 12);
      expect(point.map).toEqual(original[i].map);
    });
    expect(
      prepareCalibrationImport(data, { ...TERMINAL_2027, team: "blue" }).next.controls
    ).toEqual(imported.next.controls);
    imported.backup.points[0].map.x = 99;
    expect(imported.next.controls[0].map.x).toBe(original[0].map.x);
    expect(original).toEqual(controls(affine));
  });
  it("rejects external matrices, enable flags, unknown fields and incompatible coordinate spaces", () => {
    for (const patch of [
      { format: 1 },
      { space: "percent" },
      { season: 2026 },
      { mapWidth: 30 },
      { mapHeight: 16 },
      { enabled: true },
      { matrix: [1, 0, 0, 0, 1, 0] },
      { fit: { forward: [1, 0, 0, 0, 1, 0] } },
    ])
      expect(() => prepareCalibrationImport({ ...backup(), ...patch }, TERMINAL_2027)).toThrow();
    for (const patch of [
      { forward: [1, 0, 0, 0, 1, 0] },
      { world: { x: 0, y: 15, z: 0 } },
      { map: { x: 5, y: 15, enabled: true } },
    ]) {
      const data = backup();
      data.points[0] = { ...data.points[0], ...patch };
      expect(() => prepareCalibrationImport(data, TERMINAL_2027)).toThrow();
    }
    expect(() =>
      prepareCalibrationImport(
        JSON.parse('{"__proto__":{},"format":"rmuc-map-calibration/1"}'),
        TERMINAL_2027
      )
    ).toThrow();
  });
  it("requires 4–32 unique bounded finite raw point pairs and a nondegenerate re-fit", () => {
    for (const mutate of [
      (data: ReturnType<typeof backup>) => {
        data.points = data.points.slice(0, 3);
      },
      (data: ReturnType<typeof backup>) => {
        data.points = Array(33).fill(data.points[0]);
      },
      (data: ReturnType<typeof backup>) => {
        data.points[1].id = data.points[0].id;
      },
      (data: ReturnType<typeof backup>) => {
        data.points[1].world = { ...data.points[0].world };
      },
      (data: ReturnType<typeof backup>) => {
        data.points[1].map = { ...data.points[0].map };
      },
      (data: ReturnType<typeof backup>) => {
        data.points[0].id = " \n";
      },
      (data: ReturnType<typeof backup>) => {
        data.points[0].world.x = 28.01;
      },
      (data: ReturnType<typeof backup>) => {
        data.points[0].world.y = -1;
      },
      (data: ReturnType<typeof backup>) => {
        data.points[0].map.x = 101;
      },
      (data: ReturnType<typeof backup>) => {
        data.points[0].map.y = NaN;
      },
      (data: ReturnType<typeof backup>) => {
        data.points.forEach((point, i) => {
          point.world = { x: i, y: i };
        });
      },
      (data: ReturnType<typeof backup>) => {
        data.points.forEach((point, i) => {
          point.map = { x: i, y: i };
        });
      },
    ]) {
      const data = backup();
      mutate(data);
      expect(() => prepareCalibrationImport(data, TERMINAL_2027)).toThrow();
    }
    expect(() => exportCalibrationBackup(TERMINAL_2027, controls().slice(0, 3))).toThrow();
  });
  it("bounds UTF-8 file size, rejects malformed JSON, and never changes storage when staging", () => {
    saveCalibration(TERMINAL_2027, {
      enabled: true,
      controls: controls(),
      fit: fitCalibration(controls()),
    });
    const old = localStorage.getItem(calibrationStorageKey(TERMINAL_2027));
    expect(() => decodeCalibrationBackup("坏".repeat(11000), TERMINAL_2027)).toThrow("32 KB");
    expect(() => decodeCalibrationBackup("{", TERMINAL_2027)).toThrow();
    prepareCalibrationImport(backup(), TERMINAL_2027);
    expect(localStorage.getItem(calibrationStorageKey(TERMINAL_2027))).toBe(old);
  });
});

describe("calibration backup editor transactions", () => {
  const setup = async () => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    const old = {
      enabled: true,
      controls: controls(affine),
      fit: fitCalibration(controls(affine)),
    };
    saveCalibration(TERMINAL_2027, old);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container),
      onChange = vi.fn();
    await act(async () =>
      root.render(createElement(CalibrationSettings, { config: TERMINAL_2027, onChange }))
    );
    const click = async (text: string) => {
      const button = [...container.querySelectorAll("button")].find(
        (button) => button.textContent?.trim() === text
      );
      expect(button, text).toBeDefined();
      await act(async () => button!.click());
    };
    const choose = async () => {
      const input = container.querySelector<HTMLInputElement>('[aria-label="导入标定备份文件"]')!;
      Object.defineProperty(input, "files", {
        configurable: true,
        value: [new File(["{}"], "backup.json", { type: "application/json" })],
      });
      await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
    };
    const close = async () => {
      await act(async () => root.unmount());
      container.remove();
    };
    return { old, container, root, onChange, click, choose, close };
  };
  it("previews error and replacement counts, requires second confirmation, then supports undo and repeated reset", async () => {
    const json = JSON.stringify(exportCalibrationBackup(TERMINAL_2027, controls().slice(0, 4)));
    vi.spyOn(transfer, "readTextFile").mockResolvedValue(json);
    const ui = await setup();
    try {
      await ui.choose();
      expect(ui.onChange).not.toHaveBeenCalled();
      const preview = ui.container.querySelector('[aria-label="标定导入预览"]')!;
      expect(preview.textContent).toContain("4 组，将替换现有 5 组");
      expect(preview.textContent).toContain("留一检验 RMS");
      expect(ui.container.querySelector(".calibration-cursor")).toBeNull();
      await ui.click("取消导入");
      expect(ui.onChange).not.toHaveBeenCalled();
      await ui.choose();
      await ui.click("确认替换标定点");
      expect(ui.onChange.mock.lastCall?.[0]).toMatchObject({
        enabled: false,
        controls: expect.any(Array),
      });
      expect(ui.onChange.mock.lastCall?.[0].controls).toHaveLength(4);
      expect(loadCalibration(TERMINAL_2027).enabled).toBe(false);
      await ui.click("撤销上次修改");
      expect(ui.onChange.mock.lastCall?.[0].controls).toEqual(ui.old.controls);
      expect(ui.onChange.mock.lastCall?.[0].enabled).toBe(false);
      await ui.click("复位并禁用");
      await ui.click("复位并禁用");
      expect(ui.onChange.mock.lastCall?.[0].controls).toEqual([]);
      await ui.click("撤销上次修改");
      expect(ui.onChange.mock.lastCall?.[0].controls).toEqual(ui.old.controls);
    } finally {
      await ui.close();
    }
  });
  it("leaves active settings and storage unchanged when file validation or atomic persistence fails", async () => {
    const read = vi.spyOn(transfer, "readTextFile").mockResolvedValue("{broken");
    const ui = await setup();
    try {
      const previous = localStorage.getItem(calibrationStorageKey(TERMINAL_2027));
      await ui.choose();
      expect(ui.onChange).not.toHaveBeenCalled();
      expect(ui.container.querySelector('[role="alert"]')?.textContent).toContain("原标定未改变");
      read.mockResolvedValue(JSON.stringify(exportCalibrationBackup(TERMINAL_2027, controls())));
      await ui.choose();
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("quota");
      });
      await ui.click("确认替换标定点");
      expect(ui.onChange).not.toHaveBeenCalled();
      expect(localStorage.getItem(calibrationStorageKey(TERMINAL_2027))).toBe(previous);
      expect(ui.container.textContent).toContain("保存失败，已保留原标定");
    } finally {
      await ui.close();
    }
  });
  it("ignores a late file read if the user resets during loading and leaves import available", async () => {
    let resolve!: (value: string) => void;
    vi.spyOn(transfer, "readTextFile").mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        })
    );
    const ui = await setup();
    try {
      await ui.choose();
      await ui.click("复位并禁用");
      await act(async () =>
        resolve(JSON.stringify(exportCalibrationBackup(TERMINAL_2027, controls())))
      );
      expect(ui.container.querySelector('[aria-label="标定导入预览"]')).toBeNull();
      expect(ui.onChange.mock.lastCall?.[0].controls).toEqual([]);
      expect(
        [...ui.container.querySelectorAll("button")].some(
          (button) => button.textContent?.trim() === "导入标定备份" && !button.disabled
        )
      ).toBe(true);
    } finally {
      await ui.close();
    }
  });
});
const controls = (map = (point: Point) => point): CalibrationControl[] =>
  [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 0, y: 100 },
    { x: 100, y: 100 },
    { x: 45, y: 60 },
  ].map((world, index) => ({ id: String(index), world, map: map(world) }));
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("local affine calibration", () => {
  it("recovers scale, translation, shear and both projections without team rotation", () => {
    const points = controls(affine);
    const original = structuredClone(points);
    const fit = fitCalibration(points);
    expect(fit.forward).toEqual(expect.arrayContaining([expect.any(Number)]));
    for (const point of [
      { x: 20, y: 40 },
      { x: 60, y: 70 },
      { x: 0, y: 100 },
    ]) {
      const projected = projectCalibration(fit, point)!;
      expect(projected.x).toBeCloseTo(affine(point).x, 10);
      expect(projected.y).toBeCloseTo(affine(point).y, 10);
      const back = projectCalibration(fit, projected, "inverse")!;
      expect(back.x).toBeCloseTo(point.x, 10);
      expect(back.y).toBeCloseTo(point.y, 10);
    }
    expect(fit.rms).toBeLessThan(1e-10);
    expect(fit.validationRms).toBeLessThan(1e-10);
    expect(points).toEqual(original);
  });
  it("fits noisy data by least squares and measures held-out prediction separately", () => {
    const points = controls().slice(0, 4);
    points[3].map = { x: 100, y: 98 };
    const fit = fitCalibration(points);
    expect(fit.rms).toBeCloseTo(0.5, 10);
    expect(fit.maxError).toBeCloseTo(0.5, 10);
    expect(fit.validationRms).toBeCloseTo(2, 10);
    expect(fit.validationMaxError).toBeCloseTo(2, 10);
    expect(fit.residuals.map((point) => point.id)).toEqual(["0", "1", "2", "3"]);
    expect(fit.forward[4]).toBeCloseTo(0.99, 10);
  });
  it("keeps exact boundaries and rejects extrapolation outside the map", () => {
    const identity = fitCalibration(controls());
    expect(projectCalibration(identity, { x: 0, y: 100 })).toEqual({ x: 0, y: 100 });
    expect(projectCalibration(identity, { x: 100, y: 0 }, "inverse")).toEqual({ x: 100, y: 0 });
    const fit = fitCalibration(controls(affine));
    expect(projectCalibration(fit, { x: 0, y: 0 }, "inverse")).toBeUndefined();
    for (const point of [
      { x: -1, y: 0 },
      { x: 0, y: 101 },
      { x: Infinity, y: 0 },
      { x: NaN, y: 0 },
    ])
      expect(projectCalibration(fit, point)).toBeUndefined();
    expect(
      projectCalibration({ ...fit, forward: [1, 0, Infinity, 0, 1, 0] }, { x: 1, y: 1 })
    ).toBeUndefined();
  });
  it("rejects forward projections leaving the field instead of silently clamping", () => {
    const points = controls().map((point) => ({
      ...point,
      world: { x: point.world.x / 2, y: point.world.y },
      map: point.map,
    }));
    const fit = fitCalibration(points);
    expect(projectCalibration(fit, { x: 60, y: 50 })).toBeUndefined();
  });
  it("requires four controls and rejects collinear and almost collinear source samples", () => {
    expect(() => fitCalibration(controls().slice(0, 3))).toThrow("4到32");
    for (const noise of [0, 0.000001]) {
      const points = controls().map((point, index) => ({
        ...point,
        world: { x: index * 20, y: index * 20 + (index === 2 ? noise : 0) },
      }));
      expect(() => fitCalibration(points)).toThrow("共线");
    }
    const clustered = controls().map((point) => ({
      ...point,
      world: { x: 50 + point.world.x / 1e6, y: 50 + point.world.y / 1e6 },
    }));
    expect(() => fitCalibration(clustered)).toThrow("集中");
  });
  it("rejects a collapsed or near-singular destination and unsupported leave-one-out fits", () => {
    const collapsed = controls().map((point, index) => ({
      ...point,
      map: { x: index * 20, y: index * 20 },
    }));
    expect(() => fitCalibration(collapsed)).toThrow("退化");
    const clustered = controls().map((point) => ({
      ...point,
      map: { x: 50 + point.map.x / 1e6, y: 50 + point.map.y / 1e6 },
    }));
    expect(() => fitCalibration(clustered)).toThrow("集中");
    const points = [
      { x: 0, y: 0 },
      { x: 50, y: 50 },
      { x: 100, y: 100 },
      { x: 50, y: 0 },
    ].map((world, index) => ({ id: String(index), world, map: world }));
    expect(() => fitCalibration(points)).toThrow("独立预测误差");
  });
  it.each([NaN, Infinity, -Infinity, -1, 101])("rejects invalid control coordinate %s", (value) => {
    for (const side of ["map", "world"] as const) {
      const points = controls();
      points[0][side].x = value;
      expect(() => fitCalibration(points)).toThrow("有限数值");
    }
  });
  it("rejects duplicate world/map points and duplicate IDs", () => {
    for (const key of ["id", "world", "map"] as const) {
      const points = controls();
      if (key === "id") points[1].id = points[0].id;
      else points[1][key] = { ...points[0][key] };
      expect(() => fitCalibration(points)).toThrow("重复");
    }
  });
  it("converts raw meters with the existing bottom-left protocol origin", () => {
    expect(metersToPercent(TERMINAL_2027, { x: 0, y: 0 })).toEqual({ x: 0, y: 100 });
    expect(metersToPercent(TERMINAL_2027, { x: 28, y: 15 })).toEqual({ x: 100, y: 0 });
    const point = { x: 8.2, y: 6.4 };
    const back = percentToMeters(TERMINAL_2027, metersToPercent(TERMINAL_2027, point));
    expect(back.x).toBeCloseTo(point.x, 12);
    expect(back.y).toBeCloseTo(point.y, 12);
    expect(() => metersToPercent(TERMINAL_2027, { x: 29, y: 1 })).toThrow("范围");
    expect(() => metersToPercent(TERMINAL_2027, { x: 1, y: NaN })).toThrow("有限数值");
    expect(() => percentToMeters(TERMINAL_2027, { x: 0, y: 101 })).toThrow("百分比");
    expect(() => metersToPercent({ ...TERMINAL_2027, mapWidth: 0 }, { x: 0, y: 0 })).toThrow(
      "尺寸"
    );
  });
});

describe("calibration storage", () => {
  const state = (): CalibrationSettingsValue => ({
    enabled: true,
    controls: controls(affine),
    fit: fitCalibration(controls(affine)),
  });
  it("starts disabled and saves separately by season and dimensions, shared between team views", () => {
    expect(loadCalibration(TERMINAL_2027)).toEqual({ enabled: false, controls: [], fit: null });
    saveCalibration(TERMINAL_2027, state());
    expect(loadCalibration(TERMINAL_2027).enabled).toBe(true);
    expect(loadCalibration({ ...TERMINAL_2027, team: "blue" }).enabled).toBe(true);
    expect(loadCalibration({ ...TERMINAL_2027, season: 2026 }).enabled).toBe(false);
    expect(loadCalibration({ ...TERMINAL_2027, mapWidth: 30 }).enabled).toBe(false);
    expect(calibrationStorageKey({ ...TERMINAL_2027, season: undefined })).toContain("/2026/");
  });
  it("recomputes coefficients rather than trusting stored transforms, and supports incomplete disabled drafts", () => {
    localStorage.setItem(
      calibrationStorageKey(TERMINAL_2027),
      JSON.stringify({ format: 1, enabled: true, controls: controls(), fit: { forward: [99] } })
    );
    expect(projectCalibration(loadCalibration(TERMINAL_2027).fit!, { x: 20, y: 30 })).toEqual({
      x: 20,
      y: 30,
    });
    saveCalibration(TERMINAL_2027, { enabled: false, controls: controls().slice(0, 2), fit: null });
    const draft = loadCalibration(TERMINAL_2027);
    expect(draft).toMatchObject({ enabled: false, fit: null });
    expect(draft.controls).toHaveLength(2);
    expect(() => saveCalibration(TERMINAL_2027, { ...draft, enabled: true })).toThrow("4到32");
  });
  it("rejects corrupt or oversized storage and disables a degenerate stored fit", () => {
    const key = calibrationStorageKey(TERMINAL_2027);
    for (const raw of [
      "broken",
      JSON.stringify({ format: 1, enabled: true, controls: [null] }),
      "x".repeat(32769),
    ]) {
      localStorage.setItem(key, raw);
      expect(loadCalibration(TERMINAL_2027).enabled).toBe(false);
    }
    localStorage.setItem(
      key,
      JSON.stringify({
        format: 1,
        enabled: true,
        controls: controls().map((point) => ({ ...point, map: { x: 50, y: 50 } })),
      })
    );
    expect(loadCalibration(TERMINAL_2027)).toMatchObject({ enabled: false, fit: null });
  });
  it("degrades safely when local storage is unavailable and reports write failure", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(loadCalibration(TERMINAL_2027).enabled).toBe(false);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => saveCalibration(TERMINAL_2027, state())).toThrow("quota");
  });
});
