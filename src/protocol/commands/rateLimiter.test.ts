import { describe, expect, it, vi, afterEach } from "vitest";
import { RateLimiter } from "./rateLimiter";

describe("RateLimiter", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("允许某个 key 的首次发送", () => {
    const limiter = new RateLimiter();
    expect(limiter.canSend("MapClickCmd", 1000)).toBe(true);
  });

  it("在最小间隔内拒绝，达到间隔后放行", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const limiter = new RateLimiter();
    limiter.markSent("MapClickCmd");

    expect(limiter.canSend("MapClickCmd", 1000)).toBe(false);

    vi.advanceTimersByTime(999);
    expect(limiter.canSend("MapClickCmd", 1000)).toBe(false);

    // 边界：间隔恰好达到即放行（实现用的是 >=）
    vi.advanceTimersByTime(1);
    expect(limiter.canSend("MapClickCmd", 1000)).toBe(true);
  });

  it("不同 key 之间互不影响", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const limiter = new RateLimiter();
    limiter.markSent("DartCommand");

    expect(limiter.canSend("DartCommand", 5000)).toBe(false);
    expect(limiter.canSend("SentryCtrlCommand", 5000)).toBe(true);
  });

  it("间隔为 0 时不限流", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const limiter = new RateLimiter();
    limiter.markSent("Event");

    expect(limiter.canSend("Event", 0)).toBe(true);
  });
});
