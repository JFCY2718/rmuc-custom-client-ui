import { describe, expect, it } from "vitest";
import { mapIntentToEnvelope } from "./commandMapping";
import type { CommandIntent, CommandType } from "../../commands/commandIntent";

function makeIntent(type: CommandType, payload: CommandIntent["payload"] = {}): CommandIntent {
  return {
    id: "intent-1",
    type,
    label: type,
    payload,
    status: "pending",
    createdAt: 0,
    updatedAt: 0,
  };
}

describe("mapIntentToEnvelope", () => {
  it("maps every known CommandType to its official type and topic", () => {
    const cases: [CommandType, string][] = [
      ["PERFORMANCE_SELECT", "RobotPerformanceSelectionCommand"],
      ["PROJECTILE_EXCHANGE", "ProjectileExchangeCommand_UNVERIFIED"],
      ["AIR_SUPPORT", "AirSupportCommand"],
      ["DART_COMMAND", "DartCommand"],
      ["SENTRY_CONTROL", "SentryCtrlCommand"],
    ];

    for (const [type, officialType] of cases) {
      const result = mapIntentToEnvelope(makeIntent(type));
      expect(result.ok, type).toBe(true);
      if (result.ok) {
        expect(result.envelope.type).toBe(officialType);
        expect(result.envelope.topic).toBeTruthy();
      }
    }
  });

  it("rejects MAP_CLICK without numeric x/y", () => {
    const missing = mapIntentToEnvelope(makeIntent("MAP_CLICK", {}));
    expect(missing.ok).toBe(false);

    const wrongType = mapIntentToEnvelope(makeIntent("MAP_CLICK", { x: "1", y: 2 }));
    expect(wrongType.ok).toBe(false);
  });

  it("accepts MAP_CLICK with numeric x/y and keeps the payload as-is (no sourceIntentType)", () => {
    const result = mapIntentToEnvelope(makeIntent("MAP_CLICK", { x: 1, y: 2, source: "minimap" }));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.envelope.payload).toEqual({ x: 1, y: 2, source: "minimap" });
    }
  });

  it("tags non-MAP_CLICK commands with sourceIntentType", () => {
    const result = mapIntentToEnvelope(makeIntent("DART_COMMAND", { target: "outpost" }));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.envelope.payload).toEqual({
        target: "outpost",
        sourceIntentType: "DART_COMMAND",
      });
    }
  });

  it("rejects an unknown CommandType", () => {
    const result = mapIntentToEnvelope(makeIntent("NOT_A_REAL_TYPE" as CommandType));
    expect(result.ok).toBe(false);
  });

  it("gives each envelope a fresh id", () => {
    const a = mapIntentToEnvelope(makeIntent("DART_COMMAND"));
    const b = mapIntentToEnvelope(makeIntent("DART_COMMAND"));

    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) {
      expect(a.envelope.id).not.toBe(b.envelope.id);
    }
  });
});
