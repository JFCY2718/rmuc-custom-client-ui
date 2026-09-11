import { describe, expect, it, vi, afterEach } from "vitest";
import { CommandDispatcher } from "./commandDispatcher";
import type { CommandIntent, CommandType } from "../../commands/commandIntent";

function makeIntent(type: CommandType, payload: CommandIntent["payload"] = {}): CommandIntent {
  return {
    id: `intent-${type}`,
    type,
    label: type,
    payload,
    status: "pending",
    createdAt: 0,
    updatedAt: 0,
  };
}

describe("CommandDispatcher.dispatch", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("propagates mapping failures (e.g. MAP_CLICK without numeric x/y)", async () => {
    const dispatcher = new CommandDispatcher();
    const result = await dispatcher.dispatch(
      makeIntent("MAP_CLICK", { source: "test" }),
      "dev_official"
    );

    expect(result.ok).toBe(false);
    expect(result.reason).toContain("x 和 y");
  });

  it("always blocks ProjectileExchangeCommand_UNVERIFIED regardless of mode", async () => {
    for (const mode of ["mock", "dev_official"] as const) {
      const dispatcher = new CommandDispatcher();
      const result = await dispatcher.dispatch(makeIntent("PROJECTILE_EXCHANGE"), mode);
      expect(result.ok, mode).toBe(false);
      expect(result.reason, mode).toContain("未核对");
    }
  });

  it("blocks every command in official_locked mode", async () => {
    const dispatcher = new CommandDispatcher();
    const result = await dispatcher.dispatch(
      makeIntent("MAP_CLICK", { x: 1, y: 2 }),
      "official_locked"
    );

    expect(result.ok).toBe(false);
    expect(result.reason).toContain("official_locked");
  });

  it("mock mode is currently blocked too: no topic is allowedInOfficial yet", async () => {
    // Characterization test, not a policy statement: topicRegistry.ts hardcodes
    // allowedInOfficial=false for every topic until a real one is confirmed, and
    // the dispatcher only skips that check for "dev_official". So today "mock"
    // mode rejects the same way "official_locked" does for any topic-registered
    // command. If that's ever intentionally relaxed, this test should change
    // with it -- it exists so the change is a deliberate diff, not a surprise.
    const dispatcher = new CommandDispatcher();
    const result = await dispatcher.dispatch(makeIntent("MAP_CLICK", { x: 1, y: 2 }), "mock");

    expect(result.ok).toBe(false);
    expect(result.reason).toContain("不允许 official publish");
  });

  it("succeeds in dev_official mode, which skips the topic-allowed check", async () => {
    const dispatcher = new CommandDispatcher();
    const result = await dispatcher.dispatch(
      makeIntent("MAP_CLICK", { x: 10, y: 20 }),
      "dev_official"
    );

    expect(result.ok).toBe(true);
    expect(result.envelope?.type).toBe("MapClickCmd");
  });

  it("rate-limits repeated dispatches of the same command type", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const dispatcher = new CommandDispatcher();
    const first = await dispatcher.dispatch(
      makeIntent("MAP_CLICK", { x: 1, y: 1 }),
      "dev_official"
    );
    expect(first.ok).toBe(true);

    const second = await dispatcher.dispatch(
      makeIntent("MAP_CLICK", { x: 2, y: 2 }),
      "dev_official"
    );
    expect(second.ok).toBe(false);
    expect(second.reason).toContain("频率限制");

    // MapClickCmd's official minimum is 500ms (V2.0.0 §1.3.1: 云台手 map
    // downlink "两次发送间隔不得低于 0.5 秒"). Just under the limit must still
    // be rejected -- this guards the specific bug where the old 300ms
    // "conservative" default was actually *below* the official floor.
    vi.advanceTimersByTime(499);
    const tooSoon = await dispatcher.dispatch(
      makeIntent("MAP_CLICK", { x: 3, y: 3 }),
      "dev_official"
    );
    expect(tooSoon.ok).toBe(false);

    vi.advanceTimersByTime(1);
    const third = await dispatcher.dispatch(
      makeIntent("MAP_CLICK", { x: 4, y: 4 }),
      "dev_official"
    );
    expect(third.ok).toBe(true);
  });

  it("rate limit is keyed per official command type, not per CommandIntent id", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const dispatcher = new CommandDispatcher();
    await dispatcher.dispatch(makeIntent("MAP_CLICK", { x: 1, y: 1 }), "dev_official");
    // DART_COMMAND maps to a different official type (DartCommand), so it must
    // not be blocked by MAP_CLICK's rate limit.
    const dart = await dispatcher.dispatch(makeIntent("DART_COMMAND"), "dev_official");

    expect(dart.ok).toBe(true);
  });

  it("calls the injected publish/encode with the normalized payload and topic", async () => {
    const publish = vi.fn().mockResolvedValue(undefined);
    const encode = vi.fn().mockReturnValue(new Uint8Array([1, 2, 3]));
    const dispatcher = new CommandDispatcher({ publish, encode });

    const result = await dispatcher.dispatch(
      makeIntent("MAP_CLICK", { x: 5, y: 6 }),
      "dev_official"
    );

    expect(result.ok).toBe(true);
    expect(encode).toHaveBeenCalledTimes(1);
    expect(encode.mock.calls[0][0]).toBe("MapClickCmd");
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish.mock.calls[0][1]).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("still reports ok:true when the injected publish rejects (failure is swallowed, not surfaced)", async () => {
    // Characterization test: dispatch() catches publish errors and falls back
    // to "local simulation" logging, but always returns ok:true afterwards --
    // a real publish failure is currently invisible to the caller.
    const publish = vi.fn().mockRejectedValue(new Error("network down"));
    const encode = vi.fn().mockReturnValue(new Uint8Array([1]));
    const dispatcher = new CommandDispatcher({ publish, encode });

    const result = await dispatcher.dispatch(
      makeIntent("MAP_CLICK", { x: 1, y: 1 }),
      "dev_official"
    );

    expect(result.ok).toBe(true);
    expect(publish).toHaveBeenCalledTimes(1);
  });
});
