// A relative 100 ms interval can drift by tens of seconds over a match on Windows.
// Schedule against one monotonic origin. Late callbacks advance by the missed slots
// in one update, without broadcasting a burst of historical poses.
const periodMs = 100;
export function createSimulationClock(
  advance,
  { now = () => performance.now(), arm = setTimeout, cancel = clearTimeout } = {}
) {
  let origin,
    timer,
    nextSlot = 0;
  function poll() {
    if (origin === undefined) return;
    const slot = Math.floor((now() - origin) / periodMs);
    if (slot >= nextSlot) {
      const count = slot - nextSlot + 1;
      nextSlot = slot + 1;
      advance(count);
    }
    if (origin !== undefined) {
      const remaining = origin + periodMs * nextSlot - now();
      timer = arm(poll, Math.max(1, Math.ceil(remaining)));
    }
  }
  return {
    start() {
      if (origin !== undefined) return;
      nextSlot = 0;
      origin = now();
      poll();
    },
    stop() {
      origin = undefined;
      cancel(timer);
      timer = undefined;
    },
  };
}
