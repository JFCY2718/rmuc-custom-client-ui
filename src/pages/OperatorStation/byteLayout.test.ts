import { describe, expect, it } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { TERMINAL_2027, emptyTelemetry } from "../../state/live/liveTelemetry";
import { applySeason27Message } from "../../state/live/season27Telemetry";
import { asFrame } from "./stationModel";
import { ByteHud, ByteSettings, useByteLayout } from "./ByteSettings";
import {
  BYTE_TYPES,
  MAX_BYTE_LAYOUT_JSON,
  byteStorageKey,
  decodeByteLayout,
  emptyByteLayout,
  freshCustomBytes,
  loadByteLayout,
  parseByteLayout,
  readByteFields,
  saveByteLayout,
  serializeByteLayout,
  type ByteField,
  type ByteLayout,
  type ByteType,
} from "./byteLayout";

const field = (patch: Partial<ByteField> = {}): ByteField => ({
  label: "电压",
  unit: "V",
  offset: 0,
  type: "u16",
  endian: "le",
  scale: 0.01,
  precision: 2,
  ...patch,
});
const layout = (...fields: ByteField[]): ByteLayout => ({ format: "rmuc-byte-layout/1", fields });
const config = { ...TERMINAL_2027 };
function frame(payload = new Uint8Array([0x10, 0x27]), now = 1000) {
  const state = applySeason27Message(
    emptyTelemetry(config),
    "CustomByteBlock",
    { data: payload },
    config,
    1000
  );
  return asFrame(state, config, now, "live");
}

