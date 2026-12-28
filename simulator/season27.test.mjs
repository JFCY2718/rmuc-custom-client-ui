import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import net from "node:net";
import { unusedPort } from "../scripts/test/loopback.mjs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import protobuf from "protobufjs";
import mqttPacket from "mqtt-packet";
import { createSeason27Simulation, UPLINK_2027 } from "./season27-state.mjs";

const root = protobuf.parse(
  readFileSync(new URL("../src/protocol/season27/rmuc_2027.proto", import.meta.url), "utf8"),
  { keepCase: true }
).root;
const typeFor = (topic) => root.lookupType("rmuc.season27." + topic);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, timeout = 5000) {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("Timed out");
    await delay(20);
  }
}
function advance(sim, count) {
  const latest = {};
  for (let i = 0; i < count; i++)
    for (const packet of sim.step()) {
      assert.equal(typeFor(packet.topic).verify(packet.data), null, packet.topic);
      latest[packet.topic] = packet.data;
    }
  return latest;
}
const result = (packets) => packets.find((p) => p.topic === "SentryCtrlResult").data.result_code;

test("explicit EN radar order adds two slots but leaves ground health at eight", () => {
  const ten = advance(createSeason27Simulation({ radarSlots: 10 }), 1);
  assert.equal(ten.RadarInfoToClient.RadarSingleRobotInfo.length, 10);
  assert.equal(ten.GlobalUnitStatus.robot_health.length, 8);
  assert.equal(
    advance(createSeason27Simulation(), 1).RadarInfoToClient.RadarSingleRobotInfo.length,
    8
  );
  assert.throws(() => createSeason27Simulation({ radarSlots: 9 }));
});
test("all 2027 identities have opening attributes; commander has no fabricated ground statistics", () => {
  for (const team of ["red", "blue"])
    for (const robot of [1, 3, 4, 6, 7]) {
      const sim = createSeason27Simulation({ team, robot });
      const packets = advance(sim, 1),
        stat = packets.RobotStaticStatus;
      assert.equal(stat.robot_id, robot + (team === "blue" ? 100 : 0));
      assert.equal(packets.SentryStatusSync.posture_id, 3);
      if (robot === 6) {
        assert.equal(stat.max_health, undefined);
        assert.deepEqual(packets.RobotDynamicStatus, {});
        assert.equal(packets.RobotPosition.robot_id, team === "blue" ? 107 : 7);
      } else {
        assert.equal(stat.max_health, robot === 1 || robot === 7 ? 400 : 200);
        assert.equal(stat.max_heat, robot === 1 ? 0 : robot === 7 ? 260 : 40);
        assert.equal(stat.heat_cooldown_rate, robot === 1 ? 0 : robot === 7 ? 30 : 12);
        assert.equal(stat.max_power, robot === 1 ? 50 : robot === 7 ? 100 : 45);
      }
      assert.deepEqual(
        packets.GlobalUnitStatus.robot_health,
        [400, 200, 200, 400, 400, 200, 200, 400]
      );
      assert.deepEqual(packets.GlobalUnitStatus.robot_bullets, [0, 0, 0, 300]);
    }
});

test("selection immediately synchronizes infantry limits and independent sentry control mode", () => {
  const sim = createSeason27Simulation({ robot: 3 });
  sim.control.update({ health: 100, ammo: 4 });
  const reply = sim.handle("RobotPerformanceSelectionCommand", {
    shooter: 2,
    chassis: 2,
    sentry_control: 1,
  });
  const stat = reply.find((p) => p.topic === "RobotStaticStatus").data;
  assert.equal(stat.max_health, 150);
  assert.equal(stat.max_power, 60);
  assert.equal(stat.max_heat, 170);
  assert.equal(stat.heat_cooldown_rate, 5);
  assert.equal(sim.control.snapshot().health, 100);
  assert.deepEqual(
    reply.find((p) => p.topic === "GlobalUnitStatus").data.robot_health.slice(0, 4),
    [400, 100, 200, 200]
  );
  sim.handle("RobotPerformanceSelectionCommand", { chassis: 1 });
  assert.equal(sim.control.snapshot().health, 150);
  const sentry = createSeason27Simulation({ robot: 7 });
  const sentryReply = sentry.handle("RobotPerformanceSelectionCommand", { sentry_control: 1 });
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(sentryReply.find((p) => p.topic === "RobotStaticStatus").data).filter(
        ([key]) => ["max_health", "max_heat", "max_power", "heat_cooldown_rate"].includes(key)
      )
    ),
    { max_health: 200, max_heat: 100, max_power: 60, heat_cooldown_rate: 10 }
  );
});

