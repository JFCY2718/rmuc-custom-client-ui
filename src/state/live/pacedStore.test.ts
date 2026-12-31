import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import { onlyReadings, pacedStore } from "./pacedStore";
import { useSimulatorStore } from "./useSimulatorStore";

describe("paced drawing of live telemetry", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const setup = () => {
    const source = createStore(() => ({ reading: 0, link: "up" }));
    const view = pacedStore(source, (next, shown) => next.link === shown.link, 50);
    const draws: number[] = [];
    const stop = view.subscribe(() => draws.push(view.read().reading));
    return { source, view, draws, stop };
  };
  it("shows the first packet at once, then the latest one per slot", () => {
    const { source, view, draws } = setup();
    for (let reading = 1; reading <= 20; reading++) {
      source.setState({ reading });
      vi.advanceTimersByTime(10);
    }
    expect(draws).toEqual([1, 5, 10, 15, 20]);
    expect(source.getState().reading).toBe(20);
    expect(view.read()).toBe(source.getState());
    // Nothing is left waiting, and a quiet source causes no redraws.
    vi.advanceTimersByTime(500);
    expect(draws).toHaveLength(5);
  });
  it("shows a change of the link at once and drops the slot it replaced", () => {
    const { source, view, draws, stop } = setup();
    source.setState({ reading: 1 });
    source.setState({ reading: 2 });
    expect(view.read().reading).toBe(1);
    source.setState({ link: "down" });
    expect(view.read()).toEqual({ reading: 2, link: "down" });
    vi.advanceTimersByTime(200);
    expect(draws).toEqual([1, 2]);
    stop();
    source.setState({ link: "up" });
    expect(draws).toHaveLength(2);
  });
  it("lets only readings wait, never the link, the robot identity or the round", () => {
    const shown = useSimulatorStore.getState();
    const field = { packets: {}, enemies: {}, buffs: {}, lastSequence: 1 };
    const telemetry = { ...shown.telemetry, field };
    expect(onlyReadings({ ...shown, telemetry, received: 9, malformed: 1 }, shown)).toBe(true);
    expect(onlyReadings({ ...shown, connectionId: "next" }, shown)).toBe(false);
    expect(onlyReadings({ ...shown, status: "disconnected" }, shown)).toBe(false);
    for (const change of [{ identityMismatch: 101 }, { roundId: 2 }, { projectionSince: 5 }]) {
      const other = { ...telemetry, field: { ...field, ...change } };
      expect(onlyReadings({ ...shown, telemetry: other }, shown)).toBe(false);
    }
  });
});
