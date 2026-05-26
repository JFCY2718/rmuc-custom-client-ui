/**
 * 简单频率限制器
 *
 * 按 key 记录上次发送时间，判断是否满足最小间隔。
 * 不依赖外部库。
 */

export class RateLimiter {
  private lastSent = new Map<string, number>();

  canSend(key: string, intervalMs: number): boolean {
    const last = this.lastSent.get(key);
    if (last === undefined) return true;
    return Date.now() - last >= intervalMs;
  }

  markSent(key: string): void {
    this.lastSent.set(key, Date.now());
  }
}