test("sentry replenishment and delayed heal always target allied #7, never connected infantry", () => {
  const sim = createSeason27Simulation({ robot: 3, sentryHealth: 100, sentryAmmo: 9 });
  sim.control.update({ health: 120, ammo: 4, economy: 1000 });
  const own = sim.control.snapshot();
  assert.equal(result(sim.handle("SentryCtrlCommand", { command_id: 4 })), 0);
  assert.equal(result(sim.handle("SentryCtrlCommand", { command_id: 3 })), 0);
  const reply = sim.handle("SentryCtrlCommand", { command_id: 1 });
  assert.equal(result(reply), 0);
  assert.equal(
    reply.some((p) => p.topic === "RobotDynamicStatus"),
    false
  );
  assert.equal(reply.find((p) => p.topic === "GlobalUnitStatus").data.robot_bullets[3], 19);
  const updated = advance(sim, 66).GlobalUnitStatus;
  assert.equal(updated.robot_health[3], 340);
  assert.equal(updated.robot_bullets[3], 119);
  assert.equal(sim.control.snapshot().health, own.health);
  assert.equal(sim.control.snapshot().ammo, own.ammo);
  assert.equal(sim.control.snapshot().economy, 850);
});

test("sentry respawn checks death and progress, restores 10% for free and full HP when paid", () => {
  const sim = createSeason27Simulation({ robot: 3, sentryHealth: 0 });
  assert.equal(result(sim.handle("SentryCtrlCommand", { command_id: 5 })), 1);
  assert.equal(sim.control.snapshot().economy, 250);
  advance(sim, 104);
  const revived = sim.handle("SentryCtrlCommand", { command_id: 5 });
  assert.equal(result(revived), 0);
  assert.equal(revived.find((p) => p.topic === "GlobalUnitStatus").data.robot_health[3], 40);
  assert.equal(sim.control.snapshot().health, 200);
  const paid = createSeason27Simulation({ robot: 7, sentryHealth: 0 });
  assert.equal(result(paid.handle("SentryCtrlCommand", { command_id: 6 })), 0);
  assert.equal(paid.control.snapshot().health, 400);
  paid.control.update({ health: 0 });
  assert.equal(advance(paid, 1).RobotRespawnStatus.total_respawn_progress, 30);
  const semi = createSeason27Simulation({ robot: 7, sentryHealth: 0 });
  semi.handle("RobotPerformanceSelectionCommand", { sentry_control: 1 });
  assert.equal(result(semi.handle("SentryCtrlCommand", { command_id: 6 })), 0);
  assert.equal(semi.control.snapshot().health, 200);
  assert.equal(semi.control.snapshot().economy, 250);
});

test("sentry posture observes 5s cooldown, 15s per powered posture and 180s weakening", () => {
  const sim = createSeason27Simulation({ robot: 3 });
  sim.control.update({ economy: 1000 });
  assert.equal(result(sim.handle("SentryCtrlCommand", { command_id: 11 })), 0);
  assert.equal(result(sim.handle("SentryCtrlCommand", { command_id: 7 })), 1);
  assert.equal(advance(sim, 153).SentryStatusSync.is_powered, false);
  assert.equal(result(sim.handle("SentryCtrlCommand", { command_id: 11 })), 1);
  assert.equal(result(sim.handle("SentryCtrlCommand", { command_id: 12 })), 0);
  const idle = createSeason27Simulation({ speed: 100 });
  assert.equal(advance(idle, 21).SentryStatusSync.is_weakened, true);
});

