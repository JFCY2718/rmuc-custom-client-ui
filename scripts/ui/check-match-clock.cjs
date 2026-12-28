// Validate the benchmark's own emitted GameStatus Protobuf data, independently of
// the media timeline. Only use this on the normal-speed, unpaused local fixture.
const assert = require("node:assert/strict");
const { openAsBlob, readFileSync } = require("node:fs");
const path = require("node:path");
const protobuf = require("protobufjs");
const type = protobuf
  .parse(
    readFileSync(path.resolve(__dirname, "../../src/protocol/season27/rmuc_2027.proto"), "utf8"),
    { keepCase: true }
  )
  .root.lookupType("rmuc.season27.GameStatus");

async function measureMatchClock(file) {
  const { ZipReader, BlobReader, TextWriter } =
    await import("@zip.js/zip.js/lib/zip-core-native.js");
  const archive = new ZipReader(new BlobReader(await openAsBlob(file)), { useWebWorkers: false });
  try {
    const entries = await archive.getEntries();
    const telemetry = entries.find((entry) => entry.filename === "telemetry.json");
    assert(telemetry && telemetry.uncompressedSize <= 24 * 1024 * 1024);
    const log = JSON.parse(await telemetry.getData(new TextWriter(), { checkSignature: true }));
    assert.equal(log.format, "rmuc-telemetry/1");
    assert.equal(log.config.season, 2027);
    let first,
      last,
      count = 0,
      peakMs = 0;
    for (const [at, topic, base64] of log.entries) {
      if (topic !== "GameStatus") continue;
      const message = type.decode(Buffer.from(base64, "base64"));
      const {
        stage_elapsed_sec: elapsed,
        stage_countdown_sec: remaining,
        current_stage: stage,
      } = message;
      assert.equal(stage, 4);
      assert.equal(message.is_paused, false);
      assert(Number.isSafeInteger(at) && at > 0);
      assert(
        Object.hasOwn(message, "stage_elapsed_sec") && Object.hasOwn(message, "stage_countdown_sec")
      );
      assert.equal(remaining, Math.max(0, 420 - elapsed));
      if (last) assert(at >= last.at && elapsed >= last.elapsed);
      last = { at, elapsed, remaining };
      first ??= last;
      count++;
      peakMs = Math.max(peakMs, Math.abs(at - first.at - (elapsed - first.elapsed) * 1000));
    }
    assert(count > 1);
    const spanMs = last.at - first.at;
    const elapsedSeconds = last.elapsed - first.elapsed;
    return {
      count,
      firstCountdown: first.remaining,
      lastCountdown: last.remaining,
      spanMs,
      elapsedSeconds,
      driftMs: elapsedSeconds * 1000 - spanMs,
      peakMs,
    };
  } finally {
    await archive.close();
  }
}
function assertMatchClock(measured, seconds) {
  // Elapsed seconds are integer values. Include the whole quantization interval
  // plus 500 ms for sampling and delivery, regardless of the length of the test.
  assert(
    measured.spanMs >= (seconds - 2) * 1000 && measured.count >= 4 * seconds,
    "Missing status samples"
  );
  assert(
    measured.peakMs <= 1500,
    "GameStatus clock differs from the recording timestamps by " + measured.peakMs + " ms"
  );
  if (seconds >= 420) assert.equal(measured.lastCountdown, 0, "Full recording never reached 00:00");
}
module.exports = { measureMatchClock, assertMatchClock };
