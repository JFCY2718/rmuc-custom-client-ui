import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { createControlState } from "./control-state.mjs";
import { createKeyboardReceiver, createSeason27Simulation } from "./season27-state.mjs";

const zero = Object.freeze({
  mouse_x: 0,
  mouse_y: 0,
  mouse_z: 0,
  left_button_down: false,
  right_button_down: false,
  mid_button_down: false,
  keyboard_value: 0,
});
const waiting = {
  state: "waiting",
  frames: 0,
  hz: 0,
  ageMs: null,
  neutral: null,
  stale: false,
  interruptions: 0,
  invalid: 0,
};

test("receipt rate is an actual trailing second, including the first second and repeated timestamps", () => {
  let time = 0;
  const receiver = createKeyboardReceiver(() => time);
  assert.deepEqual(receiver.snapshot(), waiting);
  for (let i = 0; i < 75; i++) {
    time = (i * 1000) / 75;
    receiver.observe(zero);
    assert.equal(receiver.snapshot().hz, i + 1);
  }
  time = 999.9;
  assert.equal(receiver.snapshot().hz, 75);
  time = 1000;
  assert.equal(receiver.snapshot().hz, 74);
  for (let i = 0; i < 2000; i++) receiver.observe(zero);
  assert.equal(receiver.snapshot().hz, 2074);
  time = 1999;
  assert.equal(receiver.snapshot().hz, 2000);
  time = 2000;
  assert.equal(receiver.snapshot().hz, 0);
  assert.equal(receiver.snapshot().frames, 2075);
  time = 12 * 3600 * 1000;
  assert.equal(receiver.snapshot().ageMs, time - 1000);
  assert.equal(receiver.snapshot().state, "stopped");
});

test("active neutral is distinct from a quiet final neutral, and only a nonzero cutoff counts as an interruption", () => {
  let time = 10;
  const receiver = createKeyboardReceiver(() => time);
  assert.equal(receiver.observe(zero), true);
  time += 119;
  assert.deepEqual(receiver.snapshot(), {
    ...waiting,
    frames: 1,
    hz: 1,
    ageMs: 119,
    neutral: true,
    state: "receiving",
  });
  time++;
  assert.equal(receiver.snapshot().state, "stopped");
  assert.equal(receiver.snapshot().stale, true);
  const held = { ...zero, right_button_down: true };
  assert.equal(receiver.observe(held), false);
  held.right_button_down = false;
  assert.equal(receiver.snapshot().neutral, false, "must not retain the original frame");
  time += 120;
  for (let i = 0; i < 3; i++)
    assert.deepEqual(receiver.snapshot(), {
      ...waiting,
      state: "interrupted",
      frames: 2,
      hz: 2,
      ageMs: 120,
      stale: true,
      neutral: false,
      interruptions: 1,
    });
  receiver.observe({ ...zero, keyboard_value: 65535 });
  time += 140;
  // No snapshots during the gap. The next arrival must still account for it.
  receiver.observe(zero);
  assert.equal(receiver.snapshot().interruptions, 2);
  assert.equal(receiver.snapshot().state, "receiving");
  time += 250;
  assert.equal(receiver.snapshot().state, "stopped");
  receiver.reset();
  assert.deepEqual(receiver.snapshot(), waiting);
});

test("every axis and button matters, and incomplete or malformed data cannot certify a release", () => {
  const receiver = createKeyboardReceiver(() => 42);
  for (const [key, value] of Object.entries(zero)) {
    const active = {
      ...zero,
      [key]: typeof value === "boolean" ? true : key === "keyboard_value" ? 32768 : -2147483648,
    };
    assert.equal(receiver.observe(active), false, key);
    const partial = { ...zero };
    delete partial[key];
    assert.equal(receiver.observe(partial), null, key);
    assert.equal(receiver.snapshot().state, "interrupted");
  }
  const malformed = [
    null,
    {},
    Object.create(zero),
    { ...zero, left_button_down: 0 },
    { ...zero, keyboard_value: -1 },
    { ...zero, keyboard_value: 65536 },
    { ...zero, keyboard_value: 1.25 },
    { ...zero, mouse_x: Infinity },
    { ...zero, mouse_y: 2147483648 },
    { ...zero, mouse_z: -2147483649 },
  ];
  for (const bad of malformed) assert.equal(receiver.observe(bad), null);
  const invalid = Object.keys(zero).length + malformed.length;
  assert.deepEqual(receiver.snapshot(), {
    ...waiting,
    frames: 7,
    hz: 7,
    ageMs: 0,
    invalid,
    state: "interrupted",
  });
  assert.equal(receiver.observe(zero), true);
  assert.equal(receiver.snapshot().neutral, true);
  assert.equal(receiver.snapshot().invalid, invalid);
});

