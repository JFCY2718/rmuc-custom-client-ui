import { describe, it, expect } from "vitest";
import { DOWNLINK_TOPICS } from "../../protocol/season27/wire";
import { TopicMonitor, TOPIC_INFO } from "./topicMonitor";

describe("2027 topic monitor", () => {
  it("lists all 23 topics including trigger-only and conditional ones without inventing observations", () => {
    const m = new TopicMonitor();
    const empty = m.snapshot(7000);
    expect(empty.map((r) => r.topic)).toEqual([...DOWNLINK_TOPICS]);
    expect(
      empty.every((r) => !r.received && r.ageMs === null && r.at === null && r.observedHz === null)
    ).toBe(true);
    expect(TOPIC_INFO.Event[1]).toBeNull();
    expect(TOPIC_INFO.Buff[1]).toBe("增益期间 1 Hz");
    expect(TOPIC_INFO.CustomByteBlock[1]).toBe(50);
  });
  it("uses only five complete seconds, handles bucket reuse and never retains packet bytes", () => {
    const m = new TopicMonitor();
    for (let t = 50; t < 8500; t += 20) m.record("CustomByteBlock", t);
    const sample = m.snapshot(8500).find((r) => r.topic === "CustomByteBlock");
    expect(sample).toEqual({
      topic: "CustomByteBlock",
      received: 423,
      at: 8490,
      ageMs: 10,
      observedHz: 50,
    });
    m.record("CustomByteBlock", 1030);
    expect(m.snapshot(8999).find((r) => r.topic === "CustomByteBlock")).toMatchObject({
      received: 424,
      at: 8490,
      ageMs: 509,
      observedHz: 50,
    });
    expect(m.snapshot(14000).find((r) => r.topic === "CustomByteBlock")?.observedHz).toBe(0);
  });
  it("ignores invalid timestamps, excludes partial start, and does not show negative ages", () => {
    const m = new TopicMonitor();
    for (const n of [NaN, Infinity, -1, 1.2]) m.record("GameStatus", n);
    m.record("GameStatus", 1100);
    m.record("GameStatus", 2000);
    expect(m.snapshot(1900)[0]).toMatchObject({
      received: 2,
      at: 2000,
      ageMs: null,
      observedHz: null,
    });
    expect(m.snapshot(6999)[0].observedHz).toBeNull();
    expect(m.snapshot(7000)[0].observedHz).toBe(0.2);
  });
});
