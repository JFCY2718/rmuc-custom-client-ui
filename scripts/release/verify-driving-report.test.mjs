import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { drivingTestRun } from "../ui/smoke-link-report.cjs";
import {
  checkBuild,
  embedDrivingReport,
  embeddedDrivingReport,
  prepareDrivingReport,
  verifyPublished,
} from "./verify-driving-report.mjs";

function fixture() {
  const { raw, files } = drivingTestRun();
  const publish = () => prepareDrivingReport(raw, (name) => files.get(name));
  return { raw, files, publish };
}

test("publication keeps the measurements and strips paths, input, packets and notes", () => {
  const { raw, publish } = fixture();
  const privateValue = "PRIVATE";
  raw.commands = [{ payload: privateValue }];
  raw.samples[55].keyboard_value = 238;
  raw.samples[144].localPath = privateValue;
  raw.summary.responseMs.data = privateValue;
  raw.videoLoss.rawFrames = [privateValue];
  const report = publish();
  assert.equal(report.samples.length, 420);
  assert.equal(report.totalInputAcked, raw.totalFrames);
  assert.equal(report.videoLoss.diagnostic.sha256, raw.videoLoss.diagnostic.sha256);
  const serialized = JSON.stringify(report);
  assert.doesNotMatch(serialized, /PRIVATE|keyboard_value|driving-records-|rmuc-diagnostics-/);
  verifyPublished(JSON.parse(serialized));
  assert.throws(() => verifyPublished({ ...report, diagnosticFile: "unexpected" }), /private/);
});

test("rejects short trials, missing recording and unsafe diagnostic paths before file access", () => {
  for (const patch of [
    { seconds: 30 },
    { passed: false },
    { releaseTargets: false },
    { recording: undefined },
    { recording: { continuous: true, elapsedMs: 419999 } },
    { profile: "referee-control" },
  ]) {
    const { raw } = fixture();
    let reads = 0;
    assert.throws(() => prepareDrivingReport({ ...raw, ...patch }, () => reads++));
    assert.equal(reads, 0);
  }
  for (const file of [
    "../other.json",
    "C:/record.json",
    "//server/record.json",
    "driving-records-AbC123/../file.json",
    "driving-records-AbC123\\report.json",
  ]) {
    const { raw } = fixture();
    let reads = 0;
    raw.diagnostic.file = file;
    assert.throws(() => prepareDrivingReport(raw, () => reads++));
    assert.equal(reads, 0);
  }
});

test("both native diagnostic files must match their hashes, session and measured data", () => {
  for (const stalled of [true, false]) {
    const { raw, files, publish } = fixture();
    const d = stalled ? raw.videoLoss.diagnostic : raw.diagnostic;
    files.set(d.file, Buffer.from("modified"));
    assert.throws(publish, /SHA-256 mismatch/);
  }
  for (const change of [
    (d) => d.control.inputAcked--,
    (d) => d.reconnects++,
    (d) => (d.source = "referee-control"),
    (d) => (d.config.team = "blue"),
    (d) => d.config.port++,
    (d) => (d.video.status = "stalled"),
    (d) => d.video.metrics.frames_completed++,
    (d) => d.video.stats.decoded++,
    (d) => d.topics.pop(),
    (d) => d.malformed++,
  ]) {
    const { raw, files, publish } = fixture();
    const d = raw.diagnostic;
    const data = JSON.parse(files.get(d.file).toString());
    change(data);
    const bytes = Buffer.from(JSON.stringify(data));
    d.sha256 = createHash("sha256").update(bytes).digest("hex");
    files.set(d.file, bytes);
    assert.throws(publish);
  }
});

