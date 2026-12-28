// Publish only after a foreground 420 s soak with recording and release targets.
// The downloadable report is an allowlist projection. Paths, commands, raw
// operator inputs, diagnostic prose and topic contents stay in the local run.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const project = fileURLToPath(new URL("../../", import.meta.url));
const slot = /<script type="application\/json" id="drivingData">([\s\S]*?)<\/script>/g;
const tests = ["control-desktop.cjs", "control-probe.cjs", "soak-driving.cjs"];
// 69 complete six-second cycles, five rows and one final held-input row.
const stimuli = { key: 2512, button: 561, move: 562, wheel: 562 };
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const fromFile = (file) => JSON.parse(readFileSync(file, "utf8"));
const fields = (object, keys) => Object.fromEntries(keys.map((k) => [k, object[k]]));
const order = ["min", "p05", "p50", "p95", "p99", "p999", "max"];
const distribution = (data) => fields(data, ["count", "mean", ...order]);
const rounded = (n) => Math.round(n * 1000) / 1000;
const digest = (value) => assert.match(value, /^[0-9a-f]{64}$/);
const count = (value) => assert(Number.isSafeInteger(value) && value >= 0, "Invalid count");
const reading = (value) => assert(Number.isFinite(value) && value >= 0, "Invalid measurement");
const timestamp = (value) => {
  assert.equal(new Date(value).toISOString(), value);
  return Date.parse(value);
};

function evidence(entry) {
  return {
    ...fields(entry, ["at", "sha256", "source", "received", "reconnects"]),
    control: fields(entry.control, [
      "real",
      "robot",
      "stage",
      "subscriptions",
      "commands",
      "armed",
      "driving",
      "frames",
      "inputAcked",
      "pendingInputs",
      "longestGapMs",
      "release",
    ]),
  };
}

function publicReport(raw) {
  const { summary, video, videoLoss } = raw;
  return {
    format: "rmuc-driving-report/1",
    ...fields(raw, [
      "startedAt",
      "endedAt",
      "seconds",
      "releaseTargets",
      "profile",
      "passed",
      "exeSha256",
      "trainingNode",
      "runtimeSha256",
      "senderSha256",
      "startupMs",
      "escapeToNeutralMs",
      "totalFrames",
      "totalInputAcked",
    ]),
    scriptSha256: fields(raw.scriptSha256, tests),
    fixture: fields(raw.fixture, ["source", "bytes", "accessUnits", "sha256"]),
    limits: fields(raw.limits, ["inputTimeoutMs", "maxHz", "staleVideoMs"]),
    recording: fields(raw.recording, ["elapsedMs", "continuous"]),
    summary: {
      ...fields(summary, ["frames", "elapsedMs", "hz"]),
      gapMs: distribution(summary.gapMs),
      responseMs: distribution(summary.responseMs),
      responseByKindMs: Object.fromEntries(
        Object.keys(stimuli).map((kind) => [kind, distribution(summary.responseByKindMs[kind])])
      ),
    },
    diagnostic: evidence(raw.diagnostic),
    videoLoss: {
      ...fields(videoLoss, ["startupMs", "killToNeutralMs", "frames", "resumedOnRecovery"]),
      diagnostic: evidence(videoLoss.diagnostic),
    },
    video: {
      fps: distribution(video.fps),
      stats: fields(video.stats, [
        "width",
        "height",
        "decoded",
        "dropped",
        "drawGaps",
        "p95DrawFrameAgeMs",
        "p99DrawFrameAgeMs",
        "longestDrawGapMs",
      ]),
      metrics: fields(video.metrics, ["frames_completed", "frames_expired", "receive_errors"]),
    },
    samples: raw.samples.map((point) =>
      fields(point, ["s", "elapsedMs", "frames", "fps", "mqtt", "hz", "maxGapMs"])
    ),
  };
}

function checkDistribution(d, n) {
  assert.equal(d.count, n);
  reading(d.mean);
  let previous = 0;
  for (const key of order) {
    reading(d[key]);
    assert(d[key] >= previous, "Out-of-order " + key);
    previous = d[key];
  }
  assert(d.mean >= d.min && d.mean <= d.max);
}