describe("strict team byte layout", () => {
  it("has no assumed default layout and roundtrips an explicitly configured JSON document", () => {
    expect(emptyByteLayout().fields).toEqual([]);
    expect(readByteFields(new Uint8Array([0x27]), emptyByteLayout())).toEqual([]);
    const original = layout(
      field({ label: "云台温度", unit: "°C", scale: -0.1, alarm: { min: -40, max: 85 } })
    );
    expect(decodeByteLayout(serializeByteLayout(original))).toEqual(original);
    const parsed = parseByteLayout(original);
    parsed.fields[0].alarm!.min = 0;
    expect(original.fields[0].alarm!.min).toBe(-40);
  });

  it.each(BYTE_TYPES)("reads %s correctly in both byte orders", (type) => {
    const cases: Record<ByteType, number> = {
      u8: 250,
      i8: -120,
      u16: 60000,
      i16: -30000,
      u32: 0xf1234567,
      i32: -2147483000,
      f32: 12.5,
    };
    for (const endian of ["le", "be"] as const) {
      const bytes = new Uint8Array(8),
        view = new DataView(bytes.buffer),
        value = cases[type],
        le = endian === "le";
      switch (type) {
        case "u8":
          view.setUint8(2, value);
          break;
        case "i8":
          view.setInt8(2, value);
          break;
        case "u16":
          view.setUint16(2, value, le);
          break;
        case "i16":
          view.setInt16(2, value, le);
          break;
        case "u32":
          view.setUint32(2, value, le);
          break;
        case "i32":
          view.setInt32(2, value, le);
          break;
        case "f32":
          view.setFloat32(2, value, le);
          break;
      }
      expect(
        readByteFields(bytes, layout(field({ type, endian, offset: 2, scale: 1, precision: 1 })))[0]
          .value
      ).toBe(value);
    }
  });

  it("honors subarray byte offsets, scaling, zero and requested precision", () => {
    const bytes = new Uint8Array([255, 0x10, 0x27, 255]).subarray(1, 3);
    expect(readByteFields(bytes, layout(field()))[0]).toMatchObject({
      value: 100,
      text: "100.00",
      alarm: false,
    });
    expect(readByteFields(new Uint8Array(2), layout(field({ scale: -1 })))[0].text).toBe("0.00");
    expect(readByteFields(bytes, layout(field({ scale: 0, precision: 6 })))[0].text).toBe(
      "0.000000"
    );
  });

  it("extracts integer flags including bit 31 without signed bitwise overflow", () => {
    for (const type of ["u32", "i32"] as const)
      expect(
        readByteFields(
          new Uint8Array([0, 0, 0, 128]),
          layout(field({ type, bit: 31, scale: 1, precision: 0 }))
        )[0].value
      ).toBe(1);
    expect(
      readByteFields(
        new Uint8Array([128, 0]),
        layout(field({ endian: "be", bit: 15, scale: 2 }))
      )[0].value
    ).toBe(2);
    expect(
      readByteFields(new Uint8Array([0xff]), layout(field({ type: "i8", bit: 7, scale: 1 })))[0]
        .value
    ).toBe(1);
  });

  it("marks short and empty payloads unknown instead of reading beyond the packet", () => {
    const fields = layout(field(), field({ offset: 3, type: "u32" }));
    expect(readByteFields(new Uint8Array([1]), fields).map((value) => value.text)).toEqual([
      "—",
      "—",
    ]);
    expect(
      readByteFields(new Uint8Array(), fields).every(
        (value) => value.value === undefined && !value.alarm
      )
    ).toBe(true);
    expect(readByteFields(new Uint8Array(299), layout(field({ offset: 298 })))[0].text).toBe("—");
    expect(readByteFields(new Uint8Array(300), layout(field({ offset: 298 })))[0].value).toBe(0);
  });

  it.each([NaN, Infinity, -Infinity])(
    "does not render a nonfinite f32 (%s) as a usable value",
    (value) => {
      const bytes = new Uint8Array(4);
      new DataView(bytes.buffer).setFloat32(0, value, true);
      expect(
        readByteFields(bytes, layout(field({ type: "f32", alarm: { max: 0 } })))[0]
      ).toMatchObject({ value: undefined, text: "—", alarm: false });
    }
  );

  it("compares alarms after scaling and treats exact bounds as normal", () => {
    const configured = layout(field({ type: "u8", scale: 2, alarm: { min: 10, max: 20 } }));
    for (const [raw, alarm] of [
      [4, true],
      [5, false],
      [10, false],
      [11, true],
    ] as const)
      expect(readByteFields(new Uint8Array([raw]), configured)[0].alarm).toBe(alarm);
  });

  it("rejects unknown schema, expression fields, bad types, dangerous keys and excessive fields", () => {
    for (const input of [
      null,
      [],
      {},
      { format: "other", fields: [] },
      { ...layout(), expression: "eval(1)" },
      layout(...Array.from({ length: 5 }, () => field())),
      { ...layout(), fields: [null] },
      layout({ ...field(), type: "f64" } as unknown as ByteField),
      layout({ ...field(), endian: "native" } as unknown as ByteField),
      { ...layout(), fields: [{ ...field(), script: "alert(1)" }] },
      JSON.parse('{"format":"rmuc-byte-layout/1","fields":[],"__proto__":{}}'),
    ])
      expect(() => parseByteLayout(input)).toThrow();
  });

  it("rejects invalid offsets, flags, decimals, coercions and alarm limits", () => {
    for (const patch of [
      { offset: -1 },
      { offset: 0.5 },
      { offset: 299 },
      { offset: 300 },
      { scale: Infinity },
      { scale: 1e10 },
      { precision: -1 },
      { precision: 7 },
      { precision: 0.5 },
      { bit: -1 },
      { bit: 16 },
      { bit: 1.5 },
      { bit: 0, type: "f32" },
      { label: "" },
      { label: "x".repeat(17) },
      { label: "a\nb" },
      { unit: "x".repeat(9) },
      { alarm: {} },
      { alarm: { min: NaN } },
      { alarm: { min: 2, max: 1 } },
      { offset: "0" },
      { scale: "1" },
      { alarm: { min: null } },
    ])
      expect(
        () => parseByteLayout(layout(field(patch as Partial<ByteField>))),
        JSON.stringify(patch)
      ).toThrow();
  });

  it("bounds JSON input and rejects malformed files before installing anything", () => {
    expect(() => decodeByteLayout("{")).toThrow();
    expect(() => decodeByteLayout(" ".repeat(MAX_BYTE_LAYOUT_JSON + 1))).toThrow();
    expect(decodeByteLayout(serializeByteLayout(emptyByteLayout()))).toEqual(emptyByteLayout());
  });

  it("isolates persisted layouts by season, alliance and robot and rejects corrupt stored settings", () => {
    const key = byteStorageKey(config);
    expect(byteStorageKey({ ...config, team: "blue" })).not.toBe(key);
    expect(byteStorageKey({ ...config, robot: "hero" })).not.toBe(key);
    expect(byteStorageKey({ ...config, season: 2026 })).not.toBe(key);
    const data = new Map<string, string>();
    const storage = {
      getItem: (name: string) => data.get(name) ?? null,
      setItem: (name: string, value: string) => {
        data.set(name, value);
      },
    };
    expect(loadByteLayout(storage, key).layout.fields).toEqual([]);
    saveByteLayout(storage, key, layout(field()));
    expect(loadByteLayout(storage, key).layout).toEqual(layout(field()));
    data.set(key, '{"format":"wrong","fields":[]}');
    expect(loadByteLayout(storage, key)).toMatchObject({
      layout: emptyByteLayout(),
      error: expect.any(String),
    });
    expect(() =>
      saveByteLayout(
        {
          setItem: () => {
            throw new Error("quota");
          },
        },
        key,
        layout()
      )
    ).toThrow("quota");
  });
});