test("commander can configure sentry without own ground fields; death cancels a queued remote delivery", () => {
  const commander = createSeason27Simulation({ robot: 6, team: "blue" });
  const response = commander.handle("RobotPerformanceSelectionCommand", { sentry_control: 1 });
  assert.equal(response.find((p) => p.topic === "RobotStaticStatus").data.robot_id, 106);
  assert.equal(
    response.some((p) => p.topic === "RobotDynamicStatus"),
    false
  );
  assert.throws(() => commander.handle("CommonCommand", { cmd_type: 1, param: 10 }), /commander/);
  const sim = createSeason27Simulation({ robot: 7, sentryHealth: 100, sentryAmmo: 9 });
  assert.equal(result(sim.handle("SentryCtrlCommand", { command_id: 3 })), 0);
  advance(sim, 20);
  sim.control.update({ health: 0 });
  assert.equal(result(sim.handle("SentryCtrlCommand", { command_id: 6 })), 0);
  advance(sim, 66);
  assert.equal(sim.control.snapshot().ammo, 9);
});

test("four-level assembly unlocks by time and prior level, projects heavy attributes and explicit four-level fields", () => {
  const sim = createSeason27Simulation({ robot: 1, speed: 100 });
  const complete = (difficulty) => {
    sim.handle("AssemblyCommand", { operation: 0, difficulty });
    return sim.handle("AssemblyCommand", { operation: 1, difficulty });
  };
  complete(1);
  assert.equal(sim.control.snapshot().health, 450);
  assert.throws(() => complete(2), /unlocked/);
  advance(sim, 6);
  complete(2);
  assert.equal(sim.control.snapshot().health, 500);
  advance(sim, 6);
  const level3 = complete(3).find((p) => p.topic === "RobotStaticStatus").data;
  assert.equal(level3.max_health, 600);
  assert.equal(level3.max_heat, 300);
  assert.equal(level3.heat_cooldown_rate, 100);
  assert.equal(level3.level, 10);
  advance(sim, 6);
  const core = sim
    .handle("AssemblyCommand", { operation: 0, difficulty: 4 })
    .find((p) => p.topic === "TechCoreMotionStateSync").data;
  assert.equal(core.maximum_difficulty_level, 4);
  assert.equal(core.remain_time_all, 45);
  assert.equal(core.remain_time_step, undefined);
  const timeout = advance(sim, 5);
  assert.equal(timeout.Event.param, "2");
  assert.equal(timeout.TechCoreMotionStateSync.basic_state, 1);
  assert.throws(() => sim.handle("AssemblyCommand", { operation: 1, difficulty: 4 }), /first/);
});

test("2027 lifecycle covers all stages, all telemetry fields serialize, eight ordered health values", () => {
  const sim = createSeason27Simulation({
    team: "blue",
    robot: 7,
    scenario: "lifecycle",
    speed: 30,
  });
  const topics = new Set(),
    stages = new Set();
  for (let i = 0; i < 220; i++)
    for (const { topic, data } of [
      ...sim.step(),
      ...Array.from({ length: 5 }, () => sim.sampleBytes()),
    ]) {
      topics.add(topic);
      assert.equal(typeFor(topic).verify(data), null, topic);
      const decoded = typeFor(topic).decode(typeFor(topic).encode(data).finish());
      if (topic === "GameStatus") stages.add(decoded.current_stage);
      if (topic === "GlobalUnitStatus") {
        assert.equal(decoded.robot_health.length, 8);
        assert.equal(decoded.robot_health[3], 400);
        assert.equal(decoded.outpost_R_status, 4);
        assert.equal(decoded.outpost_B_status, 1);
      }
      if (topic === "RobotPathPlanInfo") {
        assert.equal(decoded.offset_x.length, 49);
        assert.equal(decoded.sender_id, 107);
      }
    }
  assert.deepEqual([...stages], [0, 1, 2, 3, 4, 5]);
  assert.equal(topics.size, 22); // SentryCtrlResult is emitted only after a command.
  sim.control.update({ paused: true });
  assert.equal(sim.sampleBytes(), undefined);
  assert.deepEqual(sim.step(), []);
  sim.control.update({ paused: false });
  assert.deepEqual([...sim.sampleBytes().data.data], [0x27, (220 * 5) & 255, 0, 255]);
  const commander = createSeason27Simulation({ team: "blue", robot: 6 });
  assert.equal(commander.id, 106);
  assert.equal(
    commander.step().find((p) => p.topic === "GlobalUnitStatus").data.robot_health.length,
    8
  );
});

