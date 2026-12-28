import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verifyRelease } from "./verify-match-release.mjs";

const load = (name) =>
  JSON.parse(
    readFileSync(new URL("../../docs/release/RMUC_2027_" + name + ".json", import.meta.url), "utf8")
  );
const shipped = load("match");
const records = { driving: load("driving"), soak: load("soak"), inspection: load("inspection") };

// Start from the recorded evidence. Never produce a passing release record from
// accelerated examples or manufactured measurements.
test("actual real-time run and two independent load tests refer to the same client", () => {
  verifyRelease(shipped, records);
});
function rejects(mutator) {
  const entry = structuredClone(shipped);
  const reports = structuredClone(records);
  mutator(entry.lifecycle, reports, entry.artifacts);
  assert.throws(() => verifyRelease(entry, reports), assert.AssertionError);
}
test("elapsed time cannot be substituted by a shorter rehearsal or a running counter", () => {
  rejects((run) => {
    run.speed = 5;
  });
  rejects((run) => {
    run.stages.splice(3, 1);
  });
  rejects((run) => {
    run.stages[4].elapsedMs -= 2000;
  });
  rejects((run) => {
    run.stages[5].remaining = 1;
  });
  rejects((run) => {
    run.endedAt = run.startedAt;
  });
});
test("a non-neutral end, interrupted controls, missing receipt or unsolicited transmission cannot pass", () => {
  rejects((run) => {
    run.acknowledged--;
  });
  rejects((run) => {
    run.keyboard.neutral = false;
  });
  rejects((run) => {
    run.keyboard.interruptions = 1;
  });
  rejects((run) => {
    run.stages[3].frames++;
  });
  rejects((run) => {
    run.commands++;
  });
  rejects((run) => {
    run.prep.remaining = 35;
  });
  rejects((run) => {
    run.matchFrames--;
  });
});
test("the on-stage measurements may not be relabeled as real network or contain private data", () => {
  rejects((run) => {
    run.profile = "Competition";
  });
  rejects((run) => {
    run.outputDirectory = "private";
  });
  rejects((run) => {
    run.stages[2].input = [7];
  });
  rejects((run) => {
    run.keyboard.raw = [1, 3, 4];
  });
});
test("mismatched program, fixture, recording, game clock and packet counts fail", () => {
  const other = "0".repeat(64);
  rejects((_, r) => {
    r.soak.exeSha256 = other;
  });
  rejects((_, r) => {
    r.soak.fixture.sha256 = other;
  });
  rejects((_, r) => {
    r.inspection.clock.count++;
  });
  rejects((_, r) => {
    r.inspection.recording.offsetMs++;
  });
  rejects((_, r) => {
    r.inspection.packets.sequenceBreaks = 1;
  });
  rejects((_, r) => {
    r.inspection.packets.topics.CustomByteBlock--;
  });
  rejects((_, r) => {
    r.inspection.video.backwards = 2;
  });
  rejects((_, r, files) => {
    files.replay.sha256 = other;
  });
});
