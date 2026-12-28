import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import net from "node:net";
import { listenForTest, unusedPort } from "../scripts/test/loopback.mjs";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import protobuf from "protobufjs";
import mqttPacket from "mqtt-packet";
import { createControlState, robotHealths } from "./control-state.mjs";
import { createControlServer } from "./control-server.mjs";

test("state validates atomically, resets CLI defaults, and maps own robot health", () => {
  const state = createControlState({ ack: "reject", malformedEvery: 7 });
  const defaults = state.snapshot();
  assert.equal(defaults.heat, null);
  state.update({
    health: 0,
    heat: 120,
    ammo: 0,
    economy: 999,
    stage: 5,
    paused: true,
    ack: "drop",
    malformedEvery: 1,
  });
  assert.equal(state.snapshot().paused, true);
  for (const patch of [
    { health: -1 },
    { health: 501 },
    { heat: 1.5 },
    { ammo: "2" },
    { economy: Infinity },
    { stage: 6 },
    { paused: 1 },
    { ack: "bad" },
    { malformedEvery: -1 },
    { topic: "arbitrary" },
    [],
    null,
  ])
    assert.throws(() => state.update(patch));
  assert.throws(() => state.update({ health: 100, unknown: true }));
  assert.equal(state.snapshot().health, 0);
  assert.deepEqual(state.reset(), defaults);
  state.update({ heat: 10 });
  state.update({ heat: null });
  assert.equal(state.snapshot().heat, null);
  assert.equal(robotHealths(7, 123)[4], 123);
  assert.equal(robotHealths(2, 123)[1], 123);
  assert.equal(robotHealths(5, 123).length, 10);
});

