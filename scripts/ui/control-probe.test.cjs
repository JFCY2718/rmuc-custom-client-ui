// @vitest-environment node
// Also runnable directly with node --test scripts/ui/control-probe.test.cjs.
const test = globalThis.test ?? require("node:test").test;
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { createConnection } = require("node:net");
const { setTimeout: delay } = require("node:timers/promises");
const mqtt = require("mqtt-packet");
const { createControlProbe } = require("./control-probe.cjs");

const allTopics = [
  "GameStatus",
  "GlobalUnitStatus",
  "GlobalLogisticsStatus",
  "GlobalSpecialMechanism",
  "Event",
  "RobotInjuryStat",
  "RobotRespawnStatus",
  "RobotStaticStatus",
  "RobotDynamicStatus",
  "RobotModuleStatus",
  "RobotPosition",
  "Buff",
  "PenaltyInfo",
  "RobotPathPlanInfo",
  "MapClickInfo",
  "RadarInfoToClient",
  "CustomByteBlock",
  "TechCoreMotionStateSync",
  "RobotPerformanceSelectionSync",
  "RuneStatusSync",
  "SentryStatusSync",
  "DartSelectTargetStatusSync",
  "SentryCtrlResult",
];
async function until(predicate, label) {
  const deadline = performance.now() + 2400;
  while (!predicate()) {
    if (performance.now() > deadline) assert.fail("Timed out waiting for " + label);
    await delay(10);
  }
}
async function connect(probe, id) {
  const socket = createConnection({ host: "127.0.0.1", port: probe.port });
  await once(socket, "connect");
  const parser = mqtt.parser();
  const received = [];
  const send = (...packets) => socket.write(Buffer.concat(packets.map((p) => mqtt.generate(p))));
  parser.on("packet", (p) => received.push(p));
  socket.on("data", (chunk) => parser.parse(chunk));
  const replies = (cmd) => received.filter((p) => p.cmd === cmd);
  const messages = (topic) => replies("publish").filter((p) => p.topic === topic);
  const subscribe = (topics) =>
    send(
      ...topics.map((topic, i) => ({
        cmd: "subscribe",
        qos: 1,
        messageId: i + 1,
        subscriptions: [{ topic, qos: 1 }],
      }))
    );
  const barrier = async () => {
    const before = replies("pingresp").length;
    send({ cmd: "pingreq" });
    await until(() => replies("pingresp").length > before, "PINGRESP");
  };
  send({ cmd: "connect", clientId: id, protocolVersion: 4, clean: true, keepalive: 15 });
  await until(() => replies("connack").length, "CONNACK");
  assert.equal(replies("connack")[0].returnCode, 0);
  assert.equal(replies("connack")[0].sessionPresent, false);
  return { socket, replies, messages, send, subscribe, barrier };
}

test("control peer grants individual subscriptions and pauses periodic traffic independently of pings", async () => {
  const p = await createControlProbe({ id: 103, deny: ["GlobalLogisticsStatus"] });
  try {
    const c = await connect(p, "103");
    c.subscribe(allTopics);
    await c.barrier();
    assert.deepEqual(p.clients, ["103"]);
    assert.deepEqual(
      p.subscriptions.map((s) => s.topic),
      allTopics
    );
    assert.deepEqual(
      c.replies("suback").map((x) => [x.messageId, ...x.granted]),
      allTopics.map((name, i) => [i + 1, name === "GlobalLogisticsStatus" ? 128 : 1])
    );
    assert.equal(c.messages("GlobalLogisticsStatus").length, 0);
    await until(
      () => c.messages("RobotStaticStatus").length >= 2 && c.messages("GameStatus").length >= 3,
      "periodic static and game data"
    );
    assert(c.messages("RobotDynamicStatus").length >= 3);
    assert(c.messages("CustomByteBlock").length > 1);
    p.pause(true);
    await c.barrier();
    const count = c.replies("publish").length;
    await delay(240);
    assert.equal(c.replies("publish").length, count);
    p.update({ id: 3, stage: 3, paused: true, alive: false, door: 2, target: 4, remaining: 5 });
    await c.barrier();
    assert.deepEqual(
      [...c.messages("RobotStaticStatus").at(-1).payload].slice(0, 8),
      [8, 1, 16, 0, 24, 2, 32, 3]
    );
    assert.deepEqual([...c.messages("DartSelectTargetStatusSync").at(-1).payload], [8, 4, 16, 2]);
    assert.deepEqual(
      [...c.messages("GameStatus").at(-1).payload].slice(8, 16),
      [40, 3, 48, 5, 56, 0, 64, 1]
    );
    p.pause(false);
    const prior = c.messages("GameStatus").length;
    await until(() => c.messages("GameStatus").length >= prior + 2, "resumed telemetry");
    assert.deepEqual(p.errors, []);
  } finally {
    await p.close();
  }
});

