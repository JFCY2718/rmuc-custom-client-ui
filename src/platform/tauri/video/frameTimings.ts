// Count the local time from native reassembly to completion of drawImage.
// 0.1 ms buckets keep memory constant even when running for multiple matches.
const SCALE = 10;
const MAX_BIN = 1000 * SCALE;
export const DRAW_GAP_MS = 50;

export class FrameTimings {
  private readonly counts = new Uint32Array(MAX_BIN + 1);
  private count = 0;
  private lastDraw?: number;
  private gaps = 0;
  private longestGap: number | null = null;
  private slow = 0;

  add(ageMs: number, nowMs: number) {
    if (
      !Number.isFinite(ageMs) ||
      !Number.isFinite(nowMs) ||
      ageMs < 0 ||
      (this.lastDraw !== undefined && nowMs < this.lastDraw)
    )
      return;
    if (this.lastDraw !== undefined) {
      const gap = nowMs - this.lastDraw;
      if (gap > DRAW_GAP_MS) this.gaps++;
      this.longestGap = Math.max(gap, this.longestGap ?? 0);
    }
    this.lastDraw = nowMs;
    if (ageMs > 2000 / 60) this.slow++;
    this.count++;
    this.counts[Math.min(MAX_BIN, Math.ceil(ageMs * SCALE))]++;
  }

  snapshot() {
    const rank95 = Math.ceil(this.count * 0.95),
      rank99 = Math.ceil(this.count * 0.99);
    let p95: number | null = null,
      p99: number | null = null;
    // Saturated last bucket is reported as >=1000 ms in the UI.
    let seen = 0;
    if (this.count)
      for (let bin = 0; bin < this.counts.length; bin++) {
        seen += this.counts[bin];
        if (seen >= rank95 && p95 === null) p95 = bin / SCALE;
        if (seen >= rank99) {
          p99 = bin / SCALE;
          break;
        }
      }
    return {
      p95DrawFrameAgeMs: p95,
      p99DrawFrameAgeMs: p99,
      slowFrames: this.slow,
      drawGaps: this.gaps,
      longestDrawGapMs: this.longestGap,
    };
  }
}
