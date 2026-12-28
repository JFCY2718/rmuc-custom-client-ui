import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const out = path.join(project, ".tmp/arena");
const filename = path.join(out, "arena27.hevc");
const bytes = readFileSync(filename),
  nals = [];
for (let i = 0; i + 4 < bytes.length; i++) {
  if (bytes[i] || bytes[i + 1]) continue;
  const prefix = bytes[i + 2] === 1 ? 3 : bytes[i + 2] === 0 && bytes[i + 3] === 1 ? 4 : 0;
  if (!prefix) continue;
  const header = i + prefix;
  assert.ok(!(bytes[header] & 0x80) && bytes[header + 1] & 7, "Invalid HEVC NAL header");
  nals.push({ start: i, header, type: (bytes[header] >> 1) & 63 });
  i += prefix - 1;
}
const auds = nals.map((nal, index) => ({ ...nal, index })).filter((nal) => nal.type === 35);
assert.equal(auds.length, 600, "Exactly one AUD-delimited AU is required per frame");
assert.equal(auds[0].index, 0, "The first access unit must begin with AUD");
const idrFrames = [];
let maxAccessUnitBytes = 0;
for (let frame = 0; frame < auds.length; frame++) {
  const end = auds[frame + 1]?.index ?? nals.length;
  const unit = nals.slice(auds[frame].index, end);
  const vcl = unit.filter((nal) => nal.type <= 31);
  assert.equal(
    vcl.filter((nal) => bytes[nal.header + 2] & 0x80).length,
    1,
    "One HEVC picture per AU"
  );
  const idr = vcl.some((nal) => nal.type === 19 || nal.type === 20);
  if (frame % 30 === 0) {
    assert.ok(idr, `Frame ${frame} must be IDR, not CRA`);
    for (const type of [32, 33, 34])
      assert.ok(
        unit.some((nal) => nal.type === type),
        `Missing repeated parameter set ${type} at ${frame}`
      );
  }
  if (idr) idrFrames.push(frame);
  assert.ok(!unit.some((nal) => nal.type === 21), "Closed GOP must not use CRA pictures");
  maxAccessUnitBytes = Math.max(
    maxAccessUnitBytes,
    (auds[frame + 1]?.start ?? bytes.length) - auds[frame].start
  );
}
assert.deepEqual(
  idrFrames,
  Array.from({ length: 20 }, (_, i) => i * 30)
);
assert.ok(maxAccessUnitBytes <= 5 * 1024 * 1024);
const ffmpeg = path.join(
  project,
  ".tmp/media-tools/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe"
);
const child = spawn(
  ffmpeg,
  ["-hide_banner", "-nostats", "-i", filename, "-an", "-vf", "showinfo", "-f", "null", "-"],
  {
    windowsHide: true,
    stdio: ["ignore", "ignore", "pipe"],
    env: {
      ...process.env,
      TEMP: path.join(out, "runtime/Temp"),
      TMP: path.join(out, "runtime/Temp"),
    },
  }
);
let diagnostic = "";
child.stderr.on("data", (chunk) => {
  diagnostic += chunk.toString();
  if (diagnostic.length > 2 * 1024 * 1024) child.kill();
});
const [code] = await once(child, "exit");
writeFileSync(path.join(out, "decode-validation.log"), diagnostic);
assert.equal(code, 0, "Full-file decode failed; see decode-validation.log");
const decoded = diagnostic
  .split(/\r?\n/)
  .filter((line) => /Parsed_showinfo.*\bn:\s*\d+/.test(line));
assert.equal(decoded.length, 600, "Decoder must output all 600 frames");
assert.ok(/frame_rate:\s*60\/1/.test(diagnostic), "Native stream frame rate must be 60 fps");
for (const [line, index] of decoded.map((line, index) => [line, index])) {
  assert.ok(line.match(/\bn:\s*(\d+)/)?.[1] === String(index));
  assert.ok(
    line.includes("s:1920x1080") && line.includes("fmt:yuv420p"),
    "Native frame size and format must match"
  );
  assert.ok(!line.includes("type:B"), "B pictures are forbidden");
}
const bitrateMbps = (bytes.length * 8) / 10 / 1e6;
assert.ok(
  bitrateMbps >= 4 && bitrateMbps <= 7,
  `Average bitrate ${bitrateMbps} Mbit/s is outside 4..7`
);
const result = {
  file: "arena27.hevc",
  sha256: createHash("sha256").update(bytes).digest("hex"),
  bytes: bytes.length,
  width: 1920,
  height: 1080,
  fps: 60,
  frames: 600,
  durationSeconds: 10,
  pixelFormat: "yuv420p",
  bitrateMbps,
  audCount: auds.length,
  idrFrames,
  bFrames: 0,
  maxAccessUnitBytes,
  fullDecodePassed: true,
};
writeFileSync(path.join(out, "validation.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
