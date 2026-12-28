// @vitest-environment node
// No desktop, subprocess, or sockets. Only test the independent wire checks.
const test = globalThis.test ?? require("node:test").test;
const assert = require("node:assert/strict");
const {
  rows,
  lastRow,
  checkWindow,
  summarize,
  checkSummary,
  verifyDiagnostic,
} = require("./soak-driving.cjs");

const packet = (at, mask = 0, [mouse_x, mouse_y, mouse_z] = [0, 0, 0]) => ({
  at,
  topic: "KeyboardMouseControl",
  qos: 1,
  retain: false,
  dup: false,
  clientId: "3",
  data: {
    keyboard_value: mask & 0xffff,
    left_button_down: !!(mask & 65536),
    right_button_down: !!(mask & 131072),
    mid_button_down: !!(mask & 262144),
    mouse_x,
    mouse_y,
    mouse_z,
  },
});

test("complete cycle covers all 16 bits, both modifiers, three buttons, motion and held Escape", () => {
  const masks = {
    w: 1,
    s: 2,
    a: 4,
    d: 8,
    ShiftLeft: 16,
    ShiftRight: 16,
    ControlLeft: 32,
    ControlRight: 32,
    q: 64,
    e: 128,
    r: 256,
    f: 512,
    g: 1024,
    z: 2048,
    x: 4096,
    c: 8192,
    v: 16384,
    b: 32768,
    left: 65536,
    right: 131072,
    middle: 262144,
  };
  const delta = {
    ne: [32, 24, 0],
    nw: [-32, 24, 0],
    se: [32, -24, 0],
    sw: [-32, -24, 0],
    forward: [0, 0, 120],
    back: [0, 0, -120],
  };
  const observed = new Set();
  let before = 0;
  for (const row of [...rows, lastRow]) {
    for (const action of row) {
      const bit = delta[action] ? 0 : masks[action.slice(1)];
      const after = bit ? before ^ bit : before;
      const window = [
        packet(0),
        packet(6, before),
        packet(20, after, delta[action]),
        packet(34, after),
      ];
      const response = checkWindow(window, { action, index: 1, at: 1, before });
      assert.equal(response.ms, 19);
      assert.equal(response.after, after);
      observed.add(action);
      before = after;
    }
    if (row !== lastRow) assert.equal(before, 0);
  }
  for (const k of Object.keys(masks)) assert(observed.has("+" + k) && observed.has("-" + k), k);
  for (const d of Object.keys(delta)) assert(observed.has(d), d);
  assert.equal(before, 65553);
  const stop = { action: "escape", index: 0, at: 100, before };
  assert.equal(checkWindow([packet(105, before), packet(118)], stop).ms, 18);
  assert.throws(() => checkWindow([packet(115), packet(129)], stop), /after final neutral/);
  assert.throws(() => checkWindow([packet(105, before)], stop), /No response/);
  assert.throws(() => checkWindow([packet(105)], { ...stop, before: 0 }), /held controls/);
});

test("rejects wrong MQTT envelope, held-state replay, stale movement and inverted axes", () => {
  const ask = { index: 0, action: "+w", at: 2, before: 0 };
  for (const patch of [
    { qos: 0 },
    { dup: true },
    { retain: true },
    { topic: "MapClickCmd" },
    { clientId: "103" },
    { at: 1 },
  ])
    assert.throws(() => checkWindow([{ ...packet(20, 1), ...patch }], ask));
  assert.throws(() => checkWindow([packet(20, 1), packet(34)], ask), /held state/);
  assert.throws(() => checkWindow([packet(20, 1, [1, 0, 0])], ask), /motion/);
  const wheel = packet(20, 0, [0, 0, -120]);
  assert.throws(() => checkWindow([wheel, wheel], { ...ask, action: "back" }), /replayed motion/);
  assert.throws(() => checkWindow([wheel], { ...ask, action: "forward" }), /Relative movement/);
  assert.throws(() => checkWindow([packet(20)], { ...ask, action: "ne" }), /No response/);
});

test("timings use first-to-last intervals, order statistics, pacing and interruption gates", () => {
  const packets = Array.from({ length: 1101 }, (_, i) => packet(i * 14));
  const responses = Array.from({ length: 100 }, (_, i) => ({
    kind: ["key", "move", "button", "wheel"][i % 4],
    ms: i === 0 ? 86 : 12,
  }));
  const summary = summarize(packets, responses);
  assert.equal(summary.hz, 71.429);
  assert.equal(summary.gapMs.p99, 14);
  assert.equal(summary.responseMs.p99, 12);
  assert.equal(summary.responseMs.p999, 86);
  assert.equal(summary.responseByKindMs.key.max, 86);
  checkSummary(summary, 15);
  assert.throws(() => checkSummary(summary, 16), /Short drive/);
  assert.throws(() => checkSummary({ ...summary, frames: 1160 }, 15), /Above 75/);
  packets[1100].at += 110;
  assert.throws(() => checkSummary(summarize(packets, responses), 15), /interrupted/);
  responses[0].ms = 130;
  packets[1100].at -= 110;
  assert.throws(() => checkSummary(summarize(packets, responses), 15), /Slow input/);
});

test("the exported diagnostic must confirm every frame, including both final neutrals", () => {
  const d = {
    source: "localhost-rehearsal",
    status: "connected",
    config: { season: 2027, source: "simulator" },
    reconnects: 0,
    malformed: 0,
    dropped: 0,
    topics: Array(23).fill({}),
    video: { source: "simulator", status: "playing" },
    control: {
      real: false,
      robot: 3,
      stage: 4,
      subscriptions: 23,
      commands: 0,
      driving: false,
      armed: true,
      frames: 700,
      inputAcked: 700,
      pendingInputs: 0,
      release: "归零帧已获代理确认",
      longestGapMs: 15,
    },
  };
  verifyDiagnostic(d, 700, false);
  for (const patch of [
    { real: true },
    { driving: true },
    { frames: 699 },
    { inputAcked: 698 },
    { release: "归零已发送，等待代理确认" },
    { pendingInputs: 1 },
  ])
    assert.throws(() =>
      verifyDiagnostic({ ...d, control: { ...d.control, ...patch } }, 700, false)
    );
  d.video.status = "stalled";
  assert.throws(() => verifyDiagnostic(d, 700, true));
  d.control.armed = false;
  verifyDiagnostic(d, 700, true);
});
