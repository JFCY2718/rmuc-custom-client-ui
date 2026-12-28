import {
  BlobReader,
  BlobWriter,
  TextReader,
  TextWriter,
  ZipReader,
  ZipWriter,
  type FileEntry,
} from "@zip.js/zip.js/lib/zip-core-native.js";
import {
  MAX_RECORDING_SIZE,
  prepareReplay,
  type TelemetryRecording,
} from "../../state/live/recording";
import { loadLocalClip, type LocalClip } from "./useMatchVideo";
import { alignClip, clipIdentity } from "./clipAlignment";

// STORE only: video is already compressed. These archives are also readable
// with the OS file manager. Import never extracts files onto the filesystem.
const FORMAT = "rmuc-replay/1";
const VIDEO_LIMIT = 264 * 1024 * 1024; // allow the last half-second recorder chunk
const MANIFEST_LIMIT = 4096;
const MAX_ARCHIVE_SIZE = VIDEO_LIMIT + MAX_RECORDING_SIZE + 65536;
const VIDEO_NAME = /^rmuc-camera-(\d{13})\.(mp4|webm)$/;
const invalid = () => new Error("复盘包结构无效，请选择本终端导出的完整 ZIP。");
type Progress = { signal?: AbortSignal; progress?: (pct: number) => void };
function transfer({ signal, progress }: Progress) {
  let last = -1;
  return {
    signal,
    onprogress: (current: number, total: number) => {
      const n = total ? Math.floor((current * 100) / total) : 0;
      if (n !== last) {
        progress?.(n);
        last = n;
      }
    },
  };
}
function timing(data: TelemetryRecording) {
  const start = data.entries[0]?.[0],
    end = data.entries.at(-1)?.[0];
  if (!Number.isSafeInteger(start) || end === undefined || end <= start)
    throw new Error("遥测时间不足，请分别导出视频和遥测。");
  return { start, duration: end - start };
}

export async function buildReplayArchive(
  tape: TelemetryRecording,
  clip: LocalClip,
  options: Progress = {}
): Promise<Blob> {
  const { file, startedAt } = clip;
  const video = VIDEO_NAME.exec(file.name);
  if (!video || Number(video[1]) !== startedAt || file.size < 1 || file.size > VIDEO_LIMIT)
    throw new Error("录像无法打包，请单独导出。");
  if (!clip.source || clip.source !== tape.config.source)
    throw new Error("图传与遥测来源不同，请分别导出。");
  const clock = timing(tape);
  const issue = alignClip(clip, { ...clock, config: tape.config }).issue;
  if (issue) throw new Error(issue + "，请分别导出。");
  const manifest = JSON.stringify(
    {
      format: FORMAT,
      telemetry: "telemetry.json",
      video: file.name,
      source: clip.source,
      identity: clipIdentity(tape.config),
      startedAt,
      sessionStart: clock.start,
      sessionDuration: clock.duration,
    },
    null,
    2
  );
  const telemetry = new Blob([JSON.stringify(tape)], { type: "application/json" });
  if (telemetry.size > MAX_RECORDING_SIZE) throw new Error("遥测文件超出复盘包上限。");
  const writer = new ZipWriter(new BlobWriter("application/zip"), {
    level: 0,
    useWebWorkers: false,
    zip64: false,
  });
  options.signal?.throwIfAborted();
  await writer.add("replay.json", new TextReader(manifest), { signal: options.signal });
  await writer.add("telemetry.json", new BlobReader(telemetry), { signal: options.signal });
  await writer.add(file.name, new BlobReader(file), transfer(options));
  return writer.close();
}

export async function readReplayArchive(file: Blob, options: Progress = {}) {
  if (file.size < 1 || file.size > MAX_ARCHIVE_SIZE) throw invalid();
  const reader = new ZipReader(new BlobReader(file), {
    useWebWorkers: false,
    strictness: "strict",
    checkSignature: true,
    checkOverlappingEntry: true,
    signal: options.signal,
  });
  try {
    const entries = new Map<string, FileEntry>();
    for await (const entry of reader.getEntriesGenerator()) {
      const name = entry.filename;
      const limit =
        name === "replay.json"
          ? MANIFEST_LIMIT
          : name === "telemetry.json"
            ? MAX_RECORDING_SIZE
            : VIDEO_NAME.test(name)
              ? VIDEO_LIMIT
              : 0;
      if (
        entries.size >= 3 ||
        !limit ||
        entry.directory ||
        entry.encrypted ||
        entry.compressionMethod !== 0 ||
        entry.compressedSize !== entry.uncompressedSize ||
        entry.uncompressedSize < 1 ||
        entry.uncompressedSize > limit ||
        entries.has(name)
      )
        throw invalid();
      entries.set(name, entry);
    }
    const index = entries.get("replay.json"),
      data = entries.get("telemetry.json");
    if (!index || !data || entries.size !== 3) throw invalid();
    const meta = JSON.parse(await index.getData(new TextWriter()));
    const name = meta?.video;
    const match = typeof name === "string" ? VIDEO_NAME.exec(name) : null;
    const video = entries.get(name);
    if (
      !video ||
      !match ||
      meta.format !== FORMAT ||
      meta.telemetry !== data.filename ||
      Number(match[1]) !== meta.startedAt ||
      !["simulator", "referee"].includes(meta.source)
    )
      throw invalid();
    const parsed: unknown = JSON.parse(await data.getData(new TextWriter()));
    const run = prepareReplay(parsed);
    const clock = timing(run.recording);
    const identity = clipIdentity(run.config);
    // Early rmuc-replay/1 packages carried the identity in telemetry.json only.
    if (
      meta.identity !== undefined &&
      (meta.identity?.season !== identity.season ||
        meta.identity?.team !== identity.team ||
        meta.identity?.robot !== identity.robot)
    )
      throw invalid();
    if (
      meta.source !== run.config.source ||
      meta.sessionStart !== clock.start ||
      meta.sessionDuration !== clock.duration
    )
      throw invalid();
    const type = match[2] === "mp4" ? "video/mp4" : "video/webm";
    const bytes = await video.getData(new BlobWriter(type), transfer(options));
    if (bytes.size !== video.uncompressedSize) throw invalid();
    return { run, video: new File([bytes], name, { type }), source: run.config.source, identity };
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error("复盘包不完整、校验失败或格式不受支持。请使用原始 ZIP。", { cause: error });
  } finally {
    await reader.close();
  }
}
export async function openReplayArchive(file: Blob, options: Progress = {}) {
  const { run, video, source, identity } = await readReplayArchive(file, options);
  options.signal?.throwIfAborted();
  const clip = await loadLocalClip(video);
  if (alignClip(clip, run).issue) throw new Error("复盘包内录像与遥测时间不匹配。");
  return { run, clip: { ...clip, source, identity } };
}
