import { describe, it, expect } from "vitest";
import { TERMINAL_2027 } from "./liveTelemetry";
import { SessionHistory } from "./sessionHistory";
import type { TelemetryRecording } from "./recording";
const tape = (start: number, b64 = ""): TelemetryRecording => ({
  format: "rmuc-telemetry/1",
  config: { ...TERMINAL_2027 },
  entries: [
    [start, "GameStatus", b64],
    [start + 3000, "disconnect", ""],
  ],
});
describe("session history", () => {
  it("keeps three newest non-empty sessions and never shares mutable tapes", () => {
    const history = new SessionHistory();
    for (let id = 1; id <= 5; id++) history.remember(id, tape(id * 5000));
    history.remember(6, null);
    history.remember(7, { ...tape(7), entries: [[8, "disconnect", ""]] });
    expect(history.list().map((s) => s.id)).toEqual([5, 4, 3]);
    expect(history.list()[0]).toMatchObject({ start: 25000, duration: 3000, count: 2 });
    history.list()[0].config.team = "blue";
    history.read(4)!.entries[0][0] = 0;
    expect(history.list()[0].config.team).toBe("red");
    expect(history.read(4)!.entries[0][0]).toBe(20000);
    history.forget(4);
    expect(history.list().map((s) => s.id)).toEqual([5, 3]);
    expect(history.read(4)).toBeNull();
  });
  it("applies the total byte and entry limits across all previous sessions", () => {
    const history = new SessionHistory();
    const batch = Array.from(
      { length: 40000 },
      (_, n) => [n, "GameStatus", ""] as TelemetryRecording["entries"][number]
    );
    history.remember(1, { ...tape(0), entries: batch });
    history.remember(2, { ...tape(0), entries: batch });
    expect(history.list().map((s) => s.id)).toEqual([2]);
    for (let id = 3; id <= 4; id++) history.remember(id, tape(id, "A".repeat(7 * 1024 * 1024)));
    expect(history.list().map((s) => s.id)).toEqual([4]);
  });
});