test("independent sample, percentile, duration, input, release and ACK gates", () => {
  const baseline = fixture().publish();
  for (const mutate of [
    (r) => r.samples.pop(),
    (r) => (r.samples[4].elapsedMs = r.samples[3].elapsedMs),
    (r) => r.samples[251].s++,
    (r) => (r.samples[22].frames = r.samples[21].frames),
    (r) => (r.samples[20].mqtt = 0),
    (r) => (r.samples[11].maxGapMs = 600),
    (r) => (r.samples[33].fps = 58),
    (r) => r.video.fps.p05--,
    (r) => (r.video.stats.p99DrawFrameAgeMs = 33.5),
    (r) => (r.video.stats.p95DrawFrameAgeMs = null),
    (r) => r.video.metrics.receive_errors++,
    (r) => r.video.metrics.frames_expired++,
    (r) => r.summary.hz++,
    (r) => (r.summary.elapsedMs = 419999),
    (r) => r.summary.responseMs.count--,
    (r) => r.summary.responseByKindMs.wheel.count++,
    (r) => r.summary.responseByKindMs.key.mean++,
    (r) => r.summary.gapMs.count--,
    (r) => (r.summary.gapMs.max = 120),
    (r) => (r.summary.gapMs.p99 = 40),
    (r) => r.diagnostic.control.inputAcked--,
    (r) => (r.diagnostic.control.release = "归零已发送，等待代理确认"),
    (r) => (r.escapeToNeutralMs = 120),
    (r) => (r.videoLoss.killToNeutralMs = 700),
    (r) => r.videoLoss.diagnostic.control.pendingInputs++,
    (r) => (r.videoLoss.diagnostic.control.armed = true),
    (r) => (r.videoLoss.resumedOnRecovery = true),
    (r) => r.totalInputAcked--,
    (r) => r.videoLoss.frames--,
    (r) => (r.endedAt = r.startedAt),
  ]) {
    const copy = structuredClone(baseline);
    mutate(copy);
    assert.throws(() => verifyPublished(copy), undefined, String(mutate));
  }
});

test("matches the executable, desktop tests, sender, runtime and both copies of the HEVC file", () => {
  const report = fixture().publish();
  const root = resolve(".tmp", "memory-project"),
    training = resolve(root, "kit");
  const data = new Map();
  data.set(resolve(root, "RMUC_CustomClient_2027.exe"), "fake.exe");
  for (const name of Object.keys(report.scriptSha256))
    data.set(resolve(root, "scripts/ui", name), name);
  data.set(resolve(root, "simulator/video-sender.mjs"), "fake.sender");
  data.set(resolve(root, "simulator/fixtures/arena27.hevc"), "video");
  data.set(resolve(training, "simulator/video-sender.mjs"), "fake.sender");
  data.set(resolve(training, "simulator/fixtures/default.hevc"), "video");
  data.set(resolve(training, "runtime/node.exe"), "fake.node");
  data.set(
    resolve(training, "distribution-manifest.json"),
    JSON.stringify({
      nodeVersion: report.trainingNode,
      videoFixture: report.fixture,
    })
  );
  const validate = (bad) =>
    checkBuild(report, root, training, (file) => Buffer.from(file === bad ? "{}" : data.get(file)));
  validate();
  for (const path of data.keys()) assert.throws(() => validate(path), undefined, path);
});

test("the two independently refreshed report slots cannot clobber each other", () => {
  const report = fixture().publish();
  const original = '<script type="application/json" id="baseline">{"v":0}</script>';
  const slot = '<script type="application/json" id="drivingData">null</script>';
  const page = original + slot;
  assert.equal(embeddedDrivingReport(page), null);
  const updated = embedDrivingReport(page, report);
  assert(updated.startsWith(original));
  assert.equal(embedDrivingReport(updated, report), updated);
  const replacement = updated.replace(
    /<script type="application\/json" id="baseline">([\s\S]*?)<\/script>/g,
    () => original.replace('{"v":0}', '{"v":1}')
  );
  assert.deepEqual(embeddedDrivingReport(replacement), report);
  assert.throws(() => embedDrivingReport(original, report), /one drivingData/);
  assert.throws(() => embedDrivingReport(page + slot, report), /one drivingData/);
});