test("all nine real MQTT uplinks preserve explicit zero, negative int32, bytes and MQTT delivery flags", async () => {
  const p = await createControlProbe({ id: 106, ignorePuback: ["CommonCommand"] });
  try {
    p.pause(true);
    const c = await connect(p, "106");
    c.subscribe(allTopics);
    // Independent protobuf byte literals rather than the application or fixture encoder.
    const cases = [
      [
        "KeyboardMouseControl",
        [8, 254, ...Array(8).fill(255), 1, 16, 0, 24, 0, 32, 0, 40, 1, 48, 255, 255, 3, 56, 0],
      ],
      ["CustomControl", [10, 3, 39, 0, 255]],
      ["MapClickCmd", [8, 0, 18, 7, 101, 107, 0, 0, 0, 0, 0, 24, 1, 32, 3, 48, 2]],
      ["AssemblyCommand", [8, 0, 16, 1]],
      ["RobotPerformanceSelectionCommand", [24, 0]],
      ["CommonCommand", [8, 1, 16, 10]],
      ["RuneActivateCommand", [8, 1]],
      ["DartCommand", [16, 1]],
      ["DartCommand", [8, 1, 24, 1]],
      ["DartCommand", [16, 0]],
      ["SentryCtrlCommand", [8, 8]],
    ];
    c.send(
      ...cases.map(([topic, payload], i) => ({
        cmd: "publish",
        topic,
        payload: Buffer.from(payload),
        qos: i === 0 ? 0 : 1,
        messageId: i + 1,
        dup: i === 2,
        retain: i === 3,
      }))
    );
    await c.barrier();
    assert.deepEqual(
      p.packets.map((x) => x.topic),
      cases.map((x) => x[0])
    );
    assert.deepEqual(p.packets[0].data, {
      mouse_x: -2,
      mouse_y: 0,
      mouse_z: 0,
      left_button_down: false,
      right_button_down: true,
      mid_button_down: false,
      keyboard_value: 65535,
    });
    assert.deepEqual(p.packets[1].data, { data: Uint8Array.of(39, 0, 255) });
    assert.deepEqual(p.packets[2].data.robot_id, Uint8Array.of(101, 107, 0, 0, 0, 0, 0));
    assert.deepEqual(p.packets[3].data, { operation: 0, difficulty: 1 });
    assert.deepEqual(p.packets[4].data, { sentry_control: 0 });
    assert.deepEqual(p.packets[9].data, { open: false });
    assert(
      p.packets.every(
        (m, i) =>
          m.clientId === "106" &&
          m.qos === (i === 0 ? 0 : 1) &&
          m.dup === (i === 2) &&
          m.retain === (i === 3) &&
          m.at >= (p.packets[i - 1]?.at ?? 0)
      )
    );
    assert.deepEqual(
      c.replies("puback").map((a) => a.messageId),
      [2, 3, 4, 5, 7, 8, 9, 10, 11]
    );
    assert.deepEqual(
      c.messages("DartSelectTargetStatusSync").map((p) => [...p.payload]),
      [
        [8, 1, 16, 2],
        [8, 1, 16, 2],
        [8, 1, 16, 0],
      ]
    );
    assert.deepEqual([...c.messages("Event")[0].payload], [8, 9, 18, 3, 50, 44, 49]);
    assert.deepEqual([...c.messages("SentryCtrlResult")[0].payload], [8, 8, 16, 0]);
    assert.deepEqual(p.errors, []);
  } finally {
    await p.close();
  }
});

test("forced denied QoS 1 downlink and disconnect leave no retained traffic, peer accepts a new clean session", async () => {
  const p = await createControlProbe();
  try {
    const c = await connect(p, "3");
    p.deny.add("Event");
    c.subscribe(["Event"]);
    await c.barrier();
    p.publish("Event", { event_id: 11 });
    p.publish("Event", Uint8Array.of(8, 128), { force: true, retain: true, dup: true, qos: 1 });
    await c.barrier();
    assert.equal(c.messages("Event").length, 1);
    const msg = c.messages("Event")[0];
    assert.equal(msg.dup, true);
    assert.equal(msg.retain, true);
    assert.deepEqual([...msg.payload], [8, 128]);
    c.send({ cmd: "puback", messageId: msg.messageId });
    await c.barrier();
    assert.equal(p.acks[0].messageId, msg.messageId);
    const closed = once(c.socket, "close");
    p.drop();
    await closed;
    p.deny.clear();
    const next = await connect(p, "7");
    next.subscribe(["Event"]);
    await next.barrier();
    assert.deepEqual(p.clients, ["3", "7"]);
    assert.equal(next.messages("Event").length, 0);
    p.publish("Event", { event_id: 11 });
    await next.barrier();
    assert.equal(next.messages("Event").length, 1);
    assert.deepEqual(p.errors, []);
    const done = once(next.socket, "close");
    await Promise.all([p.close(), p.close(), done]);
  } finally {
    await p.close();
  }
});
