// @vitest-environment node
// Exercise the application's actual codec against a separate flat .proto file.
// Only parse schema text. Never execute scripts or follow imports in the other project.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import protobuf from "protobufjs";
import {
  createSeason27Codec,
  DOWNLINK_TOPICS,
  UPLINK_TOPICS,
} from "../../src/protocol/season27/wire";
const input = process.env.RMUC_PEER_PROTO;
const source = readFileSync("src/protocol/season27/rmuc_2027.proto", "utf8");
// The default covers the literal uint32 interpretation of the ambiguous radar declaration.
// An independent source may be selected explicitly without vendoring its contents.
const schema = input
  ? readFileSync(input, "utf8")
  : source.replace(
      "repeated RadarSingleRobotInfo RadarSingleRobotInfo = 1;",
      "repeated uint32 RadarSingleRobotInfo = 1;"
    );
const parse = (text) => protobuf.parse(text, { keepCase: true }).root.resolveAll();
const reference = parse(source),
  peer = parse(schema);
const topics = [...DOWNLINK_TOPICS, ...UPLINK_TOPICS];
const radar = "RadarInfoToClient";
const key = "RadarSingleRobotInfo";
const codec = createSeason27Codec();
const packed = peer.lookupType(radar).fields[key]?.type === "uint32";
const fields = (type) =>
  type.fieldsArray
    .map((field) => ({
      name: field.name,
      id: field.id,
      type: field.resolvedType?.name ?? field.type,
      repeated: field.repeated,
      optional: !!field.options?.proto3_optional,
    }))
    .sort((a, b) => a.id - b.id);

it("checks all 33 peer definitions and isolates only the documented field-1 radar variant", () => {
  for (const name of [...topics, key]) {
    const actual = fields(peer.lookupType(name));
    const expected = fields(reference.lookupType(name));
    if (name === radar && packed) expected[0].type = "uint32";
    expect(actual, name).toEqual(expected);
  }
  if (input)
    console.log(
      "Peer SHA-256",
      createHash("sha256").update(schema).digest("hex"),
      "33 definitions, radar",
      packed ? "uint32" : "nested"
    );
});

function value(field, extreme) {
  if (field.resolvedType instanceof protobuf.Type) return sample(field.resolvedType, extreme);
  switch (field.type) {
    case "bytes":
      return extreme ? Uint8Array.of(0, 255, 39, 160) : new Uint8Array();
    case "string":
      return extreme ? "RMUC 测试" : "";
    case "bool":
      return extreme;
    case "float":
      return extreme ? -18.125 : 0;
    case "int32":
      return extreme ? -2147483648 : 0;
    case "uint32":
      return extreme ? 4294967295 : 0;
    case "uint64":
      return extreme ? "18446744073709551615" : 0;
    default:
      throw new Error("Unknown peer field type: " + field.type);
  }
}
function sample(type, extreme) {
  return Object.fromEntries(
    type.fieldsArray.map((field) => [
      field.name,
      field.repeated ? [value(field, false), value(field, extreme)] : value(field, extreme),
    ])
  );
}
const options = { longs: String, bytes: Array, defaults: false };
it.each(topics)(
  "transcodes %s in both directions with absent fields, present zeroes, and boundary values",
  (topic) => {
    const type = peer.lookupType(topic);
    for (const data of [{}, sample(type, false), sample(type, true)]) {
      const object = type.fromObject(data);
      const wire = type.encode(object).finish();
      const received = codec.decode(topic, wire);
      if (topic === radar && packed) expect(received[key]).toEqual(data[key] ?? []);
      const fromApp = codec.encode(topic, received);
      expect(type.toObject(type.decode(fromApp), options)).toEqual(type.toObject(object, options));
      // Check independently constructed values in the app -> peer direction as well.
      const direct = codec.encode(topic, data);
      expect(type.toObject(type.decode(direct), options)).toEqual(type.toObject(object, options));
    }
  }
);
