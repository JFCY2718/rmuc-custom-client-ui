import test from "node:test";
import assert from "node:assert/strict";
import { createSimulationClock } from "./simulation-clock.mjs";
import { createSeason27Simulation } from "./season27-state.mjs";

function virtualClock(advance) {
  let current = 17250,
    wakeup;
  const clock = createSimulationClock(advance, {
    now: () => current,
    arm(fn, ms) {
      assert.equal(wakeup, undefined, "At most one scheduled callback");
      assert(ms >= 1 && Number.isInteger(ms));
      return (wakeup = { fn, ms });
    },
    cancel(job) {
      if (job === wakeup) wakeup = undefined;
    },
  });
  return {
    ...clock,
    get delay() {
      return wakeup?.ms;
    },
    fireAfter(ms) {
      const job = wakeup;
      assert.ok(job);
      wakeup = undefined;
      current += ms;
      job.fn();
    },
  };
}

const game = (packets) => packets.find((p) => p.topic === "GameStatus")?.data;
test("a whole 7-minute clock does not accumulate 8-15 ms of Windows timer lateness per callback", () => {
  const sim = createSeason27Simulation();
  let last,
    callbacks = 0,
    publications = 0;
  const clock = virtualClock((slots) => {
    assert.equal(slots, 1);
    const packet = game(sim.step(slots));
    if (packet) {
      last = packet;
      publications++;
    }
    callbacks++;
  });
  clock.start();
  clock.start();
  assert.equal(last.stage_countdown_sec, 420);
  for (let i = 1; i <= 4200; i++) clock.fireAfter(clock.delay + (i % 2 ? 15 : 8));
  assert.equal(callbacks, 4201);
  assert.equal(publications, 2101);
  assert.equal(last.stage_elapsed_sec, 420);
  assert.equal(last.stage_countdown_sec, 0);
  assert.equal(clock.delay, 92);
  clock.stop();
  assert.equal(clock.delay, undefined);
});
test("early timers wait, suspension skips missed slots once and stopping during an update does not rearm", () => {
  const counts = [];
  const clock = virtualClock((slots) => {
    counts.push(slots);
    if (counts.length === 3) clock.stop();
  });
  clock.start();
  clock.fireAfter(99.5);
  assert.deepEqual(counts, [1]);
  assert.equal(clock.delay, 1);
  clock.fireAfter(4789.5);
  assert.deepEqual(counts, [1, 48]);
  assert.equal(clock.delay, 11);
  clock.fireAfter(11);
  assert.deepEqual(counts, [1, 48, 1]);
  assert.equal(clock.delay, undefined);
  clock.start();
  assert.equal(counts.at(-1), 1);
  clock.stop();
});
test("a delayed 2027 update advances game time and one-shot actions without stale packet bursts", () => {
  const sim = createSeason27Simulation();
  sim.step();
  const delayed = sim.step(120);
  assert.equal(game(delayed).stage_elapsed_sec, 12);
  assert.equal(delayed.filter((p) => p.topic === "RobotDynamicStatus").length, 1);
  assert.equal(delayed.filter((p) => p.topic === "Event" && p.data.event_id === 5).length, 1);
  assert.equal(
    sim.step().some((p) => p.topic === "Event" && p.data.event_id === 5),
    false
  );
  sim.control.update({ paused: true });
  assert.deepEqual(sim.step(320), []);
  sim.control.update({ paused: false });
  assert.equal(game(sim.step(200)).stage_elapsed_sec, 12);
  sim.control.reset();
  const reopened = game(sim.step(4000));
  assert.equal(reopened.stage_elapsed_sec, 0);
  assert.equal(reopened.stage_countdown_sec, 420);
  for (const invalid of [-1, 0, 1.5, NaN]) assert.throws(() => sim.step(invalid), /Invalid clock/);
});
test("accelerated fixtures switch at precise lifecycle boundaries after skipped callbacks", () => {
  const sim = createSeason27Simulation({ scenario: "lifecycle", speed: 10 });
  assert.equal(game(sim.step()).current_stage, 0);
  assert.equal(game(sim.step(3)).current_stage, 1);
  assert.equal(game(sim.step(180)).current_stage, 2);
  assert.equal(game(sim.step(15)).current_stage, 3);
  assert.equal(game(sim.step(5)).stage_countdown_sec, 420);
  assert.equal(game(sim.step(420)).current_stage, 5);
});
