// @vitest-environment node
import { describe, it, expect } from "vitest";
import { BlobWriter, TextReader, ZipWriter } from "@zip.js/zip.js/lib/zip-core-native.js";
import { TERMINAL_2027 } from "../../state/live/liveTelemetry";
import { TelemetryRecorder, codec27 } from "../../state/live/recording";
import { readReplayArchive, buildReplayArchive } from "./replayArchive";
import { clipIdentity } from "./clipAlignment";

const start = 1798380000000;
const recording = () => {
  const r = new TelemetryRecorder(TERMINAL_2027);
  for (const t of [0, 1000, 2000])
    r.append(
      start + t,
      "RobotDynamicStatus",
      codec27.encode("RobotDynamicStatus", { current_health: 200 - t / 100 })
    );
  return r.snapshot()!;
};
const fileData = "synthetic small media byte fixture";
function video(at = start + 400, ext = "mp4") {
  return {
    file: new File([fileData], "rmuc-camera-" + at + "." + ext, { type: "video/" + ext }),
    startedAt: at,
    sessionId: 12,
    duration: 2000,
    source: "simulator" as const,
  };
}
describe("single-file replay archive", () => {
  it.each(["mp4", "webm"])(
    "round-trips %s, independent telemetry, source and clock, without local session identity",
    async (ext) => {
      const tape = recording(),
        clip = video(start + 400, ext);
      const progress: number[] = [];
      const zip = await buildReplayArchive(tape, clip, { progress: (n) => progress.push(n) });
      expect(zip.type).toBe("application/zip");
      expect(progress.at(-1)).toBe(100);
      const unpacked = await readReplayArchive(zip);
      expect(unpacked.source).toBe("simulator");
      expect(unpacked.identity).toEqual(clipIdentity(tape.config));
      expect(unpacked.run.sessionId).toBeUndefined();
      expect(unpacked.run.recording).toEqual(tape);
      expect(unpacked.run.frame(1010).game.robots.infantry1.hp).toBe(190);
      expect(unpacked.video.name).toBe(clip.file.name);
      expect(unpacked.video.type).toBe(clip.file.type);
      expect(await unpacked.video.text()).toBe(fileData);
    }
  );
  it("rejects a bad CRC, truncation and appended data", async () => {
    const zip = await buildReplayArchive(recording(), video());
    const bytes = new Uint8Array(await zip.arrayBuffer());
    const expected = new TextEncoder().encode(fileData);
    const pos = bytes.findIndex((_, i) => expected.every((b, j) => bytes[i + j] === b));
    expect(pos).toBeGreaterThan(0);
    bytes[pos] ^= 1;
    await expect(readReplayArchive(new Blob([new Uint8Array(bytes)]))).rejects.toThrow(/校验/);
    await expect(readReplayArchive(zip.slice(0, -1))).rejects.toThrow();
    await expect(readReplayArchive(new Blob([zip, "x"]))).rejects.toThrow();
  });
  it("refuses a changed source, unnamed or incompatible payload, or non-overlapping session", async () => {
    await expect(
      buildReplayArchive(recording(), { ...video(), source: "referee" })
    ).rejects.toThrow(/来源不同/);
    await expect(
      buildReplayArchive(recording(), {
        ...video(),
        identity: clipIdentity({ ...TERMINAL_2027, robot: "sentry" }),
      })
    ).rejects.toThrow(/机体不同/);
    await expect(buildReplayArchive(recording(), video(start + 2000))).rejects.toThrow(/没有重叠/);
    await expect(buildReplayArchive(recording(), video(start, "mov"))).rejects.toThrow();
    await expect(
      buildReplayArchive(recording(), { ...video(), startedAt: start })
    ).rejects.toThrow();
    await expect(buildReplayArchive({ ...recording(), entries: [] }, video())).rejects.toThrow();
  });
  it("reads legacy ZIP identity from telemetry and rejects invalid structure or metadata", async () => {
    for (const mode of ["legacy", "extra", "missing", "metadata", "identity", "large", "topic"]) {
      const writer = new ZipWriter(new BlobWriter("application/zip"), {
        level: 0,
        useWebWorkers: false,
      });
      const meta = JSON.stringify({
        format: "rmuc-replay/1",
        telemetry: "telemetry.json",
        video: video().file.name,
        source: mode === "metadata" ? "referee" : "simulator",
        identity:
          mode === "identity" ? clipIdentity({ ...TERMINAL_2027, team: "blue" }) : undefined,
        startedAt: start + 400,
        sessionStart: start,
        sessionDuration: 2000,
      });
      await writer.add(
        "replay.json",
        new TextReader(mode === "large" ? meta + " ".repeat(4096) : meta)
      );
      await writer.add(
        "telemetry.json",
        new TextReader(
          mode === "topic"
            ? JSON.stringify(recording()).replace("RobotDynamicStatus", "DartCommand")
            : JSON.stringify(recording())
        )
      );
      if (mode !== "missing") await writer.add(video().file.name, new TextReader(fileData));
      if (mode === "extra") await writer.add("other/file", new TextReader("extra"));
      const task = readReplayArchive(await writer.close());
      if (mode === "legacy") expect((await task).identity).toEqual(clipIdentity(TERMINAL_2027));
      else await expect(task).rejects.toThrow();
    }
  });
  it("handles cancellation without exposing a partial file", async () => {
    const c = new AbortController();
    c.abort();
    await expect(buildReplayArchive(recording(), video(), { signal: c.signal })).rejects.toThrow();
    const zip = await buildReplayArchive(recording(), video());
    await expect(readReplayArchive(zip, { signal: c.signal })).rejects.toThrow();
  });
});