test("all nine uplinks have local processing, formal sentry result and reject/drop modes", () => {
  const sim = createSeason27Simulation({ robot: 7 });
  const inputs = {
    KeyboardMouseControl: { mouse_x: -1, keyboard_value: 0, left_button_down: false },
    CustomControl: { data: Buffer.from([0, 255]) },
    MapClickCmd: {
      robot_id: Buffer.from([7, 0, 0, 0, 0, 0, 0]),
      is_send_all: 2,
      mode: 1,
      type: 1,
      map_x: 0,
      map_y: 0,
    },
    AssemblyCommand: { operation: 0, difficulty: 1 },
    RobotPerformanceSelectionCommand: { shooter: 2, chassis: 1, sentry_control: 1 },
    CommonCommand: { cmd_type: 1, param: 10 },
    RuneActivateCommand: { activate: 1 },
    DartCommand: { target_id: 2, open: true, launch_confirm: true },
    SentryCtrlCommand: { command_id: 10 },
  };
  assert.deepEqual(Object.keys(inputs), UPLINK_2027);
  for (const [topic, data] of Object.entries(inputs)) {
    assert.equal(typeFor(topic).verify(data), null);
    for (const result of sim.handle(topic, data))
      assert.equal(typeFor(result.topic).verify(result.data), null);
  }
  assert.equal(sim.control.snapshot().ammo, 310);
  assert.equal(sim.control.snapshot().economy, 240);
  assert.deepEqual(sim.handle("SentryCtrlCommand", { command_id: 0 })[0].data, {
    command_id: 0,
    result_code: 1,
  });
  sim.control.update({ ack: "reject" });
  assert.equal(sim.handle("SentryCtrlCommand", { command_id: 7 })[0].data.result_code, 1);
  sim.control.update({ ack: "drop" });
  assert.deepEqual(sim.handle("SentryCtrlCommand", { command_id: 7 }), []);
  sim.control.update({ ack: "success" });
  assert.throws(() => sim.handle("CustomControl", { data: Buffer.alloc(61) }), /60 bytes/);
  assert.throws(() => sim.handle("MapClickCmd", { robot_id: Buffer.alloc(6) }), /7 bytes/);
  assert.throws(() => sim.handle("CommonCommand", { cmd_type: 1, param: 11 }), /multiple of 10/);
  sim.control.update({ paused: true });
  assert.deepEqual(sim.step(), []);
  assert.equal(sim.control.reset().paused, false);
});