test("HTTP validates host, origin, content type, payload and routes", async (t) => {
  const state = createControlState();
  const server = createControlServer(state, { team: "red", robotId: 1, mqttPort: 1883 });
  await listenForTest(server);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (body, headers = {}) =>
    fetch(url + "/api/state", {
      method: "POST",
      headers: { Origin: url, "Content-Type": "application/json", ...headers },
      body,
    });
  assert.equal((await fetch(url)).status, 200);
  assert.equal(
    await new Promise((resolve, reject) => {
      http
        .get(url + "/api/state", { headers: { Host: "evil.example" } }, (response) => {
          response.resume();
          resolve(response.statusCode);
        })
        .on("error", reject);
    }),
    403
  );
  assert.equal((await post('{"health":200}', { Origin: "https://evil.example" })).status, 403);
  assert.equal((await post("{}", { Origin: "" })).status, 403);
  assert.equal((await post("{}", { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await post("x")).status, 400);
  assert.equal((await post('{"topic":"command"}')).status, 400);
  assert.equal((await post(" ".repeat(5000))).status, 413);
  const result = await post('{"health":200,"paused":true}');
  assert.equal(result.status, 200);
  assert.equal((await result.json()).health, 200);
  assert.equal((await fetch(url + "/api/state")).status, 200);
  const reset = await fetch(url + "/api/reset", {
    method: "POST",
    headers: { Origin: url, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal((await reset.json()).health, 480);
  assert.equal((await fetch(url + "/unknown")).status, 404);
});

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(predicate, timeout = 5000) {
  const end = Date.now() + timeout;
  while (!(await predicate())) {
    if (Date.now() > end) throw new Error("Timed out waiting for simulator");
    await delay(25);
  }
}

test(
  "web changes reach real MQTT V2 bytes; pause, malformed packets, ack and reset work",
  { timeout: 15000 },
  async (t) => {
    const port = await unusedPort(),
      webPort = await unusedPort(port);
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(new URL("mqtt-simulator.mjs", import.meta.url)),
        "--port",
        String(port),
        "--web-port",
        String(webPort),
        "--team",
        "blue",
        "--robot",
        "7",
        "--duration",
        "10",
      ],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    t.after(() => child.kill());
    await until(() => output.includes("CONTROL "));
    const socket = net.createConnection(port, "127.0.0.1");
    t.after(() => socket.destroy());
    await once(socket, "connect");
    const parser = mqttPacket.parser();
    const packets = [];
    socket.on("data", (chunk) => parser.parse(chunk));
    parser.on("packet", (packet) => {
      packets.push(packet);
      if (packet.cmd === "publish" && packet.qos === 1)
        socket.write(mqttPacket.generate({ cmd: "puback", messageId: packet.messageId }));
    });
    socket.write(
      mqttPacket.generate({
        cmd: "connect",
        protocolId: "MQTT",
        protocolVersion: 4,
        clientId: "control-test",
        clean: true,
        keepalive: 0,
      })
    );
    await until(() => packets.some((p) => p.cmd === "connack"));
    socket.write(
      mqttPacket.generate({
        cmd: "subscribe",
        messageId: 1,
        subscriptions: [{ topic: "#", qos: 0 }],
      })
    );
    await until(() => packets.some((p) => p.cmd === "suback"));
    const root = protobuf.parse(
      readFileSync(
        new URL(
          "../src/protocol/protobuf/schema-draft/official-v2/rmuc_official_v2.proto",
          import.meta.url
        ),
        "utf8"
      ),
      { keepCase: true }
    ).root;
    const decode = (packet) =>
      root.lookupType("rmuc.official_v2." + packet.topic).decode(packet.payload);
    const latest = (topic) => {
      const p = packets.findLast(
        (p) => p.topic === topic && !(p.payload.length === 1 && p.payload[0] === 255)
      );
      return p && decode(p);
    };
    const url = `http://127.0.0.1:${webPort}`;
    const change = async (patch, path = "/api/state") => {
      const response = await fetch(url + path, {
        method: "POST",
        headers: { Origin: url, "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      assert.equal(response.status, 200);
    };
    await until(() => latest("RobotDynamicStatus"));
    const originalHeat = latest("RobotDynamicStatus").current_heat;
    await until(() => latest("RobotDynamicStatus").current_heat !== originalHeat);
    await change({ health: 123, heat: 88, ammo: 42, economy: 765, stage: 2 });
    await until(() => latest("GlobalLogisticsStatus")?.remaining_economy === 765);
    assert.equal(latest("RobotDynamicStatus").current_health, 123);
    assert.equal(latest("RobotDynamicStatus").current_heat, 88);
    assert.equal(latest("RobotDynamicStatus").remaining_ammo, 42);
    assert.equal(latest("GlobalUnitStatus").robot_health[4], 123);
    assert.equal(latest("GameStatus").current_stage, 2);
    await change({ stage: 5 });
    await until(() => latest("GameStatus").current_stage === 5);
    assert.equal(latest("GameStatus").game_result, 0);
    assert.equal(latest("GameStatus").end_reason, 7);
    await change({ paused: true });
    await delay(150);
    const count = packets.length;
    await delay(350);
    assert.equal(packets.length, count);
    const commandType = root.lookupType("rmuc.official_v2.SentryCtrlCommand");
    for (const [ack, id, expected] of [
      ["success", 1, 0],
      ["reject", 2, 1],
    ]) {
      await change({ ack });
      socket.write(
        mqttPacket.generate({
          cmd: "publish",
          topic: "SentryCtrlCommand",
          qos: 0,
          payload: Buffer.from(commandType.encode({ command_id: id }).finish()),
        })
      );
      await until(() => latest("SentryCtrlResult")?.command_id === id);
      assert.equal(latest("SentryCtrlResult").result_code, expected);
    }
    await change({ ack: "drop" });
    socket.write(
      mqttPacket.generate({
        cmd: "publish",
        topic: "SentryCtrlCommand",
        qos: 0,
        payload: Buffer.from(commandType.encode({ command_id: 3 }).finish()),
      })
    );
    await delay(250);
    assert.equal(latest("SentryCtrlResult").command_id, 2);
    await change({ paused: false, malformedEvery: 1 });
    await until(() =>
      packets.some(
        (p) => p.topic === "RobotDynamicStatus" && p.payload.length === 1 && p.payload[0] === 255
      )
    );
    await change({}, "/api/reset");
    await until(() => latest("RobotDynamicStatus")?.current_health === 480);
    assert.notEqual(latest("RobotDynamicStatus").current_heat, 88);
  }
);

test(
  "pause-after fires once, reset rearms it, and duration closes both listeners",
  { timeout: 6000 },
  async (t) => {
    const port = await unusedPort(),
      webPort = await unusedPort(port);
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(new URL("mqtt-simulator.mjs", import.meta.url)),
        "--port",
        String(port),
        "--web-port",
        String(webPort),
        "--pause-after",
        "0.3",
        "--duration",
        "3",
      ],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    t.after(() => child.kill());
    const exited = once(child, "exit");
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    await until(() => output.includes("CONTROL "));
    const url = `http://127.0.0.1:${webPort}`;
    const state = async () => (await fetch(url + "/api/state")).json();
    const post = async (path, patch) => {
      const response = await fetch(url + path, {
        method: "POST",
        headers: { Origin: url, "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      assert.equal(response.status, 200);
      await response.json();
    };
    await until(async () => (await state()).paused === true, 1000);
    await post("/api/state", { paused: false });
    // A manual resume must survive more than one full pause interval.
    await delay(450);
    assert.equal((await state()).paused, false);
    // Reset can occur anywhere within the 100 ms simulator tick. The next
    // tick establishes zero, so 0.3 s of simulated time can take 400 ms.
    await post("/api/reset", {});
    assert.equal((await state()).paused, false);
    await until(async () => (await state()).paused === true, 1000);
    const [code] = await exited;
    assert.equal(code, 0);
    for (const freedPort of [port, webPort]) {
      const probe = net.createServer();
      probe.listen(freedPort, "127.0.0.1");
      await once(probe, "listening");
      await new Promise((resolve) => probe.close(resolve));
    }
  }
);

test("occupied web port exits nonzero and releases MQTT listener", { timeout: 6000 }, async (t) => {
  const occupied = net.createServer();
  occupied.listen(0, "127.0.0.1");
  await once(occupied, "listening");
  t.after(() => occupied.close());
  const port = await unusedPort();
  const child = spawn(
    process.execPath,
    [
      fileURLToPath(new URL("mqtt-simulator.mjs", import.meta.url)),
      "--port",
      String(port),
      "--web-port",
      String(occupied.address().port),
    ],
    { stdio: "ignore" }
  );
  t.after(() => child.kill());
  const [code] = await once(child, "exit");
  assert.notEqual(code, 0);
  const probe = net.createServer();
  probe.listen(port, "127.0.0.1");
  await once(probe, "listening");
  await new Promise((resolve) => probe.close(resolve));
});
