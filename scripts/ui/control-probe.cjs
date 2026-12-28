// Standalone loopback MQTT 3.1.1 peer for the native competition-control tests.
// No simulator process, application state, IPC mocks, or field network access.
const { once } = require("node:events");
const { readFileSync } = require("node:fs");
const { createServer } = require("node:net");
const path = require("node:path");
const { performance } = require("node:perf_hooks");
const mqtt = require("mqtt-packet");
const protobuf = require("protobufjs");

const schema = protobuf
  .parse(
    readFileSync(path.join(__dirname, "../../src/protocol/season27/rmuc_2027.proto"), "utf8"),
    { keepCase: true }
  )
  .root.lookup("rmuc.season27");
function messageType(topic) {
  const type = schema.get(topic);
  if (!(type instanceof protobuf.Type)) throw new Error("Unknown 2027 topic: " + topic);
  return type;
}
function encode(topic, data) {
  if (data instanceof Uint8Array) return Buffer.from(data); // Malformed-payload tests.
  const type = messageType(topic);
  for (const field of Object.keys(data)) {
    if (!Object.hasOwn(type.fields, field)) throw new Error(topic + ": unknown field " + field);
  }
  const issue = type.verify(data);
  if (issue) throw new Error(topic + ": " + issue);
  return Buffer.from(type.encode(type.create(data)).finish());
}
function decode(topic, payload) {
  const type = messageType(topic);
  const value = type.toObject(type.decode(payload), { defaults: false });
  for (const field of type.fieldsArray) {
    if (field.type === "bytes" && Object.hasOwn(value, field.name))
      value[field.name] = new Uint8Array(value[field.name]);
  }
  return value;
}

function telemetry(state) {
  const { id, stage, paused, remaining, alive, door, target, shooter, chassis, sentryControl } =
    state;
  const role = id % 100;
  const hp = alive ? 188 : 0;
  const health = [400, 200, 200, 400, 380, 160, 193, 370];
  const index = [1, 3, 4, 7].indexOf(role);
  if (index >= 0) health[index] = hp;
  return {
    RobotStaticStatus: {
      robot_id: id,
      connection_state: state.online ? 1 : 0,
      field_state: state.onField ? 0 : 1,
      alive_state: alive ? 1 : 2,
      performance_system_shooter: shooter,
      performance_system_chassis: chassis,
      level: 3,
      max_health: role === 1 || role === 7 ? 400 : 200,
      max_heat: 200,
      max_buffer_energy: 60,
    },
    GameStatus: {
      current_round: state.round,
      total_rounds: 3,
      red_score: 0,
      blue_score: 0,
      current_stage: stage,
      stage_countdown_sec: remaining,
      stage_elapsed_sec: stage === 4 ? Math.max(0, 420 - remaining) : 0,
      is_paused: paused,
      game_result: 255,
      end_reason: 255,
    },
    RobotDynamicStatus: {
      current_health: hp,
      current_heat: 45.5,
      current_buffer_energy: 50,
      remaining_ammo: 99,
      can_remote_heal: true,
      can_remote_ammo: true,
      is_out_of_combat: true,
    },
    GlobalUnitStatus: {
      base_health: 10000,
      enemy_base_health: 9800,
      base_status: 1,
      enemy_base_status: 1,
      outpost_R_health: 810,
      outpost_B_health: 910,
      robot_health: health,
      robot_bullets: [15, 99, 99, 100],
      total_CP_ally: 12,
      total_CP_enemy: 4,
    },
    GlobalLogisticsStatus: {
      remaining_economy: state.gold,
      total_economy_obtained: 2500,
      tech_level: 2,
    },
    RobotModuleStatus: {
      main_controller: 1,
      video_transmission: 1,
      modular_42mm: role === 1 ? 1 : 0,
    },
    RobotRespawnStatus: {
      is_pending_respawn: !alive,
      total_respawn_progress: 100,
      current_respawn_progress: alive ? 0 : 100,
      can_free_respawn: !alive,
      can_pay_for_respawn: !alive,
      gold_cost_for_respawn: 80,
    },
    RobotPosition: { robot_id: id, x: id < 100 ? 6 : 22, y: 6, yaw: 90 },
    DartSelectTargetStatusSync: { target_id: target, open: door },
    RobotPerformanceSelectionSync: { shooter, chassis, sentry_control: sentryControl },
    TechCoreMotionStateSync: { maximum_difficulty_level: 4, basic_state: 1 },
    RuneStatusSync: { rune_status: 1, activated_arms: 0 },
    SentryStatusSync: { posture_id: 2, is_weakened: false, is_powered: false },
  };
}

