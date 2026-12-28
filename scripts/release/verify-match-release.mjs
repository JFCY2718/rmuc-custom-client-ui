// Cross-check all three experiments against the exact binaries handed to the
// operator. The ordinary source checks run without an installed kit or FFmpeg.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createReadStream, openAsBlob, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { verifyTerminal } from "./terminal-integrity.mjs";
import { checkBuild, verifyPublished, embeddedDrivingReport } from "./verify-driving-report.mjs";

const project = fileURLToPath(new URL("../../", import.meta.url));
const name = "RMUC_CustomClient_2027";
const executable = name + ".exe",
  portable = name + "-portable";
const replay = "RMUC_2027_整局联调复盘.zip";
const doc = (type) => join(project, "docs", "release", "RMUC_2027_" + type + ".json");
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const sha = (data) => createHash("sha256").update(data).digest("hex");
const digest = (value) => assert.match(value, /^[a-f0-9]{64}$/);
const integer = (value, min = 0) =>
  assert(Number.isSafeInteger(value) && value >= min, "Invalid measurement: " + value);
const exactKeys = (data, keys) =>
  assert.deepEqual(Object.keys(data).sort(), keys.split(" ").sort());
const records = () => ({
  driving: json(doc("driving")),
  soak: json(doc("soak")),
  inspection: json(doc("inspection")),
});

// Only numeric summaries and fixed labels belong in the public lifecycle
// record. Do not copy paths, operator input, radio traffic or screenshots.
export function verifyLifecycle(run) {
  exactKeys(
    run,
    "format profile robot speed exeSha256 scriptSha256 fixtureSha256 stages startedAt prep matchMs matchFrames keyboard endedAt acknowledged commands passed"
  );
  assert.equal(run.format, "rmuc-lifecycle/1");
  assert.equal(run.profile, "localhost-rehearsal");
  assert.equal(run.robot, 104);
  assert.equal(run.speed, 1, "A real-time rehearsal is required");
  assert.equal(run.passed, true);
  for (const hash of [run.exeSha256, run.scriptSha256, run.fixtureSha256]) digest(hash);
  for (const value of [run.startedAt, run.endedAt])
    assert.equal(new Date(value).toISOString(), value);
  const stages = run.stages;
  assert.equal(stages.length, 6);
  const origins = [0, 3, 183, 198, 203, 623];
  const durations = [3, 180, 15, 5, 420, 0];
  exactKeys(run.prep, "frames remaining");
  integer(run.prep.frames, 60 * 140);
  assert(run.prep.frames <= 75 * 150 + 2);
  integer(run.prep.remaining, 20);
  assert(run.prep.remaining <= 30);
  for (const [i, row] of stages.entries()) {
    exactKeys(row, "stage elapsedMs remaining frames");
    assert.equal(row.stage, i);
    for (const n of [row.elapsedMs, row.remaining, row.frames]) integer(n);
    assert(
      row.remaining <= durations[i] && row.remaining >= Math.max(0, durations[i] - 2),
      "Unexpected phase countdown"
    );
    if (i < 5)
      assert.equal(row.frames, i < 2 ? 0 : run.prep.frames, "Traffic before manual match start");
    if (i) {
      const span = row.elapsedMs - stages[i - 1].elapsedMs;
      assert(
        Math.abs(span - (origins[i] - origins[i - 1]) * 1000) < 1500,
        "Incorrect stage duration"
      );
    }
  }
  assert(Math.abs(stages[5].elapsedMs - stages[0].elapsedMs - 623000) < 1500);
  assert(Date.parse(run.endedAt) - Date.parse(run.startedAt) >= stages[5].elapsedMs);
  assert.equal(run.matchMs, stages[5].elapsedMs - stages[4].elapsedMs);
  integer(run.matchFrames, 60 * 417);
  assert(run.matchFrames <= 75 * 421 + 2);
  const total = run.matchFrames + run.prep.frames;
  assert(stages[5].frames > run.prep.frames && stages[5].frames <= total);
  assert.deepEqual(run.keyboard, {
    frames: total,
    invalid: 0,
    interruptions: 0,
    neutral: true,
    state: "stopped",
  });
  assert.equal(run.acknowledged, total);
  assert.equal(run.commands, 1);
}

export function verifyRelease(entry, { driving, soak, inspection }) {
  exactKeys(entry, "format artifacts lifecycle");
  assert.equal(entry.format, "rmuc-match-release/1");
  const { lifecycle: run, artifacts } = entry;
  verifyLifecycle(run);
  verifyPublished(driving);
  assert.equal(soak.passed, true);
  assert.equal(soak.seconds, 420);
  assert.equal(soak.fullRecording, true);
  for (const trial of [driving, soak]) {
    assert.equal(trial.exeSha256, run.exeSha256, "Different tested executable");
    assert.equal(trial.fixture.sha256, run.fixtureSha256, "Different training video");
  }
  assert.deepEqual(driving.fixture, soak.fixture);
  assert.equal(driving.trainingNode, soak.trainingNode);
  exactKeys(artifacts, "executable archive manifest replay");
  for (const file of Object.values(artifacts)) {
    exactKeys(file, "bytes sha256");
    digest(file.sha256);
    integer(file.bytes, 1);
  }
  assert.equal(artifacts.executable.sha256, run.exeSha256);
  assert.equal(artifacts.replay.sha256, inspection.archiveSha256);
  assert.equal(artifacts.replay.bytes, soak.archive.bytes);
  const { recording, packets, video, clock } = inspection;
  digest(inspection.videoSha256);
  assert.deepEqual(clock, soak.archive.clock);
  assert.equal(clock.lastCountdown, 0);
  assert.equal(recording.format, "rmuc-replay/1");
  assert.deepEqual(recording.identity, { season: 2027, team: "red", robot: "infantry1" });
  assert.equal(recording.durationMs, soak.archive.telemetryMs);
  assert.equal(recording.offsetMs, soak.archive.offsetMs);
  assert.equal(packets.messages, soak.archive.messages);
  const counts = Object.values(packets.topics);
  counts.forEach((n) => integer(n, 1));
  assert.equal(
    counts.reduce((a, n) => a + n, 0),
    packets.messages
  );
  assert.equal(packets.topics.GameStatus, clock.count);
  assert.equal(packets.topics.CustomByteBlock, packets.byteCount);
  assert.equal(packets.sequenceBreaks, 0);
  assert(Math.abs(packets.byteHz - 50) < 1);
  assert.equal(video.backwards, 0);
  integer(video.frames, 25 * 420);
  assert(Math.abs(video.lastMs - video.firstMs - soak.archive.videoMs) < 1000);
}