test(
  "local MQTT broker, web controls, all uplink packets, failures, and shutdown",
  { timeout: 12000 },
  async (t) => {
    const port = await unusedPort(),
      webPort = await unusedPort(port);
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(new URL("mqtt-2027.mjs", import.meta.url)),
        "--port",
        String(port),
        "--web-port",
        String(webPort),
        "--team",
        "blue",
        "--robot",
        "3",
        "--sentry-health",
        "100",
        "--speed",
        "10",
        "--duration",
        "10",
      ],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    t.after(() => child.kill());
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    await until(() => output.includes("CONTROL "));
    const socket = net.createConnection(port, "127.0.0.1");
    t.after(() => socket.destroy());
    await once(socket, "connect");
    const parser = mqttPacket.parser(),
      packets = [];
    socket.on("data", (chunk) => parser.parse(chunk));
    parser.on("packet", (packet) => packets.push(packet));
    const write = (packet) => socket.write(mqttPacket.generate(packet));
    write({
      cmd: "connect",
      protocolId: "MQTT",
      protocolVersion: 4,
      clientId: "106",
      clean: true,
      keepalive: 0,
    });
    await until(() => packets.some((p) => p.cmd === "connack"));
    write({ cmd: "subscribe", messageId: 1, subscriptions: [{ topic: "#", qos: 0 }] });
    await until(() => packets.some((p) => p.cmd === "suback"));
    const command = (topic, data) =>
      write({
        cmd: "publish",
        topic,
        qos: 0,
        payload: Buffer.from(typeFor(topic).encode(data).finish()),
      });
    const latest = (topic) => {
      const p = packets.findLast(
        (p) => p.topic === topic && !(p.payload.length === 1 && p.payload[0] === 255)
      );
      return p && typeFor(topic).decode(p.payload);
    };
    const url = `http://127.0.0.1:${webPort}`;
    const overview = async () => (await (await fetch(url + "/api/state")).json()).overview;
    const change = async (patch) => {
      const response = await fetch(url + "/api/state", {
        method: "POST",
        headers: { Origin: url, "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      assert.equal(response.status, 200);
    };
    await until(() => latest("RobotStaticStatus"));
    assert.equal(latest("RobotStaticStatus").robot_id, 103);
    await until(() => packets.filter((p) => p.topic === "CustomByteBlock").length >= 16, 2500);
    const bytes = packets
      .filter((p) => p.topic === "CustomByteBlock")
      .map((p) => typeFor(p.topic).decode(p.payload).data);
    for (let i = 1; i < bytes.length; i++)
      assert.deepEqual([...bytes[i]], [0x27, (bytes[i - 1][1] + 1) & 255, 0, 255]);
    assert.equal((await overview()).keyboard.state, "waiting");
    const zero = {
      mouse_x: 0,
      mouse_y: 0,
      mouse_z: 0,
      left_button_down: false,
      right_button_down: false,
      mid_button_down: false,
      keyboard_value: 0,
    };
    const privateBytes = Buffer.from("private-robot-test-content");
    command("KeyboardMouseControl", {
      ...zero,
      mouse_x: -76543210,
      keyboard_value: 57431,
      mid_button_down: true,
    });
    command("CustomControl", { data: privateBytes });
    command("MapClickCmd", { robot_id: Buffer.alloc(7), mode: 1, type: 1, map_x: 0, map_y: 0 });
    command("AssemblyCommand", { operation: 0, difficulty: 1 });
    command("RobotPerformanceSelectionCommand", { shooter: 2 });
    command("CommonCommand", { cmd_type: 1, param: 10 });
    command("RuneActivateCommand", { activate: 1 });
    command("DartCommand", { target_id: 3, open: true });
    command("SentryCtrlCommand", { command_id: 8 });
    await until(() => latest("SentryCtrlResult")?.command_id === 8);
    assert.equal(latest("SentryCtrlResult").result_code, 0);
    await until(() => UPLINK_2027.every((topic) => output.includes("COMMAND " + topic + " ")));
    assert.ok(output.includes('COMMAND KeyboardMouseControl {"neutral":false}'));
    assert.ok(output.includes('COMMAND CustomControl {"received":true}'));
    await delay(140);
    const lost = await overview();
    assert.equal(lost.uplinks, 9);
    assert.equal(lost.commands.length, 6);
    assert.equal(lost.keyboard.frames, 1);
    assert.equal(lost.keyboard.state, "interrupted");
    assert.equal(lost.keyboard.neutral, false);
    assert.equal(lost.keyboard.interruptions, 1);
    assert.ok(lost.keyboard.ageMs >= 120 && lost.keyboard.stale);
    await change({ health: 123 });
    command("SentryCtrlCommand", { command_id: 4 });
    await until(() => latest("SentryCtrlResult")?.command_id === 4);
    assert.equal(latest("SentryCtrlResult").result_code, 0);
    await until(() => latest("GlobalUnitStatus")?.robot_health[3] === 340);
    assert.equal(latest("RobotDynamicStatus").current_health, 123);
    await change({ ack: "reject", health: 0, malformedEvery: 2 });
    command("SentryCtrlCommand", { command_id: 9 });
    await until(() => latest("SentryCtrlResult")?.command_id === 9);
    assert.equal(latest("SentryCtrlResult").result_code, 1);
    await until(() => latest("RobotDynamicStatus")?.current_health === 0);
    await until(() =>
      packets.some(
        (p) => p.topic === "RobotDynamicStatus" && p.payload.length === 1 && p.payload[0] === 255
      )
    );
    await change({ paused: true, ack: "drop" });
    await delay(150);
    const count = packets.length;
    await delay(250);
    assert.equal(packets.length, count);
    command("SentryCtrlCommand", { command_id: 7 });
    await delay(150);
    assert.equal(latest("SentryCtrlResult").command_id, 9);
    // The receipt monitor remains independent of paused telemetry and dropped
    // simulated command acknowledgements. Use real QoS 1 keyboard frames here.
    const topic = "KeyboardMouseControl";
    const payload = Buffer.from(typeFor(topic).encode(zero).finish());
    for (const messageId of [801, 802, 803])
      write({ cmd: "publish", topic, qos: 1, messageId, payload });
    await until(() => packets.some((p) => p.cmd === "puback" && p.messageId === 803));
    await until(
      () => output.match(/COMMAND KeyboardMouseControl \{"neutral":true\}/g)?.length === 3
    );
    await delay(140);
    const ended = await overview();
    assert.equal(ended.keyboard.state, "stopped");
    assert.equal(ended.keyboard.neutral, true);
    assert.equal(ended.keyboard.frames, 4);
    assert.equal(ended.keyboard.interruptions, 1);
    assert.equal(ended.keyboard.invalid, 0);
    assert.equal(ended.commands[0].topic, topic);
    assert.equal(ended.commands[0].count, 3);
    assert.deepEqual(Object.keys(ended.commands[0]).sort(), ["at", "count", "topic"]);
    // Neither a QoS replay, a duplicate field decoded as zero by protobufjs,
    // nor a partial message can prove a live neutral release.
    write({ cmd: "publish", topic, qos: 1, messageId: 804, dup: true, payload });
    write({
      cmd: "publish",
      topic,
      qos: 0,
      payload: Buffer.concat([payload, Buffer.from([48, 0])]),
    });
    command(topic, { mouse_x: 0 });
    await until(() => output.includes('COMMAND KeyboardMouseControl {"neutral":null}'));
    const invalid = await overview();
    assert.equal(invalid.keyboard.invalid, 3);
    assert.equal(invalid.keyboard.neutral, null);
    assert.equal(invalid.keyboard.state, "interrupted");
    assert.equal(invalid.keyboard.frames, 4);
    // Retained private packets must be rejected before forwarding or storage.
    write({ cmd: "pingreq" });
    await until(() => packets.some((p) => p.cmd === "pingresp"));
    const prior = packets.filter((p) => [topic, "CustomControl"].includes(p.topic)).length;
    for (const [privateTopic, payload] of [
      [
        topic,
        Buffer.from(
          typeFor(topic)
            .encode({ ...zero, mouse_x: -76543210 })
            .finish()
        ),
      ],
      [
        "CustomControl",
        Buffer.from(typeFor("CustomControl").encode({ data: privateBytes }).finish()),
      ],
    ]) {
      const sender = net.createConnection(port, "127.0.0.1");
      t.after(() => sender.destroy());
      await once(sender, "connect");
      sender.write(
        mqttPacket.generate({
          cmd: "connect",
          protocolId: "MQTT",
          protocolVersion: 4,
          clientId: "retained",
          clean: true,
          keepalive: 0,
        })
      );
      await once(sender, "data");
      sender.write(
        mqttPacket.generate({
          cmd: "publish",
          topic: privateTopic,
          qos: 1,
          messageId: 1,
          retain: true,
          payload,
        })
      );
      await once(sender, "close");
    }
    assert.equal((await overview()).keyboard.invalid, 4);
    write({
      cmd: "subscribe",
      messageId: 2,
      subscriptions: [
        { topic, qos: 0 },
        { topic: "CustomControl", qos: 0 },
      ],
    });
    await until(() => packets.some((p) => p.cmd === "suback" && p.messageId === 2));
    await delay(100);
    assert.equal(packets.filter((p) => [topic, "CustomControl"].includes(p.topic)).length, prior);
    for (const text of [
      output,
      JSON.stringify(lost),
      JSON.stringify(ended),
      JSON.stringify(invalid),
    ]) {
      assert.doesNotMatch(
        text,
        /mouse_[xyz]|keyboard_value|button_down|-76543210|\b57431(?=[,\]}])|private-robot-test-content/
      );
      assert.ok(!text.includes(privateBytes.toString("base64")));
      assert.ok(!text.includes([...privateBytes].join(",")));
    }
    const reset = await fetch(url + "/api/reset", {
      method: "POST",
      headers: { Origin: url, "Content-Type": "application/json" },
      body: "{}",
    });
    const cleared = (await reset.json()).overview;
    assert.equal(cleared.keyboard.state, "waiting");
    assert.equal(cleared.keyboard.frames, 0);
    assert.equal(cleared.keyboard.interruptions, 0);
    assert.equal(cleared.keyboard.invalid, 0);
    assert.deepEqual(cleared.commands, []);
    assert.equal(cleared.uplinks, 0);
    socket.destroy();
    child.kill();
    await once(child, "exit");
    assert.ok(!output.includes("Simulation:"), output);
  }
);