function checkSamples(run) {
  const { summary, samples, video } = run;
  assert.equal(samples.length, 420);
  const fps = [];
  for (const [i, point] of samples.entries()) {
    assert.equal(point.s, i + 1);
    for (const key of ["frames", "mqtt", "fps"]) count(point[key]);
    for (const key of ["hz", "maxGapMs", "elapsedMs"]) reading(point[key]);
    assert(Math.abs(point.elapsedMs - point.s * 1000) < 1500, "Sample clock mismatch");
    for (const key of ["frames", "mqtt", "elapsedMs"])
      assert(point[key] > (samples[i - 1]?.[key] ?? 0), "Non-increasing " + key);
    assert(point.hz > 0 && point.hz <= 75);
    assert(point.maxGapMs > 0 && point.maxGapMs <= summary.gapMs.max);
    assert(point.fps > 0 && point.fps <= 240);
    fps.push(point.fps);
  }
  const tail = samples.at(-1);
  assert(summary.frames > tail.frames && summary.elapsedMs >= tail.elapsedMs);
  assert(run.diagnostic.received >= tail.mqtt && tail.mqtt > 60 * run.seconds);
  fps.sort((a, b) => a - b);
  const percentile = (p) => fps[Math.ceil(fps.length * p) - 1];
  assert.deepEqual(video.fps, {
    count: fps.length,
    mean: rounded(fps.reduce((sum, v) => sum + v, 0) / fps.length),
    min: fps[0],
    p05: percentile(0.05),
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    p999: percentile(0.999),
    max: fps.at(-1),
  });
  const { stats, metrics } = video;
  assert(video.fps.mean >= 58 && video.fps.p05 >= 55, "Expected sustained 1080p60");
  assert.equal(stats.width, 1920);
  assert.equal(stats.height, 1080);
  for (const n of [stats.decoded, stats.dropped, stats.drawGaps, metrics.frames_completed])
    count(n);
  if (stats.longestDrawGapMs !== null) reading(stats.longestDrawGapMs);
  assert(stats.decoded > 50 * run.seconds && metrics.frames_completed > 50 * run.seconds);
  assert.equal(metrics.frames_expired, 0);
  assert.equal(metrics.receive_errors, 0);
  const { p95DrawFrameAgeMs: p95, p99DrawFrameAgeMs: p99 } = stats;
  reading(p95);
  reading(p99);
  assert(p95 <= 16.7 && p99 >= p95 && p99 <= 33.4, "Drawing age exceeds release target");
}

function checkReceipts(d, total, armed) {
  const c = d.control;
  digest(d.sha256);
  count(d.received);
  assert.equal(d.source, "localhost-rehearsal");
  assert.equal(d.reconnects, 0);
  assert.equal(c.real, false);
  assert.equal(c.robot, 3);
  assert.equal(c.stage, 4);
  assert.equal(c.subscriptions, 23);
  assert.equal(c.commands, 0);
  assert.equal(c.armed, armed);
  assert.equal(c.driving, false);
  assert.equal(c.frames, total);
  assert.equal(c.inputAcked, total, "Missing input PUBACK");
  assert.equal(c.pendingInputs, 0);
  assert.equal(c.release, "归零帧已获代理确认");
  reading(c.longestGapMs);
  assert(c.longestGapMs > 0 && c.longestGapMs < 120);
}

