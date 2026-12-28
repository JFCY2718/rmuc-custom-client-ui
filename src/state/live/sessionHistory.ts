import type { SimulatorConfig } from "./liveTelemetry";
import type { TelemetryRecording } from "./recording";

export type PastSession = {
  id: number;
  start: number;
  duration: number;
  config: SimulatorConfig;
  count: number;
};

const MAX_PREVIOUS_SESSIONS = 3;
const MAX_PREVIOUS_BASE64 = 12 * 1024 * 1024;
const MAX_PREVIOUS_ENTRIES = 60000;

/** No local storage. Keep the last non-empty sessions available even after
 * a failed connection. Limits apply across all prior sessions combined. */
export class SessionHistory {
  private retained: { summary: PastSession; record: TelemetryRecording; bytes: number }[] = [];

  remember(id: number, record: TelemetryRecording | null) {
    if (!record?.entries.some(([, topic]) => topic !== "disconnect")) return;
    const start = record.entries[0][0];
    const summary: PastSession = {
      id,
      start,
      config: { ...record.config },
      duration: record.entries.at(-1)![0] - start,
      count: record.entries.length,
    };
    const bytes = record.entries.reduce((sum, entry) => sum + entry[2].length, 0);
    if (bytes > MAX_PREVIOUS_BASE64 || record.entries.length > MAX_PREVIOUS_ENTRIES) return;
    this.forget(id);
    // 'record' is a dedicated recorder snapshot, never shared with the UI.
    this.retained.unshift({ summary, record, bytes });
    let used = 0,
      entries = 0;
    const firstOverflow = this.retained.findIndex((item, index) => {
      used += item.bytes;
      entries += item.summary.count;
      return (
        index >= MAX_PREVIOUS_SESSIONS ||
        used > MAX_PREVIOUS_BASE64 ||
        entries > MAX_PREVIOUS_ENTRIES
      );
    });
    if (firstOverflow >= 0) this.retained.length = firstOverflow;
  }

  list() {
    return this.retained.map(({ summary }) => ({ ...summary, config: { ...summary.config } }));
  }

  read(id: number) {
    const item = this.retained.find((s) => s.summary.id === id);
    return item ? structuredClone(item.record) : null;
  }

  forget(id: number) {
    this.retained = this.retained.filter((item) => item.summary.id !== id);
  }
}
