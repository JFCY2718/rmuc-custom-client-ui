import { Aedes } from "aedes";
import net from "node:net";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import protobuf from "protobufjs";
import { createControlServer } from "./control-server.mjs";
import { createSimulationClock } from "./simulation-clock.mjs";
import {
  createKeyboardReceiver,
  createSeason27Simulation,
  UPLINK_2027,
} from "./season27-state.mjs";

const { values } = parseArgs({
  options: {
    port: { type: "string", default: "3333" },
    team: { type: "string", default: "red" },
    robot: { type: "string", default: "3" },
    duration: { type: "string", default: "0" },
    ack: { type: "string", default: "success" },
    "malformed-every": { type: "string", default: "0" },
    "pause-after": { type: "string", default: "0" },
    "web-port": { type: "string" },
    scenario: { type: "string", default: "live" },
    speed: { type: "string", default: "1" },
    "byte-hz": { type: "string", default: "50" },
    "radar-slots": { type: "string", default: "8" },
    "probe-event": { type: "boolean", default: false },
    "sentry-health": { type: "string", default: "400" },
    "sentry-ammo": { type: "string", default: "300" },
    help: { type: "boolean", default: false },
  },
});
if (values.help) {
  console.log(`RMUC 2027 V1.0.0 local MQTT Protobuf peer (127.0.0.1 only).
node simulator/mqtt-2027.mjs --port 3333 --team red|blue --robot 3
--web-port 18080      existing local control panel (optional)
--scenario live|lifecycle --speed 1  (lifecycle --speed 30: all stages in ~21 sec)
--byte-hz 0..50       CustomByteBlock frequency, independent of game speed (default 50, 0 disables)
--radar-slots 8|10    Explicit CN or EN radar table (default 8)
--probe-event         publish a single Event immediately after the first Event subscription
--ack success|reject|drop --malformed-every N --pause-after SECONDS --duration SECONDS
--sentry-health 0..400 --sentry-ammo 0..10000  (independent allied #7 fixture)
23 downlinks, 9 uplinks. Synthetic data; no real robot connection.
Radar uses explicitly documented nested field-1 interoperability variant.
Ctrl+C stops; original 2026 simulator entry points are unchanged.`);
  process.exit(0);
}
const port = Number(values.port),
  robot = Number(values.robot),
  duration = Number(values.duration);
const malformedEvery = Number(values["malformed-every"]),
  byteHz = Number(values["byte-hz"]),
  pauseAfter = Number(values["pause-after"]),
  speed = Number(values.speed);
const webPort = values["web-port"] === undefined ? null : Number(values["web-port"]);
const sentryHealth = Number(values["sentry-health"]),
  sentryAmmo = Number(values["sentry-ammo"]);
const validPort = (value) => Number.isInteger(value) && value >= 1 && value <= 65535;
if (
  !validPort(port) ||
  (webPort !== null && (!validPort(webPort) || webPort === port)) ||
  ![1, 3, 4, 6, 7].includes(robot) ||
  !["red", "blue"].includes(values.team) ||
  !["success", "reject", "drop"].includes(values.ack) ||
  !["live", "lifecycle"].includes(values.scenario) ||
  ![duration, pauseAfter].every((n) => Number.isFinite(n) && n >= 0) ||
  !Number.isInteger(malformedEvery) ||
  malformedEvery < 0 ||
  !Number.isInteger(byteHz) ||
  byteHz < 0 ||
  byteHz > 50 ||
  !Number.isFinite(speed) ||
  speed <= 0 ||
  speed > 100 ||
  !Number.isInteger(sentryHealth) ||
  sentryHealth < 0 ||
  sentryHealth > 400 ||
  !Number.isInteger(sentryAmmo) ||
  sentryAmmo < 0 ||
  sentryAmmo > 10000
)
  throw new Error("Invalid simulator arguments; use --help");

const root = protobuf.parse(
  readFileSync(new URL("../src/protocol/season27/rmuc_2027.proto", import.meta.url), "utf8"),
  { keepCase: true }
).root;
const typeFor = (topic) => root.lookupType("rmuc.season27." + topic);
const simulation = createSeason27Simulation({
  radarSlots: Number(values["radar-slots"]),
  team: values.team,
  robot,
  ack: values.ack,
  malformedEvery,
  scenario: values.scenario,
  speed,
  sentryHealth,
  sentryAmmo,
});
const broker = await Aedes.createBroker();
const sockets = new Set();
const server = net.createServer(broker.handle);
const clock = createSimulationClock(step);
let byteTimer,
  durationTimer,
  paused = false,
  closing = false,
  startedAt;
