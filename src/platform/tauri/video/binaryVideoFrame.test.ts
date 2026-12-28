import { describe, expect, it, vi } from "vitest";
import { parseBinaryVideoFrame } from "./binaryVideoFrame";
import { MAX_ACCESS_UNIT_BYTES } from "./hevcDecoder";

function envelope(payload = new Uint8Array([0, 0, 1, 38, 1, 128])) {
  const bytes = new ArrayBuffer(32 + payload.length),
    header = new DataView(bytes);
  header.setUint32(0, 0x524d5631);
  header.setUint16(4, 65535, true);
  header.setBigInt64(8, BigInt(Date.now() - 10), true);
  header.setFloat64(16, 3.5, true);
  header.setUint32(24, payload.length, true);
  new Uint8Array(bytes, 32).set(payload);
  return bytes;
}
describe("raw binary video transport", () => {
  it("retains sequence, sub-ms backend age and directly views the IPC buffer", () => {
    const bytes = envelope(),
      parsed = parseBinaryVideoFrame(bytes)!;
    expect(parsed.frame_number).toBe(65535);
    expect(parsed.backend_age_ms).toBe(3.5);
    expect(parsed.received_age_ms).toBeGreaterThanOrEqual(10);
    expect(parsed.data).toBeInstanceOf(Uint8Array);
    expect((parsed.data as Uint8Array).buffer).toBe(bytes);
    expect([...parsed.data]).toEqual([0, 0, 1, 38, 1, 128]);
    expect(parseBinaryVideoFrame(new ArrayBuffer(0))).toBeNull();
  });
  it("rejects mismatched versions, sizes, reserved fields and unsafe time metadata", () => {
    for (const change of [
      (view: DataView) => view.setUint8(0, 0),
      (view: DataView) => view.setUint8(6, 1),
      (view: DataView) => view.setUint32(24, 1, true),
      (view: DataView) => view.setFloat64(16, NaN, true),
      (view: DataView) => view.setFloat64(16, -1, true),
      (view: DataView) => view.setBigInt64(8, 9007199254740992n, true),
    ]) {
      const bytes = envelope();
      change(new DataView(bytes));
      expect(() => parseBinaryVideoFrame(bytes)).toThrow();
    }
    expect(() => parseBinaryVideoFrame(new ArrayBuffer(4))).toThrow();
    expect(() => parseBinaryVideoFrame(new ArrayBuffer(33 + MAX_ACCESS_UNIT_BYTES))).toThrow();
  });
  it("retains a monotonic lower bound when the system clock moves backwards", () => {
    const bytes = envelope();
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now - 10000);
    expect(parseBinaryVideoFrame(bytes)!.received_age_ms).toBe(3.5);
    vi.restoreAllMocks();
  });
});