async function createControlProbe({
  id = 3,
  stage = 4,
  deny = [],
  ignorePuback = [],
  sentryResult = 0,
} = {}) {
  const state = {
    id,
    stage,
    remaining: 300,
    paused: false,
    alive: true,
    door: 0,
    target: 1,
    round: 1,
    online: true,
    onField: true,
    shooter: 1,
    chassis: 1,
    sentryControl: 1,
    gold: 1800,
    sentryResult,
  };
  const denied = new Set(deny);
  const unacked = new Set(ignorePuback);
  const packets = [],
    clients = [],
    subscriptions = [],
    acks = [],
    errors = [];
  const peers = new Set();
  let paused = false,
    closing,
    timer,
    sequence = 0;
  const send = (peer, packet) => {
    if (!peer.socket.destroyed && peer.socket.writable) peer.socket.write(mqtt.generate(packet));
  };

  // force tests unsolicited/denied topics. Downlink QoS 1 uses a separate packet
  // ID space for every clean session; PUBACKs are observable through acks.
  function deliver(
    peer,
    topic,
    payload,
    { qos = 0, retain = false, dup = false, force = false } = {}
  ) {
    if (peer.clientId === undefined || (!force && !peer.topics.has(topic))) return;
    const packet = { cmd: "publish", topic, payload, qos, retain, dup };
    if (qos) packet.messageId = peer.lastId = (peer.lastId % 65535) + 1;
    send(peer, packet);
  }
  function publish(topic, data, options) {
    const payload = encode(topic, data);
    for (const peer of peers) deliver(peer, topic, payload, options);
  }
  let snapshot = telemetry(state);
  function update(changes) {
    for (const k of Object.keys(changes)) {
      if (!Object.hasOwn(state, k)) throw new Error("Unknown control fixture field: " + k);
    }
    const next = { ...state, ...changes };
    const fields = telemetry(next);
    const encoded = Object.entries(fields).map(([name, data]) => [name, encode(name, data)]);
    Object.assign(state, next);
    snapshot = fields;
    for (const peer of peers) for (const [topic, payload] of encoded) deliver(peer, topic, payload);
  }
  function incoming(peer, packet) {
    const { topic, payload, qos, retain, dup, messageId } = packet;
    const at = performance.now();
    let data;
    try {
      data = decode(topic, payload);
    } catch (e) {
      errors.push(topic + ": " + e.message);
      data = new Uint8Array(payload);
    }
    packets.push({ topic, data, at, qos, retain, dup, clientId: peer.clientId });
    if (qos === 1 && !unacked.has(topic)) send(peer, { cmd: "puback", messageId });
    if (data instanceof Uint8Array) return;
    if (topic === "SentryCtrlCommand" && state.sentryResult !== null) {
      publish("SentryCtrlResult", { command_id: data.command_id, result_code: state.sentryResult });
    }
    if (topic === "DartCommand") {
      if (Object.hasOwn(data, "target_id")) state.target = data.target_id;
      if (Object.hasOwn(data, "open")) state.door = data.open ? 2 : 0;
      snapshot = telemetry(state);
      publish("DartSelectTargetStatusSync", snapshot.DartSelectTargetStatusSync);
      if (data.launch_confirm && state.door === 2)
        publish("Event", { event_id: 9, param: (state.id > 100 ? "2," : "1,") + state.target });
    }
    if (topic === "RobotPerformanceSelectionCommand") {
      state.shooter = data.shooter ?? state.shooter;
      state.chassis = data.chassis ?? state.chassis;
      state.sentryControl = data.sentry_control ?? state.sentryControl;
      snapshot = telemetry(state);
      publish("RobotPerformanceSelectionSync", snapshot.RobotPerformanceSelectionSync);
    }
  }
  function subscribe(peer, packet) {
    const granted = packet.subscriptions.map(({ topic, qos }) => {
      const grant = denied.has(topic) ? 128 : Math.min(1, qos);
      subscriptions.push({ clientId: peer.clientId, topic, qos, granted: grant });
      if (grant === 128) peer.topics.delete(topic);
      else peer.topics.add(topic);
      return grant;
    });
    send(peer, { cmd: "suback", messageId: packet.messageId, granted });
    if (!paused)
      for (const { topic } of packet.subscriptions) {
        if (Object.hasOwn(snapshot, topic)) deliver(peer, topic, encode(topic, snapshot[topic]));
      }
  }
  const server = createServer((socket) => {
    socket.setNoDelay(true);
    const peer = { socket, topics: new Set(), clientId: undefined, lastId: 0 };
    peers.add(peer);
    const parser = mqtt.parser({ protocolVersion: 4 });
    const fail = (error) => {
      errors.push(error.message);
      socket.destroy();
    };
    socket.on("error", (e) => {
      if (!["ECONNRESET", "EPIPE"].includes(e.code)) fail(e);
    });
    socket.once("close", () => peers.delete(peer));
    socket.on("data", (chunk) => {
      try {
        parser.parse(chunk);
      } catch (e) {
        fail(e);
      }
    });
    parser.on("error", fail);
    parser.on("packet", (packet) => {
      if (socket.destroyed) return;
      if (packet.cmd === "connect") {
        peer.clientId = String(packet.clientId);
        clients.push(peer.clientId);
        send(peer, { cmd: "connack", returnCode: 0, sessionPresent: false });
      } else if (peer.clientId === undefined) socket.destroy();
      else if (packet.cmd === "subscribe") subscribe(peer, packet);
      else if (packet.cmd === "publish") incoming(peer, packet);
      else if (packet.cmd === "pingreq") send(peer, { cmd: "pingresp" });
      else if (packet.cmd === "puback")
        acks.push({ clientId: peer.clientId, at: performance.now(), messageId: packet.messageId });
      else if (packet.cmd === "disconnect") socket.end();
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;

  // One monotonic clock for 50/10/5/1 Hz topics. Skip missed slots rather
  // than sending bursts of old telemetry after a stalled test process.
  const start = performance.now();
  let previous = 0;
  function tick() {
    const slot = Math.floor((performance.now() - start) / 20);
    if (!paused && peers.size && slot > previous) {
      publish("CustomByteBlock", { data: Uint8Array.of(0x27, sequence++ & 255, 0, 255) });
      const due = (period) => Math.floor(slot / period) > Math.floor(previous / period);
      if (due(5))
        for (const [topic, data] of Object.entries(snapshot)) {
          const period = topic === "RobotDynamicStatus" ? 5 : topic === "GameStatus" ? 10 : 50;
          if (due(period)) publish(topic, data);
        }
    }
    previous = slot;
    timer = setTimeout(tick, Math.max(1, Math.ceil(start + (slot + 1) * 20 - performance.now())));
  }
  tick();
  function pause(flag) {
    const resume = paused && !flag;
    paused = !!flag;
    if (resume) update({});
  }
  function drop() {
    for (const { socket } of peers) socket.destroy();
    peers.clear();
  }
  function close() {
    if (!closing) {
      clearTimeout(timer);
      closing = new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
      drop();
    }
    return closing;
  }
  return {
    port,
    packets,
    clients,
    subscriptions,
    acks,
    errors,
    deny: denied,
    ignorePuback: unacked,
    update,
    publish,
    pause,
    drop,
    close,
  };
}
module.exports = { createControlProbe };
