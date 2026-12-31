import { useSyncExternalStore } from "react";
import { useSimulatorStore } from "./useSimulatorStore";

type Source<T> = { getState: () => T; subscribe: (listener: () => void) => unknown };

/** Shows a fast store at a readable pace. A `routine` change waits for the next slot, anything
 * else is shown at once together with whatever was waiting. The source itself is never delayed. */
export function pacedStore<T>(
  source: Source<T>,
  routine: (next: T, shown: T) => boolean,
  interval: number
) {
  let shown = source.getState();
  let waiting = false;
  let slot: ReturnType<typeof setTimeout> | undefined;
  const readers = new Set<() => void>();
  const show = () => {
    clearTimeout(slot);
    waiting = false;
    slot = setTimeout(() => {
      slot = undefined;
      if (waiting) show();
    }, interval);
    shown = source.getState();
    for (const reader of readers) reader();
  };
  source.subscribe(() => {
    if (slot === undefined || !routine(source.getState(), shown)) show();
    else waiting = true;
  });
  return {
    read: () => shown,
    subscribe(reader: () => void) {
      readers.add(reader);
      return () => {
        readers.delete(reader);
      };
    },
  };
}

type Live = ReturnType<typeof useSimulatorStore.getState>;
/** What earlier readings are bound to. After a change they no longer apply. */
const binding = ({ telemetry: { field } }: Live) => [
  field?.identityMismatch,
  field?.projectionSince,
  field?.roundId,
  field?.packets.GameStatus?.data.current_stage,
];
const READINGS: readonly string[] = ["telemetry", "received", "malformed", "lastMalformed"];
/** Only new readings may wait. The link, authority, robot identity, round and stage may not. */
export function onlyReadings(next: Live, shown: Live) {
  const before = binding(shown);
  return (
    binding(next).every((value, i) => Object.is(value, before[i])) &&
    (Object.keys(next) as (keyof Live)[]).every(
      (key) => READINGS.includes(key) || Object.is(next[key], shown[key])
    )
  );
}
// A match brings about 80 packets a second. Redrawing for each one takes time from the video
// decoder on the same thread, and nobody can read faster than this.
const view = pacedStore(useSimulatorStore, onlyReadings, 50);

/** The live session for drawing. Checks before sending must read useSimulatorStore.getState(). */
export function useLiveView() {
  return useSyncExternalStore(view.subscribe, view.read);
}