test("the control page renders receiver transitions, never claims an offline release, and stays compatible with 2026", async (t) => {
  const html = readFileSync(new URL("control.html", import.meta.url), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://127.0.0.1:18080/" });
  const { window } = dom;
  t.after(() => window.close());
  let time = 0;
  const receiver = createKeyboardReceiver(() => time);
  const sim = createSeason27Simulation();
  const legacy = { ...createControlState().snapshot(), team: "red", robotId: 3, mqttPort: 1883 };
  let next = legacy;
  const snapshot = () => ({
    ...legacy,
    season: "2027",
    mqttPort: 3333,
    ...sim.control.snapshot(),
    overview: {
      ...sim.overview,
      clients: 1,
      uplinks: 2,
      commands: [{ topic: "CommonCommand", count: 2, at: 1_000_000 }],
      keyboard: receiver.snapshot(),
    },
  });
  const timers = new Map();
  let serial = 0;
  window.setTimeout = (fn, ms) => {
    timers.set(++serial, { fn, ms });
    return serial;
  };
  window.clearTimeout = (id) => timers.delete(id);
  const advance = async (delay) => {
    const item = [...timers].find(([, task]) => task.ms === delay);
    assert(item, "No timer scheduled for " + delay);
    timers.delete(item[0]);
    await item[1].fn();
  };
  window.fetch = async (path) => {
    assert.equal(path, "/api/state");
    if (!next) throw new Error("Offline");
    return { ok: true, json: async () => next };
  };
  window.AbortSignal.timeout = () => new window.AbortController().signal;
  const find = (id) => window.document.getElementById(id);
  const text = (id) => find(id).textContent;
  window.eval(window.document.querySelector("script").textContent);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(text("season"), "2026");
  assert(find("keyboard").hidden && find("commands").hidden && !find("guide").hidden);
  next = snapshot();
  await advance(1000);
  assert(!find("keyboard").hidden && !find("commands").hidden && find("guide").hidden);
  assert.equal(text("keyboard-state"), "等待首帧");
  assert.match(text("traffic"), /补给与复活.*× 2/);
  const draft = find("form").elements.economy;
  draft.value = "461";
  draft.dispatchEvent(new window.Event("input"));
  receiver.observe({ ...zero, mouse_x: 99999991 });
  next = snapshot();
  await advance(250);
  assert.equal(text("keyboard-state"), "接收中");
  assert.equal(text("keyboard-rate"), "1 Hz");
  assert.equal(text("keyboard-frames"), "1");
  assert.equal(text("keyboard-neutral"), "非零");
  assert.doesNotMatch(text("keyboard"), /99999991|mouse_x|keyboard_value/);
  time += 150;
  next = snapshot();
  await advance(250);
  assert.equal(text("keyboard-state"), "异常中断 · 未归零");
  assert.equal(text("keyboard-age"), "150 ms · 过期");
  assert.match(text("keyboard-alert"), /非零中断 1 次/);
  receiver.observe(zero);
  time += 200;
  next = snapshot();
  await advance(250);
  assert.equal(text("keyboard-state"), "归零后停流");
  assert.equal(text("keyboard-neutral"), "已归零");
  receiver.observe({});
  next = snapshot();
  await advance(250);
  assert.equal(text("keyboard-state"), "异常帧 · 归零未知");
  assert.match(text("keyboard-alert"), /异常帧 1 条/);
  assert.equal(draft.value, "461");
  assert.equal(text("dirty"), "1 项待应用");
  await advance(1000);
  assert.equal(text("keyboard-state"), "控制页数据过期");
  assert.equal(text("keyboard-neutral"), "—");
  next = null;
  await advance(250);
  assert.equal(text("keyboard-rate"), "—");
  assert.equal(text("keyboard-frames"), "—");
  assert.match(text("keyboard-alert"), /无法核实/);
  assert(find("pause").disabled);
  next = legacy;
  await advance(1000);
  assert(find("keyboard").hidden && !find("guide").hidden);
  assert(!find("pause").disabled);
});