export function verifyPublished(run) {
  assert.equal(run.format, "rmuc-driving-report/1");
  assert.equal(run.seconds, 420);
  assert.equal(run.passed, true);
  assert.equal(run.releaseTargets, true);
  assert.equal(run.profile, "localhost-rehearsal");
  assert.deepEqual(run.limits, { inputTimeoutMs: 120, maxHz: 75, staleVideoMs: 350 });
  for (const value of [
    run.exeSha256,
    run.runtimeSha256,
    run.senderSha256,
    run.fixture.sha256,
    ...tests.map((name) => run.scriptSha256[name]),
  ])
    digest(value);
  assert.match(run.trainingNode, /^v\d+\.\d+\.\d+$/);
  assert.equal(run.fixture.source, "arena27.hevc");
  count(run.fixture.bytes);
  assert(run.fixture.bytes > 0);
  assert.equal(run.fixture.accessUnits, 600);
  const { videoLoss: loss, summary, diagnostic, recording } = run;
  const start = timestamp(run.startedAt),
    end = timestamp(run.endedAt);
  const first = timestamp(diagnostic.at),
    second = timestamp(loss.diagnostic.at);
  assert(first - start >= 420000 && second > first && second <= end);
  assert.equal(recording.continuous, true);
  reading(recording.elapsedMs);
  assert(recording.elapsedMs >= 420000 && recording.elapsedMs <= end - start);
  for (const n of [run.startupMs, loss.startupMs, run.escapeToNeutralMs, loss.killToNeutralMs])
    reading(n);
  assert(run.escapeToNeutralMs < 120);
  assert(loss.killToNeutralMs >= 280 && loss.killToNeutralMs <= 570);
  assert.equal(loss.resumedOnRecovery, false);
  for (const n of [run.totalFrames, summary.frames, loss.frames]) count(n);
  assert(loss.frames > 0 && summary.frames + loss.frames === run.totalFrames);
  assert.equal(run.totalInputAcked, run.totalFrames);
  assert.notEqual(diagnostic.sha256, loss.diagnostic.sha256);
  checkReceipts(diagnostic, summary.frames, true);
  checkReceipts(loss.diagnostic, run.totalFrames, false);
  assert(loss.diagnostic.received > diagnostic.received);
  const { gapMs: gaps, elapsedMs, responseMs: responses, responseByKindMs: byKind } = summary;
  reading(elapsedMs);
  reading(summary.hz);
  assert(elapsedMs >= 420000 && elapsedMs <= recording.elapsedMs);
  checkDistribution(gaps, summary.frames - 1);
  assert(Math.abs(gaps.mean - elapsedMs / gaps.count) <= 0.001);
  assert(Math.abs(summary.hz - (1000 * gaps.count) / elapsedMs) <= 0.001);
  assert(gaps.count <= Math.ceil((75 * elapsedMs) / 1000) && summary.hz >= 60);
  assert(gaps.max < 120 && gaps.p99 <= 30);
  checkDistribution(responses, 4197);
  assert(responses.p95 <= 50 && responses.max < 120);
  let sum = 0;
  for (const [kind, n] of Object.entries(stimuli)) {
    const d = byKind[kind];
    checkDistribution(d, n);
    sum += d.mean * n;
  }
  assert(Math.abs(sum / responses.count - responses.mean) <= 0.00101);
  assert.equal(Math.min(...Object.values(byKind).map((d) => d.min)), responses.min);
  assert.equal(Math.max(...Object.values(byKind).map((d) => d.max)), responses.max);
  checkSamples(run);
  assert.deepEqual(publicReport(run), run, "Unexpected private or unrecognized report fields");
}

function checkDiagnostic(bytes, proof, stalled) {
  assert.equal(sha256(bytes), proof.sha256, "Diagnostic file SHA-256 mismatch");
  const d = JSON.parse(bytes.toString("utf8"));
  for (const key of ["at", "source", "received", "reconnects", "control"])
    assert.deepEqual(d[key], proof[key], "Diagnostic does not match " + key);
  assert.equal(d.status, "connected");
  assert.equal(d.malformed, 0);
  assert.equal(d.dropped, 0);
  assert.equal(d.config.source, "simulator");
  assert.equal(d.config.season, 2027);
  assert.equal(d.config.robot, "infantry1");
  assert.equal(d.config.team, "red");
  count(d.config.port);
  assert(d.config.port > 0 && d.config.port <= 65535);
  assert.equal(d.topics.length, 23);
  const topics = new Map(d.topics.map((t) => [t.topic, t.received]));
  assert.equal(topics.size, 23);
  for (const key of ["GameStatus", "RobotStaticStatus", "RobotDynamicStatus", "CustomByteBlock"])
    assert(topics.get(key) > 0, "No telemetry for " + key);
  assert.equal(d.video.source, "simulator");
  assert.equal(d.video.status, stalled ? "stalled" : "playing");
  return d;
}