function publish(topic, data) {
  const type = typeFor(topic),
    error = type.verify(data);
  if (error) throw new Error(topic + ": " + error);
  publishBytes(topic, Buffer.from(type.encode(type.create(data)).finish()));
}
function publishBytes(topic, payload) {
  broker.publish({ cmd: "publish", topic, payload, qos: 1, retain: false }, (error) => {
    if (error && !closing) console.error("PUBLISH " + error.message);
  });
}
// Keep a bounded, payload-free dashboard history. Never expose captured keys or team bytes.
const commands = [];
const keyboard = createKeyboardReceiver();
// Aedes stores retained publishes before emitting its "publish" event. Refuse
// private payloads at ingress so a later subscriber can never replay them.
const authorizePublish = broker.authorizePublish.bind(broker);
broker.authorizePublish = (client, packet, done) => {
  if (packet.retain && ["KeyboardMouseControl", "CustomControl"].includes(packet.topic)) {
    if (packet.topic === "KeyboardMouseControl") keyboard.observe(null);
    return done(new Error("Retained control payload rejected"));
  }
  return authorizePublish(client, packet, done);
};
let uplinks = 0;
function logTopic(topic) {
  uplinks++;
  const now = Date.now();
  if (
    topic === "KeyboardMouseControl" &&
    commands[0]?.topic === topic &&
    now - commands[0].at < 1500
  ) {
    commands[0].count++;
    commands[0].at = now;
    return;
  }
  commands.unshift({ topic, at: now, count: 1 });
  if (commands.length > 6) commands.pop();
}
const web =
  webPort === null
    ? null
    : createControlServer(
        simulation.control,
        {
          team: values.team,
          robotId: simulation.id,
          mqttPort: port,
          season: "2027",
          get overview() {
            return {
              ...simulation.overview,
              clients: sockets.size,
              commands,
              uplinks,
              keyboard: keyboard.snapshot(),
            };
          },
        },
        (reset) => {
          if (reset) {
            commands.length = 0;
            uplinks = 0;
            keyboard.reset();
            paused = false;
            startedAt = performance.now();
          }
        }
      );
function shutdown() {
  if (closing) return;
  closing = true;
  clock.stop();
  clearTimeout(byteTimer);
  clearTimeout(durationTimer);
  web?.close();
  web?.closeAllConnections();
  for (const socket of sockets) socket.destroy();
  server.close();
  broker.close(() => {});
}
const fail = (label, error) => {
  console.error(label + ": " + error.message);
  process.exitCode = 1;
  shutdown();
};
server.on("error", (error) => fail("MQTT broker", error));
web?.on("error", (error) => fail("Control panel", error));
server.on("connection", (socket) => {
  sockets.add(socket);
  socket.on("close", () => sockets.delete(socket));
});
broker.on("clientError", (_client, error) => console.error("MQTT client: " + error.message));
if (values["probe-event"]) {
  const sendProbe = (subscriptions) => {
    if (!subscriptions.some((s) => s.topic === "Event")) return;
    broker.off("subscribe", sendProbe);
    publish("Event", { event_id: 12 });
    console.log("PROBE Event 12");
  };
  broker.on("subscribe", sendProbe);
}
broker.on("publish", (packet, client) => {
  if (!client || !UPLINK_2027.includes(packet.topic)) return;
  const isInput = packet.topic === "KeyboardMouseControl";
  const custom = packet.topic === "CustomControl";
  try {
    const type = typeFor(packet.topic);
    const data = type.toObject(type.decode(packet.payload), { defaults: false });
    // Do not count replays or silently normalize extra/duplicate fields into
    // apparent releases. Protobuf field order itself does not affect the size.
    if (
      isInput &&
      (packet.retain || packet.dup || type.encode(data).finish().length !== packet.payload.length)
    )
      throw new Error("Invalid input frame");
    // Preserve the original record of decoded public commands even if the
    // simulator subsequently rejects one (e.g. an unaffordable purchase).
    const log = (summary) => console.log("COMMAND " + packet.topic + " " + JSON.stringify(summary));
    if (!isInput && !custom) log(data);
    const result = simulation.handle(packet.topic, data);
    if (isInput) log({ neutral: keyboard.observe(data) });
    if (custom) log({ received: true });
    if (web) logTopic(packet.topic);
    for (const reply of result) publish(reply.topic, reply.data);
  } catch (error) {
    if (isInput) keyboard.observe(null);
    const detail = isInput || custom ? "Invalid private payload" : error.message;
    console.error("COMMAND_REJECTED " + packet.topic + ": " + detail);
  }
});
function step(slots) {
  if (pauseAfter && !paused && (performance.now() - startedAt) / 1000 >= pauseAfter) {
    simulation.control.update({ paused: true });
    paused = true;
  }
  try {
    for (const packet of simulation.step(slots)) publish(packet.topic, packet.data);
    const state = simulation.control.snapshot();
    if (!state.paused && state.malformedEvery && simulation.tick % state.malformedEvery === 0)
      publishBytes("RobotDynamicStatus", Buffer.from([0xff]));
  } catch (error) {
    fail("Simulation", error);
  }
}
// Table 2-1 allows 50 Hz for robot data. Keep it independent of the game's
// 100 ms clock and never burst a backlog after the machine has been asleep.
function startByteStream() {
  if (!byteHz || closing) return;
  const period = 1000 / byteHz;
  let deadline = performance.now();
  const sample = () => {
    if (closing) return;
    try {
      const bytes = simulation.sampleBytes();
      if (bytes) publish(bytes.topic, bytes.data);
    } catch (error) {
      fail("CustomByteBlock", error);
      return;
    }
    const now = performance.now();
    deadline += period;
    if (deadline <= now) deadline = now + period;
    byteTimer = setTimeout(sample, Math.ceil(deadline - now));
  };
  sample();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
server.listen(port, "127.0.0.1", () => {
  if (closing) {
    server.close();
    return;
  }
  startedAt = performance.now();
  console.log(
    `READY mqtt://127.0.0.1:${port} RMUC 2027 V1.0.0, team=${values.team}, robot=${simulation.id}, ack=${values.ack}, scenario=${values.scenario}, speed=${speed}`
  );
  clock.start();
  startByteStream();
  if (web)
    web.listen(webPort, "127.0.0.1", () => console.log("CONTROL http://127.0.0.1:" + webPort));
  if (duration) durationTimer = setTimeout(shutdown, duration * 1000);
});
