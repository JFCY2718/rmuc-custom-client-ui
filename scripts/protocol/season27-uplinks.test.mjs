// @vitest-environment node
// A complementary wire-level check. The full 33-message schema assertion
// (including spelling and proto3 optional declarations) is in season27-peer.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import protobuf from "protobufjs";
import { createSeason27Codec, UPLINK_TOPICS } from "../../src/protocol/season27/wire";

const source = readFileSync("src/protocol/season27/rmuc_2027.proto", "utf8");
const file = process.env.RMUC_PEER_PROTO;
const external = file
  ? readFileSync(file, "utf8")
  : source.replace(/(optional \w+ )([a-z_0-9]+)(\s*=)/gi, "$1peer_$2$3");
const parse = (text) => protobuf.parse(text, { keepCase: true }).root.resolveAll();
const reference = parse(source);
const peer = parse(external);
const codec = createSeason27Codec();
// These are sorted, deduplicated examples from local desktop test inputs,
// with the raw MQTT bodies separately checked by Python's protobuf runtime.
// They have no live operator keystrokes, order, client IDs or timestamps.
const examplesFromExe = JSON.parse(
  readFileSync("scripts/protocol/fixtures/season27-uplink-packets.json", "utf8")
);
if (file) console.log("Peer SHA-256", createHash("sha256").update(external).digest("hex"));

function shape(type) {
  return type.fieldsArray.map((f) => [f.id, f.type, f.repeated]).sort((a, b) => a[0] - b[0]);
}
function examples(field, index) {
  // These exercise serialization, including out-of-game numeric limits.
  // They are never submitted to MQTT or to the native command gate.
  switch (field.type) {
    case "uint32":
      return [0, 0xffffffff, field.id * 17][index];
    case "int32":
      return [0, -2147483648, 2147483647][index];
    case "bool":
      return [false, true, field.id % 2 === 1][index];
    case "float":
      return [0, -18.125, field.id + 0.375][index];
    case "bytes":
      return [new Uint8Array(), Uint8Array.of(0, 255, 1, 128), Uint8Array.of(3, 4, 0, 0, 0, 0, 0)][
        index
      ];
    default:
      throw new Error("Missing sample for " + field.type);
  }
}
function* vectors(type) {
  yield {};
  for (let index = 0; index < 3; index++) {
    yield Object.fromEntries(type.fieldsArray.map((f) => [f.name, examples(f, index)]));
  }
  for (const field of type.fieldsArray) yield { [field.name]: examples(field, 1) };
  if (type.name === "KeyboardMouseControl") {
    for (const keys of [0, ...Array.from({ length: 16 }, (_, i) => 1 << i), 0xffff]) {
      for (let buttons = 0; buttons < 8; buttons++) {
        yield {
          mouse_x: -2,
          mouse_y: 127,
          mouse_z: 128,
          left_button_down: !!(buttons & 1),
          right_button_down: !!(buttons & 2),
          keyboard_value: keys,
          mid_button_down: !!(buttons & 4),
        };
      }
    }
  }
}
const plain = (msg) =>
  Object.fromEntries(
    Object.entries(msg).map(([name, value]) => [
      name,
      value instanceof Uint8Array ? [...value] : value,
    ])
  );
// An implicit proto3 scalar can return the right *value* even though it
// cannot distinguish "not supplied" from an explicit zero. Report these as
// separate checks. Never let a defaulted value mask a missing native tag.
function values(type, msg) {
  return plain(
    Object.fromEntries(
      type.fieldsArray.map((field) => [field.name, msg[field.name] ?? examples(field, 0)])
    )
  );
}
function tags(payload) {
  const reader = protobuf.Reader.create(payload);
  const ids = [];
  while (reader.pos < reader.len) {
    const tag = reader.uint32();
    ids.push(tag >>> 3);
    reader.skipType(tag & 7);
  }
  return ids.sort((a, b) => a - b);
}
it.each(UPLINK_TOPICS)("exchanges %s by field number with a flat peer schema", (topic) => {
  const local = reference.lookupType(topic);
  const remote = peer.lookupType(topic);
  expect(shape(remote), topic).toEqual(shape(local));
  const captured = examplesFromExe.packets.filter((packet) => packet.topic === topic);
  expect(captured.length).toBeGreaterThan(0);
  for (const { hex, values: original } of captured) {
    const bytes = Buffer.from(hex, "hex");
    const message = Object.fromEntries(
      Object.entries(original).map(([name, value]) => [
        name,
        local.fields[name].type === "bytes" ? Buffer.from(value, "hex") : value,
      ])
    );
    expect(plain(codec.decode(topic, bytes))).toEqual(plain(message));
    expect(Buffer.from(codec.encode(topic, message)).toString("hex")).toBe(hex);
    const fields = remote.decode(bytes);
    for (const field of local.fieldsArray) {
      const other = remote.fieldsById[field.id];
      const present = Object.hasOwn(message, field.name);
      if (other.options?.proto3_optional) {
        expect(Object.hasOwn(fields, other.name)).toBe(present);
        if (!present) continue;
      }
      const actual = fields[other.name];
      const expected = present ? message[field.name] : examples(field, 0);
      if (field.type === "bytes") expect([...actual]).toEqual([...expected]);
      else expect(actual).toEqual(expected);
    }
  }
  for (const data of vectors(local)) {
    const translated = Object.fromEntries(
      Object.entries(data).map(([name, value]) => [
        remote.fieldsById[local.fields[name].id].name,
        value,
      ])
    );
    const outbound = codec.encode(topic, data);
    const received = remote.toObject(remote.decode(outbound), { defaults: false });
    expect(tags(outbound)).toEqual(
      Object.keys(data)
        .map((key) => local.fields[key].id)
        .sort((a, b) => a - b)
    );
    expect(values(remote, received)).toEqual(values(remote, translated));
    const inbound = remote.encode(remote.create(translated)).finish();
    expect(values(local, codec.decode(topic, inbound))).toEqual(values(local, data));
    if (
      topic === "KeyboardMouseControl" &&
      data.keyboard_value === 0xffff &&
      data.left_button_down &&
      data.mid_button_down &&
      !data.right_button_down
    ) {
      // Also asserted against the Rust encoder in control_wire.rs.
      expect([...outbound]).toEqual([
        8, 254, 255, 255, 255, 255, 255, 255, 255, 255, 1, 16, 127, 24, 128, 1, 32, 1, 40, 0, 48,
        255, 255, 3, 56, 1,
      ]);
    }
  }
});

it.each(UPLINK_TOPICS)("preserves explicit zeroes separately from absent %s fields", (topic) => {
  const local = reference.lookupType(topic);
  const remote = peer.lookupType(topic);
  const zeros = (type) =>
    Object.fromEntries(type.fieldsArray.map((field) => [field.name, examples(field, 0)]));
  for (const [data, translated] of [
    [{}, {}],
    [zeros(local), zeros(remote)],
  ]) {
    const outbound = codec.encode(topic, data);
    const received = remote.toObject(remote.decode(outbound), { defaults: false });
    expect(plain(received)).toEqual(plain(translated));
    const inbound = remote.encode(remote.create(translated)).finish();
    expect(plain(codec.decode(topic, inbound))).toEqual(plain(data));
  }
});
