import { describe, expect, it } from "vitest";
import {
  getRateLimitForCommand,
  getAllRatePolicies,
  MAP_CLICK_SEMI_AUTO_OPERATOR_MIN_INTERVAL_MS,
} from "./ratePolicy";

describe("ratePolicy — official V2.0.0 confirmed intervals", () => {
  it("MapClickCmd is 500ms, matching §1.3.1's 0.5s floor for the commander", () => {
    // Regression guard: this was 300ms as a "conservative default", which was
    // actually *below* the official minimum -- the opposite of conservative.
    expect(getRateLimitForCommand("MapClickCmd")).toBe(500);
    expect(getRateLimitForCommand("MapClickCmd")).toBeGreaterThanOrEqual(500);
  });

  it("exposes the stricter 3s floor for semi-auto robot operators", () => {
    // §1.3.1 defines a second, stricter tier. The client doesn't model operator
    // role yet, so this is exported for whoever wires that up.
    expect(MAP_CLICK_SEMI_AUTO_OPERATOR_MIN_INTERVAL_MS).toBe(3000);
  });

  it("'max 10Hz' commands resolve to a 100ms floor", () => {
    for (const name of [
      "RobotPerformanceSelectionCommand",
      "DartCommand",
      "SentryCtrlCommand",
      "AssemblyCommand",
      "CommonCommand",
      "HeroDeployModeEventCommand",
      "RuneActivateCommand",
    ]) {
      expect(getRateLimitForCommand(name), name).toBe(100);
    }
  });

  it("75Hz streams round UP to 14ms so the ceiling is never exceeded", () => {
    // 1000/75 = 13.33ms. 13ms would be 76.9Hz -- over the official 75Hz limit.
    for (const name of ["KeyboardMouseControl", "CustomControl"]) {
      expect(getRateLimitForCommand(name), name).toBe(14);
      expect(1000 / getRateLimitForCommand(name), name).toBeLessThanOrEqual(75);
    }
  });

  it("CustomByteBlock's 50Hz divides evenly to 20ms", () => {
    expect(getRateLimitForCommand("CustomByteBlock")).toBe(20);
    expect(1000 / 20).toBe(50);
  });

  it("AirSupportCommand stays TODO_VERIFY: the official table gives no rate ceiling", () => {
    const policy = getAllRatePolicies().find((p) => p.name === "AirSupportCommand");
    expect(policy).toBeDefined();
    expect(policy?.status).toBe("TODO_VERIFY");
    expect(policy?.minIntervalMs).toBe(300);
  });

  it("unknown commands fall back to the conservative 300ms default", () => {
    expect(getRateLimitForCommand("NotARealCommand")).toBe(300);
    // ProjectileExchangeCommand_UNVERIFIED isn't in the official table at all;
    // the dispatcher rejects it outright, but the fallback must still be safe.
    expect(getRateLimitForCommand("ProjectileExchangeCommand_UNVERIFIED")).toBe(300);
  });

  it("every CONFIRMED policy cites the official V2.0.0 source", () => {
    for (const policy of getAllRatePolicies()) {
      if (policy.status === "CONFIRMED") {
        expect(policy.source, policy.name).toContain("V2.0.0");
        expect(policy.evidenceStatus, policy.name).toBe("CONFIRMED");
      }
    }
  });

  it("no policy has a non-positive interval", () => {
    for (const policy of getAllRatePolicies()) {
      expect(policy.minIntervalMs, policy.name).toBeGreaterThan(0);
    }
  });
});
