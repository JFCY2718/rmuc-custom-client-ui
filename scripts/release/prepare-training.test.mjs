import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import net from "node:net";
import { unusedPort } from "../test/loopback.mjs";
import { setTimeout as delay } from "node:timers/promises";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { destination } from "./prepare-training.mjs";
const runtime = path.join(destination, "runtime/node.exe");
const manifest = JSON.parse(
  readFileSync(path.join(destination, "distribution-manifest.json"), "utf8")
);
const require = createRequire(path.join(destination, "training.mjs"));
const mqtt = require("mqtt-packet"),
  protobuf = require("protobufjs");
const root = protobuf.parse(
  readFileSync(path.join(destination, "src/protocol/season27/rmuc_2027.proto"), "utf8"),
  { keepCase: true }
).root;

test("portable video uses the selected local AUD fixture and the bundled Node without Python", async () => {
  const sender = await import(pathToFileURL(path.join(destination, "simulator/video-sender.mjs")));
  const fixture = readFileSync(path.join(destination, "simulator/fixtures/default.hevc"));
  assert.equal(sender.accessUnits(fixture).length, manifest.videoFixture.accessUnits);
  assert.equal(fixture.length, manifest.videoFixture.bytes);
  assert.equal(createHash("sha256").update(fixture).digest("hex"), manifest.videoFixture.sha256);
  assert.deepEqual(sender.VIDEO_TARGET, { host: "127.0.0.1", port: 3334 });
  const entry = readFileSync(path.join(destination, "video.cmd"), "utf8");
  assert.ok(entry.includes('"%~dp0runtime\\node.exe"'));
  assert.ok(entry.includes("--duration 180 --loops 10000 %*"));
  const bars = readFileSync(path.join(destination, "simulator/fixtures/color-bars.hevc"));
  assert.equal(sender.accessUnits(bars).length, 12);
  const fallback = readFileSync(path.join(destination, "color-bars.cmd"), "ascii");
  assert.ok(fallback.includes('"%~dp0simulator\\fixtures\\color-bars.hevc"'));
  const child = spawn(runtime, [path.join(destination, "simulator/video-sender.mjs"), "--help"], {
    cwd: destination,
    windowsHide: true,
    env: { ...process.env, PATH: "", NODE_PATH: "", NODE_OPTIONS: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    output += chunk;
  });
  const [code] = await once(child, "exit");
  assert.equal(code, 0, output);
  assert.ok(output.includes("127.0.0.1:3334"));
});
async function until(predicate, timeout = 5000) {
  const end = Date.now() + timeout;
  while (!predicate()) {
    if (Date.now() > end) throw new Error("Timed out");
    await delay(20);
  }
}
function run(args) {
  const child = spawn(runtime, [path.join(destination, "training.mjs"), ...args], {
    cwd: destination,
    windowsHide: true,
    env: { ...process.env, PATH: "", NODE_PATH: "", NODE_OPTIONS: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.output = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => {
      child.output += chunk;
    });
  return child;
}
async function command(action) {
  const child = run([action]);
  const [code] = await once(child, "exit");
  assert.equal(code, 0, child.output);
  return child.output;
}
test("portable production dependency closure and original licenses are complete", () => {
  assert.ok(statSync(runtime).size > 1000000);
  const nodeLicense = readFileSync(path.join(destination, "licenses/node-LICENSE.txt"), "utf8");
  assert.ok(nodeLicense.includes("Node.js is licensed"));
  assert.ok(nodeLicense.includes("OpenSSL"));
  for (const pkg of manifest.packages) {
    const directory = path.join(destination, pkg.path);
    const metadata = JSON.parse(readFileSync(path.join(directory, "package.json"), "utf8"));
    const local = createRequire(path.join(directory, "package.json"));
    for (const name of Object.keys(metadata.dependencies ?? {})) {
      let resolved;
      try {
        resolved = local.resolve(name + "/package.json");
      } catch {
        resolved = local.resolve(name);
      }
      assert.ok(resolved.startsWith(destination + path.sep), pkg.name + " -> " + name);
    }
    for (const filename of pkg.licenseFiles)
      assert.ok(statSync(path.join(directory, filename)).size > 0);
  }
});
for (const robot of [3, 6])
  test(
    `bundled runtime #${robot} starts offline, emits real Protobuf MQTT, pauses/resumes, and releases both ports`,
    { timeout: 16000 },
    async (t) => {
      const port = await unusedPort();
      const webPort = await unusedPort(port);
      const child = run([
        "on",
        "--port",
        String(port),
        "--web-port",
        String(webPort),
        "--team",
        "blue",
        "--robot",
        String(robot),
      ]);
      t.after(async () => {
        await command("off").catch(() => {});
        child.kill();
      });
      const exited = once(child, "exit");
      await until(() => child.output.includes("CONTROL "));
      assert.equal(await command("status"), "RUNNING\n");
      const duplicate = run(["on", "--port", String(port), "--web-port", String(webPort)]);
      assert.equal((await once(duplicate, "exit"))[0], 1);
      const socket = net.createConnection(port, "127.0.0.1");
      t.after(() => socket.destroy());
      await once(socket, "connect");
      const parser = mqtt.parser(),
        packets = [];
      socket.on("data", (data) => parser.parse(data));
      parser.on("packet", (packet) => packets.push(packet));
      socket.write(
        mqtt.generate({
          cmd: "connect",
          protocolId: "MQTT",
          protocolVersion: 4,
          clientId: String(100 + robot),
          clean: true,
          keepalive: 0,
        })
      );
      await until(() => packets.some((p) => p.cmd === "connack"));
      socket.write(
        mqtt.generate({ cmd: "subscribe", messageId: 1, subscriptions: [{ topic: "#", qos: 0 }] })
      );
      const latest = (topic) => {
        const packet = packets.findLast((p) => p.topic === topic);
        return packet && root.lookupType("rmuc.season27." + topic).decode(packet.payload);
      };
      await until(() => latest("RobotStaticStatus"));
      assert.equal(latest("RobotStaticStatus").robot_id, 100 + robot);
      const url = `http://127.0.0.1:${webPort}`;
      const html = await fetch(url).then((response) => response.text());
      assert.ok(html.includes("/api/state"));
      const change = async (patch) => {
        const response = await fetch(url + "/api/state", {
          method: "POST",
          headers: { Origin: url, "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        assert.equal(response.status, 200);
      };
      if (robot === 6) {
        await change({ economy: 123 });
        await until(() => latest("GlobalLogisticsStatus")?.remaining_economy === 123);
        assert(
          !Object.hasOwn(latest("RobotDynamicStatus"), "current_health"),
          "Air role has no ground HP"
        );
        assert(!Object.hasOwn(latest("RobotStaticStatus"), "max_health"));
      } else {
        await change({ health: 123 });
        await until(() => latest("RobotDynamicStatus")?.current_health === 123);
      }
      await change({ paused: true });
      await delay(150);
      const count = packets.length;
      await delay(250);
      assert.equal(packets.length, count);
      if (robot === 6) {
        await change({ paused: false, economy: 200 });
        await until(() => latest("GlobalLogisticsStatus")?.remaining_economy === 200);
        assert(!Object.hasOwn(latest("RobotDynamicStatus"), "remaining_ammo"));
      } else {
        await change({ paused: false, health: 200 });
        await until(() => latest("RobotDynamicStatus")?.current_health === 200);
      }
      assert.equal(await command("off"), "STOPPED\n");
      assert.equal((await exited)[0], 0);
      assert.equal(await command("status"), "STOPPED\n");
      for (const number of [port, webPort]) {
        const probe = net.createServer();
        probe.listen(number, "127.0.0.1");
        await once(probe, "listening");
        await new Promise((resolve) => probe.close(resolve));
      }
      assert.ok(!child.output.includes("Simulation:"), child.output);
    }
  );
test(
  "duration exits normally and does not leave the supervisor alive",
  { timeout: 8000 },
  async () => {
    const port = await unusedPort(),
      web = await unusedPort(port);
    const child = run([
      "on",
      "--port",
      String(port),
      "--web-port",
      String(web),
      "--duration",
      "0.5",
    ]);
    const [code] = await once(child, "exit");
    assert.equal(code, 0, child.output);
    assert.equal(await command("status"), "STOPPED\n");
  }
);