describe("safe CustomByteBlock HUD eligibility", () => {
  it("rejects a corrupted packet timestamp rather than treating NaN as fresh", () => {
    const current = frame();
    current.raw.field!.packets.CustomByteBlock!.at = NaN;
    expect(freshCustomBytes(current)).toBeUndefined();
  });
  it("accepts fresh current-identity data, copies bytes and expires at the exact boundary", () => {
    const current = frame();
    const bytes = freshCustomBytes(current)!;
    expect([...bytes]).toEqual([0x10, 0x27]);
    bytes[0] = 0;
    expect(freshCustomBytes(current)?.[0]).toBe(0x10);
    expect(freshCustomBytes(frame(undefined, 3999))).toBeDefined();
    expect(freshCustomBytes(frame(undefined, 4000))).toBeUndefined();
    expect(freshCustomBytes(frame(undefined, 999))).toBeUndefined();
  });

  it("hides packets for another selected unit, mismatch, locked/legacy sources or invalid payloads", () => {
    const current = frame();
    expect(freshCustomBytes(current, "sentry")).toBeUndefined();
    expect(freshCustomBytes({ ...current, modern: false })).toBeUndefined();
    expect(freshCustomBytes({ ...current, source: "locked" })).toBeUndefined();
    expect(freshCustomBytes({ ...current, available: false })).toBeUndefined();
    expect(freshCustomBytes({ ...current, stale: true })).toBeUndefined();
    expect(freshCustomBytes({ ...current, now: NaN })).toBeUndefined();
    current.raw.field!.identityMismatch = 104;
    expect(freshCustomBytes(current)).toBeUndefined();
    for (const invalid of [
      new Uint8Array(301),
      new Int8Array(2),
      [0, 1],
      "AA==",
      null,
      undefined,
    ]) {
      const bad = frame();
      bad.raw.field!.packets.CustomByteBlock!.data = { data: invalid };
      expect(freshCustomBytes(bad)).toBeUndefined();
    }
  });

  it("renders escaped labels and unknown short values without displaying another robot's HUD", () => {
    const settings = layout(field({ label: "<温度>", unit: "°C" }));
    const current = frame(new Uint8Array([1]));
    const hud = renderToStaticMarkup(
      createElement(ByteHud, { frame: current, unit: { id: "infantry1" }, layout: settings })
    );
    expect(hud).toContain("&lt;温度&gt;");
    expect(hud).toContain("—");
    expect(hud).not.toContain("byte-alarm");
    expect(
      renderToStaticMarkup(
        createElement(ByteHud, { frame: current, unit: { id: "sentry" }, layout: settings })
      )
    ).toBe("");
    expect(
      renderToStaticMarkup(
        createElement(ByteHud, {
          frame: current,
          unit: { id: "infantry1" },
          layout: emptyByteLayout(),
        })
      )
    ).toBe("");
    const editor = renderToStaticMarkup(
      createElement(ByteSettings, { frame: frame(), layout: settings, onChange: () => {} })
    );
    expect(editor).toContain("10 27");
    expect(editor).toContain("100.00");
    expect(editor).toContain("导入 JSON");
  });
});

it("persists live editor changes, retains partial negative input and switches identity without leaking layouts", async () => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.removeItem(byteStorageKey(config));
  const blue = { ...config, team: "blue" as const };
  localStorage.removeItem(byteStorageKey(blue));
  let control: ReturnType<typeof useByteLayout> | undefined;
  function Harness({ team }: { team: "red" | "blue" }) {
    const state = useByteLayout({ ...config, team });
    control = state;
    return createElement(ByteSettings, {
      frame: frame(),
      layout: state.layout,
      onChange: state.update,
      error: state.error,
    });
  }
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(Harness, { team: "red" })));
    await act(async () => control!.update(layout(field())));
    const scale = [...container.querySelectorAll("label")]
      .find((label) => label.textContent?.startsWith("倍率"))!
      .querySelector("input")!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setValue.call(scale, "-");
      scale.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(scale.value).toBe("-");
    expect(control!.layout.fields[0].scale).toBe(0.01);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("倍率");
    await act(async () => {
      setValue.call(scale, "-0.1");
      scale.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(control!.layout.fields[0].scale).toBe(-0.1);
    expect(decodeByteLayout(localStorage.getItem(byteStorageKey(config))!).fields[0].scale).toBe(
      -0.1
    );
    await act(async () => root.render(createElement(Harness, { team: "blue" })));
    expect(control!.layout.fields).toEqual([]);
    await act(async () => root.render(createElement(Harness, { team: "red" })));
    expect(control!.layout.fields[0].scale).toBe(-0.1);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    localStorage.removeItem(byteStorageKey(config));
    localStorage.removeItem(byteStorageKey(blue));
  }
});
