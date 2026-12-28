// The portable HTML embeds the same measurements that are available separately for analysis.
// --refresh FILE is an explicit maintainer operation after running the full acceptance suite.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { refresh: { type: "string" } } });
const project = fileURLToPath(new URL("../../", import.meta.url));
const source = resolve(project, "docs/release/RMUC_2027_soak.json");
const viewer = resolve(project, "docs/guide/link-report.html");
const data = readFileSync(values.refresh ?? source, "utf8");
const run = JSON.parse(data);
const fixture = JSON.parse(
  readFileSync(resolve(project, "simulator/fixtures/arena27.json"), "utf8")
);
const html = readFileSync(viewer, "utf8");
const slot = /<script type="application\/json" id="baseline">([\s\S]*?)<\/script>/g;
assert.equal([...html.matchAll(slot)].length, 1);
assert.equal(run.passed, true);
assert.deepEqual(run.errors, []);
assert.match(run.exeSha256, /^[0-9a-f]{64}$/);
assert.equal(run.seconds, 420);
assert.equal(run.fullRecording, true);
assert.equal(run.byteHz, 50);
assert.equal(run.fixture.sha256, fixture.sha256);
assert.equal(run.fixture.bytes, fixture.bytes);
assert.equal(run.fixture.accessUnits, fixture.frames);
assert.equal(run.samples.length, run.seconds);
assert.equal(run.video["视频尺寸"], "1920 × 1080");
assert(run.recordToSec - run.recordFromSec >= run.seconds - 2);
assert(
  Number.isFinite(Date.parse(run.startedAt)) &&
    Date.parse(run.endedAt) - Date.parse(run.startedAt) >= run.seconds * 1000
);
for (const [index, point] of run.samples.entries()) {
  assert.equal(point.s, index + 1);
  assert(Number.isSafeInteger(point.fps) && point.fps >= 0 && point.fps <= 240);
  assert(Number.isSafeInteger(point.mqtt) && point.mqtt >= (run.samples[index - 1]?.mqtt || 0));
  if (point.s === 2 || point.s % 15 === 0) {
    assert(Math.abs(point.elapsed - point.s * 1000) < 1500);
    assert(Number.isSafeInteger(point.complete) && Number.isSafeInteger(point.packets));
  }
}
const fps = run.samples
  .slice(3)
  .map((s) => s.fps)
  .sort((a, b) => a - b);
const tail = run.samples.at(-1);
const mean = fps.reduce((sum, value) => sum + value, 0) / fps.length;
const p05 = fps[Math.floor(fps.length * 0.05)];
assert.deepEqual(run.summary, {
  mean,
  p05,
  median: fps[Math.floor(fps.length / 2)],
  minimum: fps[0],
  max: fps.at(-1),
  noImage: fps.filter((v) => !v).length,
  frames: tail.complete,
  packets: tail.mqtt,
});
assert(mean >= 58 && p05 >= 55 && fps[0] > 0);
const p95 = parseFloat(run.video["P95 耗时¹"]),
  p99 = parseFloat(run.video["P99 耗时¹"]);
assert(p95 >= 0 && p95 <= 16.7 && p99 >= p95 && p99 <= 33.4);
assert.equal(tail.receiveErrors, 0);
assert.equal(tail.expired, 0);
assert(tail.complete > 50 * run.seconds && tail.mqtt > 60 * run.seconds);
assert(run.archive.messages > run.seconds * 60);
const clock = run.archive.clock;
assert(Number.isInteger(clock.count) && clock.count >= run.seconds * 4);
assert(clock.spanMs >= (run.seconds - 2) * 1000 && clock.spanMs <= run.archive.telemetryMs);
assert(clock.firstCountdown >= 418 && clock.firstCountdown <= 420);
assert.equal(clock.lastCountdown, 0);
assert.equal(clock.driftMs, clock.elapsedSeconds * 1000 - clock.spanMs);
assert(Math.abs(clock.driftMs) <= clock.peakMs && clock.peakMs <= 1500);
for (const name of ["mqtt-2027.mjs", "season27-state.mjs", "simulation-clock.mjs"]) {
  assert.match(run.simulationSha256[name], /^[a-f0-9]{64}$/);
  if (values.refresh)
    assert.equal(
      createHash("sha256")
        .update(readFileSync(resolve(project, "simulator", name)))
        .digest("hex"),
      run.simulationSha256[name],
      "Unexpected simulator file " + name
    );
}
assert.deepEqual(run.archive.resolution, [1920, 1080]);
assert(
  run.archive.videoMs >= (run.seconds - 4) * 1000 &&
    run.archive.telemetryMs >= (run.seconds - 2) * 1000
);
assert(run.archive.seekMs > (run.seconds - 15) * 1000 && run.archive.advancedMs > 500);
assert(run.archive.pausedDriftMs >= 0 && run.archive.pausedDriftMs < 350);
if (values.refresh) {
  const exe = readFileSync(resolve(project, "RMUC_CustomClient_2027.exe"));
  assert.equal(
    createHash("sha256").update(exe).digest("hex"),
    run.exeSha256,
    "Build does not match result"
  );
  const raw = JSON.stringify(run).replaceAll("<", "\\u003c");
  const page = html.replace(
    slot,
    () => '<script type="application/json" id="baseline">' + raw + "</script>"
  );
  writeFileSync(source, JSON.stringify(run, null, 2) + "\n");
  writeFileSync(viewer, page);
}
const match = slot.exec(readFileSync(viewer, "utf8"));
assert.deepEqual(JSON.parse(match[1]), run);
console.log(
  "PASS whole match 1080p recording, game countdown, independently recomputed FPS distribution and embedded report",
  run.samples.length,
  "samples"
);