export function prepareDrivingReport(raw, loadDiagnostic) {
  assert.equal(raw.format, "rmuc-driving-soak/1");
  assert.equal(raw.seconds, 420, "A passing 420 s run is required");
  assert.equal(raw.passed, true);
  assert(!raw.error);
  assert.equal(raw.recording?.continuous, true, "Use SOAK_FULL_RECORDING=1");
  const report = publicReport(raw);
  verifyPublished(report);
  const receipts = [raw.diagnostic, raw.videoLoss.diagnostic].map((d, i) => {
    assert.match(d.file, /^driving-records-[A-Za-z0-9]{6}\/rmuc-diagnostics-\d{8}-\d{6}\.json$/);
    return checkDiagnostic(loadDiagnostic(d.file), d, i === 1);
  });
  assert.deepEqual(receipts[0].config, receipts[1].config);
  assert.deepEqual(receipts[0].video.stats, raw.video.stats);
  assert.deepEqual(receipts[0].video.metrics, raw.video.metrics);
  return report;
}

function readDiagnostic(name) {
  const root = realpathSync(resolve(project, ".tmp"));
  const file = realpathSync(resolve(root, name));
  const local = relative(root, file);
  assert(!isAbsolute(local) && !local.startsWith(".."), "Diagnostic outside local run");
  return readFileSync(file);
}

function checkFixture(run) {
  const fixture = fromFile(resolve(project, "simulator/fixtures/arena27.json"));
  assert.deepEqual(run.fixture, {
    source: fixture.file,
    sha256: fixture.sha256,
    bytes: fixture.bytes,
    accessUnits: fixture.frames,
  });
  assert.equal(fixture.width, 1920);
  assert.equal(fixture.height, 1080);
  assert.equal(fixture.fps, 60);
}

// Match both the project sources and the copies that the soak actually ran.
// These inputs need not remain installed to inspect a published report.
export function checkBuild(run, root, training, read = readFileSync) {
  const check = (file, expected) =>
    assert.equal(sha256(read(file)), expected, "Unexpected SHA-256: " + file);
  check(resolve(root, "RMUC_CustomClient_2027.exe"), run.exeSha256);
  for (const name of tests) check(resolve(root, "scripts/ui", name), run.scriptSha256[name]);
  check(resolve(root, "simulator/video-sender.mjs"), run.senderSha256);
  check(resolve(root, "simulator/fixtures/arena27.hevc"), run.fixture.sha256);
  const kit = JSON.parse(read(resolve(training, "distribution-manifest.json")).toString("utf8"));
  assert.equal(kit.nodeVersion, run.trainingNode);
  assert.deepEqual(kit.videoFixture, run.fixture);
  check(resolve(training, "runtime/node.exe"), run.runtimeSha256);
  check(resolve(training, "simulator/video-sender.mjs"), run.senderSha256);
  check(resolve(training, "simulator/fixtures/default.hevc"), run.fixture.sha256);
}

export function embeddedDrivingReport(html) {
  const matches = [...html.matchAll(slot)];
  assert.equal(matches.length, 1, "Expected one drivingData slot");
  return JSON.parse(matches[0][1]);
}

export function embedDrivingReport(html, report) {
  embeddedDrivingReport(html);
  const json = JSON.stringify(report).replaceAll("<", "\\u003c");
  const next = html.replace(
    slot,
    () => '<script type="application/json" id="drivingData">' + json + "</script>"
  );
  assert.deepEqual(embeddedDrivingReport(next), report);
  return next;
}

function main() {
  const { values } = parseArgs({ options: { refresh: { type: "string" } } });
  const source = resolve(project, "docs/release/RMUC_2027_driving.json");
  const viewer = resolve(project, "docs/guide/link-report.html");
  if (values.refresh !== undefined) {
    const run = prepareDrivingReport(fromFile(values.refresh), readDiagnostic);
    checkFixture(run);
    checkBuild(
      run,
      project,
      resolve(process.env.RMUC_TRAINING || resolve(project, ".tmp/portable-training"))
    );
    const page = embedDrivingReport(readFileSync(viewer, "utf8"), run);
    writeFileSync(source, JSON.stringify(run, null, 2) + "\n");
    writeFileSync(viewer, page);
  }
  const result = fromFile(source);
  verifyPublished(result);
  checkFixture(result);
  assert.deepEqual(embeddedDrivingReport(readFileSync(viewer, "utf8")), result);
  console.log(
    "PASS 420 s driving, 1080p recording, both releases, embedded report and input PUBACKs",
    result.totalInputAcked,
    "/",
    result.totalFrames
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