async function describe(file) {
  const hash = createHash("sha256");
  let bytes = 0;
  for await (const chunk of createReadStream(file)) {
    bytes += chunk.length;
    hash.update(chunk);
  }
  return { bytes, sha256: hash.digest("hex") };
}

// Inspect the Windows archive without extracting any paths from untrusted ZIP
// entries. Only a known, verified local manifest can supply an expected name.
async function verifyArchive(file, manifest, meta) {
  const { ZipReader, BlobReader, Uint8ArrayWriter } =
    await import("@zip.js/zip.js/lib/zip-core-native.js");
  const expected = new Map(manifest.files.map((item) => [portable + "/" + item.path, item]));
  expected.set(portable + "/manifest.json", meta);
  const reader = new ZipReader(new BlobReader(await openAsBlob(file)), {
    strictness: "strict",
    checkOverlappingEntry: true,
    checkSignature: true,
    useWebWorkers: false,
  });
  try {
    for await (const item of reader.getEntriesGenerator()) {
      const target = expected.get(item.filename);
      assert(
        target && !item.encrypted && !item.directory,
        "Unexpected or duplicate archive entry: " + item.filename
      );
      assert.equal(item.uncompressedSize, target.bytes);
      assert.equal(sha(await item.getData(new Uint8ArrayWriter())), target.sha256, item.filename);
      expected.delete(item.filename);
    }
    assert.equal(expected.size, 0, "Incomplete portable ZIP");
  } finally {
    await reader.close();
  }
}

async function measure({ driving, soak }, refresh) {
  const kit = join(project, portable);
  const result = verifyTerminal(kit);
  assert.deepEqual(result.issues, []);
  const index = join(kit, "manifest.json");
  const manifest = json(index);
  const training = join(kit, "training");
  const archive = kit + ".zip";
  assert.equal(manifest.files.length, result.count);
  const expected = json(join(training, "distribution-manifest.json"));
  assert.deepEqual(expected.videoFixture, driving.fixture);
  assert.deepEqual(manifest.fixture, driving.fixture);
  const artifacts = {
    executable: await describe(join(project, executable)),
    archive: await describe(archive),
    manifest: await describe(index),
    replay: await describe(join(project, replay)),
  };
  assert.deepEqual(
    await describe(join(kit, executable)),
    artifacts.executable,
    "Installed EXE differs"
  );
  for (const [file, value] of Object.entries(soak.simulationSha256)) {
    assert(["mqtt-2027.mjs", "season27-state.mjs", "simulation-clock.mjs"].includes(file));
    assert.equal((await describe(join(training, "simulator", file))).sha256, value);
  }
  const page = readFileSync(join(kit, "链路报告.html"), "utf8");
  assert.deepEqual(embeddedDrivingReport(page), driving);
  const baseline = page.match(
    /<script type="application\/json" id="baseline">([\s\S]*?)<\/script>/
  );
  assert(baseline);
  assert.deepEqual(JSON.parse(baseline[1]), soak);
  if (refresh) {
    checkBuild(driving, project, training);
    await verifyArchive(archive, manifest, artifacts.manifest);
  }
  return artifacts;
}

async function main() {
  const { values } = parseArgs({
    options: { files: { type: "boolean" }, refresh: { type: "string" } },
  });
  const data = records(),
    target = doc("match");
  if (values.refresh !== undefined) {
    const lifecycle = json(resolve(values.refresh));
    verifyLifecycle(lifecycle);
    assert.equal(
      lifecycle.scriptSha256,
      sha(readFileSync(join(project, "scripts/ui/smoke-lifecycle.cjs")))
    );
    const artifacts = await measure(data, true);
    const entry = { format: "rmuc-match-release/1", artifacts, lifecycle };
    verifyRelease(entry, data);
    writeFileSync(target, JSON.stringify(entry, null, 2) + "\n");
  }
  const entry = json(target);
  verifyRelease(entry, data);
  if (values.files)
    assert.deepEqual(
      await measure(data, false),
      entry.artifacts,
      "Files differ from tested release"
    );
  console.log(
    "PASS real-time six-stage rehearsal, input ACKs, recording and executable identities",
    entry.lifecycle.acknowledged
  );
  if (values.files)
    console.log(
      "PASS local executable, unpacked kit, embedded reports, portable ZIP and replay hashes"
    );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
