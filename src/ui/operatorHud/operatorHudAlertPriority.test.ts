import { describe, expect, it } from "vitest";
import { getAlertLevelColor, PRIORITY_COLORS } from "./operatorHudAlertPriority";

describe("getAlertLevelColor", () => {
  it("maps each alert level to the same color used in the priority legend", () => {
    expect(getAlertLevelColor("critical")).toBe(PRIORITY_COLORS.CRITICAL);
    expect(getAlertLevelColor("error")).toBe(PRIORITY_COLORS.HIGH);
    expect(getAlertLevelColor("warning")).toBe(PRIORITY_COLORS.MEDIUM);
    expect(getAlertLevelColor("info")).toBe(PRIORITY_COLORS.INFO);
  });

  it("HIGH color is a single source of truth (regression: a duplicated inline mapping once used #c0392b for 'error' instead of PRIORITY_COLORS.HIGH)", () => {
    expect(getAlertLevelColor("error")).toBe(PRIORITY_COLORS.HIGH);
    expect(getAlertLevelColor("error")).not.toBe("#c0392b");
  });
});
