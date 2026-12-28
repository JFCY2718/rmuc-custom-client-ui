// Keep a personal recording from being bundled as the training example by accident.
// The sample is exported with the desktop app, using --speed 3 on the loopback simulator.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { ZipReader, Uint8ArrayReader, Uint8ArrayWriter, TextWriter } from "@zip.js/zip.js";
import protobuf from "protobufjs";

const file = new URL("../../simulator/fixtures/sample-replay.zip", import.meta.url);
const schema = new URL("../../src/protocol/season27/rmuc_2027.proto", import.meta.url);
const reviewed = "3f3aad5b84b9bb26eb791835b2b2f8396ef11116b8ddfbb935c9ad73bcf000c3";

export async function checkTrainingExample(candidate = file) {
  const bytes = await readFile(candidate);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (candidate === file)
    assert.equal(sha256, reviewed, "Review the new example before distributing it");
  const reader = new ZipReader(new Uint8ArrayReader(bytes), {
    checkSignature: true,
    checkOverlappingEntry: true,
    strictness: "strict",
    useWebWorkers: false,
  });
  try {
    const entries = await reader.getEntries();
    assert.equal(entries.length, 3);
    for (const entry of entries) {
      assert(!entry.directory && !entry.encrypted && entry.uncompressedSize < 24 * 1024 * 1024);
    }
    const item = (name) => entries.find((entry) => entry.filename === name);
    const json = async (name) => JSON.parse(await item(name).getData(new TextWriter()));
    const manifest = await json("replay.json");
    const recording = await json("telemetry.json");
    assert.equal(manifest.format, "rmuc-replay/1");
    assert.equal(manifest.telemetry, "telemetry.json");
    assert.equal(manifest.source, "simulator");
    assert.equal(manifest.video, "rmuc-camera-" + manifest.startedAt + ".mp4");
    const video = await item(manifest.video).getData(new Uint8ArrayWriter());
    assert.equal(Buffer.from(video).toString("ascii", 4, 8), "ftyp");
    const identity = { season: 2027, team: "red", robot: "infantry1" };
    assert.deepEqual(manifest.identity, identity);
    assert.equal(recording.format, "rmuc-telemetry/1");
    assert.deepEqual(recording.config, {
      ...identity,
      source: "simulator",
      port: 14333,
      mapWidth: 28,
      mapHeight: 15,
    });
    const messages = recording.entries;
    const start = messages[0][0];
    const duration = messages.at(-1)[0] - start;
    assert.equal(manifest.sessionStart, start);
    assert.equal(manifest.sessionDuration, duration);
    assert(duration > 18000 && duration < 40000);
    assert(manifest.startedAt >= start && manifest.startedAt < start + duration);
    const { root } = protobuf.parse(await readFile(schema, "utf8"), { keepCase: true });
    const packets = (name) => {
      const type = root.lookupType("rmuc.season27." + name);
      return messages
        .filter((entry) => entry[1] === name)
        .map(([at, , data]) => [at - start, type.decode(Buffer.from(data, "base64"))]);
    };
    assert(packets("Event").length >= 2);
    for (const topic of ["PenaltyInfo", "MapClickInfo", "RobotPathPlanInfo"])
      assert(packets(topic).length, "Missing " + topic);
    const hp = packets("RobotDynamicStatus").map(([ms, message]) => [ms, message.current_health]);
    const minimum = Math.min(...hp.map((point) => point[1]));
    assert.equal(minimum, 38);
    const minAt = hp.find((point) => point[1] === minimum)[0];
    assert(minAt > 5500 && minAt < 16000);
    const blocks = packets("CustomByteBlock");
    assert(blocks.length > 500);
    for (const [, { data }] of blocks) assert.deepEqual([...data], [0x27, data[1], 0, 255]);
    return { entries: messages.length, duration, minimum, minAt, sha256 };
  } finally {
    await reader.close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const report = await checkTrainingExample();
  console.log("PASS verified desktop sample, video and telemetry", report);
}
