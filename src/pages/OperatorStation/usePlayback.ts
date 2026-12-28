import { useState, useEffect } from "react";
import { ROUND_LENGTH, TRAINING_START } from "../../state/live/training";

/** Wall time determines telemetry freshness. A monotonic clock advances training and replay. */
export function usePlayback(enabled: boolean, duration: number, review: boolean) {
  const [cursor, setTime] = useState(TRAINING_START);
  const [now, setNow] = useState(() => Date.now());
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const ended = review && cursor >= duration;
  useEffect(() => {
    if (!enabled) {
      const id = setInterval(() => setNow(Date.now()), 250);
      return () => clearInterval(id);
    }
    if (!playing || ended) return;
    let before = performance.now();
    const timer = setInterval(() => {
      const stamp = performance.now();
      const difference = stamp - before;
      before = stamp;
      setTime((t) => {
        const next = t + difference * speed;
        return review ? Math.min(next, duration) : next;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [enabled, playing, speed, duration, review, ended]);
  const time = Math.floor(review ? Math.min(duration, cursor) : cursor % ROUND_LENGTH);
  return {
    time,
    cycle: review ? 0 : Math.floor(cursor / ROUND_LENGTH),
    now,
    speed,
    setTime,
    setSpeed,
    playing: !ended && playing,
    setPlaying,
    toggle() {
      if (ended) {
        setTime(0);
        setPlaying(true);
      } else setPlaying((v) => !v);
    },
    seek(n: number) {
      if (ended) setPlaying(false);
      setTime(Math.max(0, Math.min(n, duration)));
    },
  };
}
export type PlayControl = ReturnType<typeof usePlayback>;
