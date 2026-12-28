// Optional, independent audit of a *local test:soak* export. A real match can
// have different byte layouts, intentional pauses and a different clock source.
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createReadStream, createWriteStream, openAsBlob, readFileSync } = require("node:fs");
const { mkdir, mkdtemp, rmdir, stat, unlink } = require("node:fs/promises");
const path = require("node:path");
const { createInterface } = require("node:readline");
const { Writable } = require("node:stream");
const { finished } = require("node:stream/promises");
const protobuf = require("protobufjs");
const { measureMatchClock, assertMatchClock } = require("./check-match-clock.cjs");

async function digest(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
function checkPackets(log) {
  assert.equal(log.format, "rmuc-telemetry/1");
  assert.equal(log.config.season, 2027);
  assert.equal(log.config.source, "simulator");
  const root = protobuf.parse(
    readFileSync(path.join(__dirname, "../../src/protocol/season27/rmuc_2027.proto"), "utf8"),
    { keepCase: true }
  ).root;
  const topics = new Map();
  let previousTime = 0,
    byteCount = 0,
    firstByte,
    lastByte,
    previousSequence,
    maxByteGapMs = 0,
    breaks = 0;
  for (const [at, topic, base64] of log.entries) {
    assert(Number.isSafeInteger(at) && at >= previousTime);
    previousTime = at;
    assert.match(topic, /^[A-Za-z][A-Za-z0-9_]{0,79}$/);
    const type = root.lookupType("rmuc.season27." + topic);
    const entry = type.decode(Buffer.from(base64, "base64"));
    topics.set(topic, (topics.get(topic) || 0) + 1);
    if (topic !== "CustomByteBlock") continue;
    const payload = entry.data;
    assert(payload.length === 4 && payload[0] === 0x27 && payload[2] === 0 && payload[3] === 0xff);
    if (byteCount > 0) {
      if (payload[1] !== ((previousSequence + 1) & 255)) breaks++;
      maxByteGapMs = Math.max(maxByteGapMs, at - lastByte);
    }
    firstByte ??= at;
    previousSequence = payload[1];
    lastByte = at;
    byteCount++;
  }
  assert(byteCount > 1 && lastByte > firstByte, "Expected the benchmark's 50 Hz byte stream");
  return {
    messages: log.entries.length,
    topics: Object.fromEntries(topics),
    byteCount,
    byteHz: ((byteCount - 1) * 1000) / (lastByte - firstByte),
    maxByteGapMs,
    sequenceBreaks: breaks,
  };
}

async function inspectVideo(file) {
  // showinfo reports a presentation timestamp and checksum after scaling each
  // decoded frame. This measures presentation gaps, not camera-to-screen latency.
  const child = spawn(
    process.env.RMUC_FFMPEG || "ffmpeg",
    [
      "-hide_banner",
      "-nostdin",
      "-nostats",
      "-xerror",
      "-threads",
      "4",
      "-i",
      file,
      "-map",
      "0:v:0",
      "-an",
      "-sn",
      "-vf",
      "scale=96:54:flags=area,format=gray,showinfo",
      "-vsync",
      "0",
      "-f",
      "null",
      "-",
    ],
    { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] }
  );
  let first,
    last,
    previous,
    equalPairs = 0,
    frames = 0,
    backwards = 0;
  const gaps = [],
    diagnostics = [];
  const lines = createInterface({ input: child.stderr });
  lines.on("line", (line) => {
    if (diagnostics.length >= 6) diagnostics.shift();
    diagnostics.push(line);
    const match = /\bn:\s*\d+.*?\bpts_time:\s*([\d+.eE-]+)\s.*?\bchecksum:([A-Fa-f0-9]+)/.exec(
      line
    );
    if (!match) return;
    const time = Number(match[1]) * 1000;
    first ??= time;
    if (last !== undefined) {
      if (time < last) backwards++;
      gaps.push(time - last);
      if (previous === match[2]) equalPairs++;
    }
    frames++;
    previous = match[2];
    last = time;
  });
  const [code] = await once(child, "close");
  assert.equal(code, 0, diagnostics.join("\n"));
  assert(
    frames > 1 && last > first,
    "No video timestamps in FFmpeg output: " + diagnostics.join("\n")
  );
  gaps.sort((a, b) => a - b);
  const percentile = (q) => Math.round(gaps[Math.ceil(gaps.length * q) - 1] * 10) / 10;
  assert.equal(backwards, 0, "Non-monotonic video presentation timestamps");
  return {
    frames,
    firstMs: first,
    lastMs: last,
    backwards,
    equalPairs,
    gapsOver50ms: gaps.filter((ms) => ms > 50.01).length,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    p99Ms: percentile(0.99),
    maxMs: percentile(1),
  };
}

