import dgram from "node:dgram";
import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parseArgs } from "node:util";
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export const MAX_FRAME_BYTES = 5 * 1024 * 1024;
export const MAX_FILE_BYTES = 64 * 1024 * 1024;
export const VIDEO_TARGET = Object.freeze({ host: "127.0.0.1", port: 3334 });

/** Match the Python AUD-delimited fixture parser; every result views the input. */
export function accessUnits(data) {
  const starts = [];
  for (let i = 0; i + 3 < data.length; i++) {
    if (data[i] || data[i + 1]) continue;
    const prefix = data[i + 2] === 1 ? 3 : data[i + 2] === 0 && data[i + 3] === 1 ? 4 : 0;
    if (!prefix) continue;
    if (i + prefix < data.length && ((data[i + prefix] >> 1) & 63) === 35) starts.push(i);
    i += prefix - 1;
  }
  if (!starts.length || data.subarray(0, starts[0]).some((byte) => byte !== 0))
    throw new Error("Expected Annex B with AUD before every access unit (x265 aud=1)");
  return starts.map((start, index) => {
    const unit = data.subarray(start, starts[index + 1] ?? data.length);
    if (!unit.length || unit.length > MAX_FRAME_BYTES) throw new Error("Invalid access-unit size");
    return unit;
  });
}

export function* packetize(sequence, unit) {
  if (!Number.isSafeInteger(sequence) || sequence < 0) throw new Error("Invalid frame sequence");
  if (!unit.length || unit.length > MAX_FRAME_BYTES)
    throw new Error("Frame must contain 1..5 MiB bytes");
  for (let offset = 0, shard = 0; offset < unit.length; offset += 1392, shard++) {
    const payload = unit.subarray(offset, offset + 1392),
      packet = Buffer.allocUnsafe(8 + payload.length);
    packet.writeUInt16BE(sequence & 0xffff, 0);
    packet.writeUInt16BE(shard, 2);
    packet.writeUInt32BE(unit.length, 4);
    packet.set(payload, 8);
    yield packet;
  }
}

export function loadFixture(filename) {
  if (statSync(filename).size > MAX_FILE_BYTES)
    throw new Error("Local fixture is limited to 64 MiB");
  return accessUnits(readFileSync(filename));
}

/** Injected send/clock keep tests local and deterministic; CLI fixes the peer. */
export async function sendVideo(
  units,
  {
    fps = 60,
    loops = 1,
    duration = 0,
    signal,
    send,
    now = () => performance.now(),
    wait = (ms, options) => sleep(ms, undefined, options),
  } = {}
) {
  if (
    !Number.isFinite(fps) ||
    fps <= 0 ||
    fps > 60 ||
    !Number.isInteger(loops) ||
    loops < 1 ||
    loops > 10000 ||
    !Number.isFinite(duration) ||
    duration < 0 ||
    !units.length ||
    typeof send !== "function"
  )
    throw new Error(
      "fps must be in (0,60], loops in [1,10000], duration >=0, and a nonempty fixture is required"
    );
  let frames = 0,
    packets = 0;
  const started = now(),
    period = 1000 / fps;
  let deadline = started;
  const ended = () => signal?.aborted || (duration > 0 && now() - started >= duration * 1000);
  try {
    outer: for (let loop = 0; loop < loops; loop++) {
      for (const unit of units) {
        if (ended()) break outer;
        const remaining = Math.max(
          0,
          Math.min(deadline - now(), duration > 0 ? started + duration * 1000 - now() : Infinity)
        );
        if (remaining) await wait(remaining, { signal });
        if (ended()) break outer;
        for (const packet of packetize(frames, unit)) {
          if (ended()) break outer;
          await send(packet, VIDEO_TARGET);
          packets++;
        }
        frames++;
        // Do not flood the receiver to catch up after an OS scheduling pause.
        deadline = Math.max(deadline + period, now());
      }
    }
  } catch (error) {
    if (!signal?.aborted) throw error;
  }
  return { frames, packets, elapsedMs: now() - started };
}

export async function main(args = process.argv.slice(2)) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      file: { type: "string" },
      fps: { type: "string", default: "60" },
      loops: { type: "string", default: "1" },
      duration: { type: "string", default: "0" },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) {
    console.log(
      "Local synthetic HEVC sender. node video-sender.mjs [Annex-B-AUD.hevc] [--file PATH] --fps 60 --loops 1 --duration 0\nOnly sends to 127.0.0.1:3334. fps (0,60]; loops 1..10000; duration seconds (0=no time limit). Ctrl+C stops."
    );
    return;
  }
  if (positionals.length > 1 || (positionals.length && values.file))
    throw new Error("Specify only one local HEVC file");
  const packaged = new URL("fixtures/default.hevc", import.meta.url);
  const filename =
    values.file ??
    positionals[0] ??
    fileURLToPath(
      existsSync(packaged) ? packaged : new URL("fixtures/color-bars.hevc", import.meta.url)
    );
  const units = loadFixture(filename),
    controller = new AbortController(),
    socket = dgram.createSocket("udp4");
  const stop = () => controller.abort();
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  let failure;
  socket.on("error", (error) => {
    failure = error;
    controller.abort();
  });
  console.log(
    `VIDEO ${units.length} access units, ${values.fps} fps -> 127.0.0.1:3334; Ctrl+C stops`
  );
  try {
    const result = await sendVideo(units, {
      fps: Number(values.fps),
      loops: Number(values.loops),
      duration: Number(values.duration),
      signal: controller.signal,
      send: (packet) =>
        new Promise((resolve, reject) =>
          socket.send(packet, VIDEO_TARGET.port, VIDEO_TARGET.host, (error) =>
            error ? reject(error) : resolve()
          )
        ),
    });
    if (failure) throw failure;
    console.log(
      `Sent ${result.frames} HEVC access units (${result.packets} datagrams) to 127.0.0.1:3334 in ${(result.elapsedMs / 1000).toFixed(2)}s`
    );
  } finally {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    try {
      socket.close();
    } catch (error) {
      if (error.code !== "ERR_SOCKET_DGRAM_NOT_RUNNING") throw error;
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