async function inspect(file, seconds) {
  const { ZipReader, BlobReader, TextWriter } =
    await import("@zip.js/zip.js/lib/zip-core-native.js");
  assert((await stat(file)).size <= 300 * 1024 * 1024);
  const clock = await measureMatchClock(file);
  assertMatchClock(clock, seconds);
  await mkdir(".tmp", { recursive: true });
  const dir = await mkdtemp(path.resolve(".tmp", "inspect-match-"));
  let saved;
  try {
    const archive = new ZipReader(new BlobReader(await openAsBlob(file)), {
      useWebWorkers: false,
      strictness: "strict",
      checkSignature: true,
      checkOverlappingEntry: true,
    });
    let packets, recording;
    try {
      const entries = await archive.getEntries();
      assert.equal(entries.length, 3);
      for (const item of entries) {
        assert(!item.directory && !item.encrypted && item.compressionMethod === 0);
        assert(item.uncompressedSize > 0 && item.compressedSize === item.uncompressedSize);
      }
      const video = entries.find((v) => /^rmuc-camera-\d{13}\.(mp4|webm)$/.test(v.filename));
      const json = entries.find((v) => v.filename === "telemetry.json");
      const index = entries.find((v) => v.filename === "replay.json");
      assert(video && video.uncompressedSize <= 256 * 1024 * 1024);
      assert(json && json.uncompressedSize <= 24 * 1024 * 1024);
      assert(index && index.uncompressedSize <= 4096);
      const meta = JSON.parse(await index.getData(new TextWriter()));
      const log = JSON.parse(await json.getData(new TextWriter()));
      packets = checkPackets(log);
      const { season, team, robot } = log.config;
      assert.equal(meta.format, "rmuc-replay/1");
      assert.equal(meta.video, video.filename);
      assert.equal(meta.telemetry, json.filename);
      assert.equal(meta.source, log.config.source);
      assert.equal(video.filename, "rmuc-camera-" + meta.startedAt + path.extname(video.filename));
      assert.deepEqual(meta.identity, { season, team, robot });
      assert.deepEqual(meta.identity, { season: 2027, team: "red", robot: "infantry1" });
      assert.equal(meta.sessionStart, log.entries[0][0]);
      assert.equal(meta.sessionDuration, log.entries.at(-1)[0] - meta.sessionStart);
      assert(Number.isSafeInteger(meta.startedAt));
      assert(meta.startedAt >= meta.sessionStart && meta.startedAt < log.entries.at(-1)[0]);
      recording = {
        format: meta.format,
        identity: meta.identity,
        offsetMs: meta.startedAt - meta.sessionStart,
        durationMs: meta.sessionDuration,
        container: path.extname(meta.video).slice(1),
        videoBytes: video.uncompressedSize,
        telemetryBytes: json.uncompressedSize,
      };
      saved = path.join(dir, video.filename);
      const stream = createWriteStream(saved, { flags: "wx" });
      const complete = finished(stream);
      try {
        await video.getData(Writable.toWeb(stream), { checkSignature: true });
        await complete;
      } finally {
        stream.destroy();
        await complete.catch(() => {});
      }
    } finally {
      await archive.close();
    }
    const video = await inspectVideo(saved);
    assert(video.lastMs - video.firstMs >= (seconds - 4) * 1000);
    return {
      archiveSha256: await digest(file),
      videoSha256: await digest(saved),
      recording,
      clock,
      packets,
      video,
    };
  } finally {
    if (saved)
      await unlink(saved).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
    await rmdir(dir);
  }
}

if (require.main === module) {
  const seconds = Number(process.env.SOAK_SECONDS || 420);
  const file = process.env.RMUC_BENCH_ARCHIVE;
  if (!file || !Number.isInteger(seconds) || seconds < 30 || seconds > 540)
    throw new Error(
      "Set RMUC_BENCH_ARCHIVE to a local test:soak recording and SOAK_SECONDS to its duration"
    );
  inspect(path.resolve(file), seconds)
    .then((evidence) => console.log(JSON.stringify(evidence, null, 2)))
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
