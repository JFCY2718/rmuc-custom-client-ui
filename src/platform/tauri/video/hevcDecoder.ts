import { FrameTimings } from "./frameTimings";

/** HEVC Annex B access units; no MP4/length-prefixed input is accepted. */
// HEVC Main Level 4.1 covers the official 1920x1080 at 60 fps stream.
export const DEFAULT_HEVC_CODEC = "hev1.1.6.L123.B0";
export const MAX_DECODE_QUEUE = 4;
export const MAX_ACCESS_UNIT_BYTES = 5 * 1024 * 1024;
export const VIDEO_STALE_MS = 1500;
export const MAX_FRAME_AGE_MS = 250;
/** Driving by this picture needs a frame drawn within this time. */
export const FRESH_FRAME_MS = 350;
const MAX_PARAMETER_SET_BYTES = 64 * 1024;
export type RecoveryCode =
  | "sequence-gap"
  | "input-expired"
  | "queue-overflow"
  | "invalid-input"
  | "decoder-error"
  | "stalled";
export type DropCode =
  | "late-input"
  | "expired-input"
  | "waiting-for-key"
  | "invalid-input"
  | "expired-output"
  | "orphan-output";

export interface CompressedVideoFrame {
  frame_number: number;
  data: number[] | Uint8Array<ArrayBuffer>;
  timestamp: number;
  backend_age_ms?: number;
  received_age_ms?: number;
  received_performance_ms?: number;
}

/** What a decoder must know before it can use a keyframe. */
export type StreamHeader = {
  parameters: ReadonlyMap<number, Uint8Array>;
  dimensions: { width: number; height: number };
};

/** Read only the SPS prefix needed for the cropped image size (H.265 7.3.2.2.1).
 * The browser remains responsible for full HEVC syntax/bitstream validation.
 */
function spsDimensions(nal: Uint8Array): { width: number; height: number } {
  const rbsp: number[] = [];
  for (let i = 2; i < nal.length; i++) {
    if (i >= 4 && nal[i] === 3 && nal[i - 1] === 0 && nal[i - 2] === 0) continue;
    rbsp.push(nal[i]);
  }
  let cursor = 0;
  const read = (bits: number): number => {
    if (cursor + bits > rbsp.length * 8) throw new Error("Truncated SPS");
    let value = 0;
    for (let i = 0; i < bits; i++, cursor++)
      value = value * 2 + ((rbsp[cursor >> 3] >> (7 - (cursor & 7))) & 1);
    return value;
  };
  const skip = (bits: number) => {
    for (let i = 0; i < bits; i++) read(1);
  };
  const ue = (): number => {
    let zeros = 0;
    while (!read(1)) if (++zeros > 24) throw new Error("Invalid SPS Exp-Golomb value");
    return 2 ** zeros - 1 + read(zeros);
  };
  skip(4);
  const subLayers = read(3);
  if (subLayers > 6) throw new Error("Invalid SPS sublayer count");
  skip(1 + 96); // nesting flag and general profile_tier_level
  const flags = Array.from({ length: subLayers }, () => [read(1), read(1)]);
  if (subLayers) skip((8 - subLayers) * 2);
  for (const [profile, level] of flags) {
    if (profile) skip(88);
    if (level) skip(8);
  }
  if (ue() > 15) throw new Error("Invalid SPS id");
  const chroma = ue();
  if (chroma > 3) throw new Error("Invalid SPS chroma format");
  if (chroma === 3) skip(1);
  let width = ue();
  let height = ue();
  if (width > 4096 || height > 2160) throw new Error("Local video supports up to 4096x2160");
  if (read(1)) {
    const horizontalCrop = ue() + ue();
    const verticalCrop = ue() + ue();
    width -= horizontalCrop * (chroma === 1 || chroma === 2 ? 2 : 1);
    height -= verticalCrop * (chroma === 1 ? 2 : 1);
  }
  if (width <= 0 || height <= 0) throw new Error("Invalid SPS dimensions");
  return { width, height };
}

function parseAccessUnit(data: Uint8Array): {
  key: boolean;
  irap: boolean;
  pictures: number;
  parameters: Map<number, Uint8Array>;
  dimensions?: { width: number; height: number };
} {
  if (!data.length || data.length > MAX_ACCESS_UNIT_BYTES) throw new Error("Invalid HEVC size");
  const starts: { start: number; header: number }[] = [];
  for (let i = 0; i + 2 < data.length; i++) {
    if (data[i] !== 0 || data[i + 1] !== 0) continue;
    const size = data[i + 2] === 1 ? 3 : data[i + 2] === 0 && data[i + 3] === 1 ? 4 : 0;
    if (size) {
      starts.push({ start: i, header: i + size });
      i += size - 1;
    }
  }
  if (!starts.length || data.subarray(0, starts[0].start).some((byte) => byte !== 0)) {
    throw new Error("Expected HEVC Annex B start codes");
  }
  const types = new Set<number>();
  const parameters = new Map<number, Uint8Array>();
  let pictures = 0;
  let dimensions: { width: number; height: number } | undefined;
  for (let i = 0; i < starts.length; i++) {
    const header = starts[i].header;
    const end = starts[i + 1]?.start ?? data.length;
    if (end - header < 3 || data[header] & 0x80 || !(data[header + 1] & 7)) {
      throw new Error("Invalid HEVC NAL header");
    }
    const type = (data[header] >> 1) & 63;
    types.add(type);
    if (type >= 32 && type <= 34) {
      if (end - starts[i].start > MAX_PARAMETER_SET_BYTES)
        throw new Error("Oversized HEVC parameter set");
      parameters.set(type, data.slice(starts[i].start, end));
    }
    if (type === 33) dimensions = spsDimensions(data.subarray(header, end));
    if (type <= 31 && data[header + 2] & 0x80) pictures++;
  }
  if (pictures > 1 || (!pictures && !parameters.size))
    throw new Error("Expected one HEVC picture per UDP frame");
  const irap = [...types].some((type) => type >= 16 && type <= 21);
  return {
    key: irap && [32, 33, 34].every((type) => types.has(type)),
    irap,
    pictures,
    parameters,
    dimensions,
  };
}

export function inspectAccessUnit(data: Uint8Array): {
  key: boolean;
  dimensions?: { width: number; height: number };
} {
  const { key, dimensions, pictures } = parseAccessUnit(data);
  if (pictures !== 1) throw new Error("Expected one HEVC picture per UDP frame");
  return { key, dimensions };
}

export class HevcDecoder {
  private decoder: VideoDecoder;
  private config: VideoDecoderConfig;
  private lastSequence: number | undefined;
  private timestamp = 0;
  private waitingForKey = true;
  private closed = false;
  private parameters = new Map<number, Uint8Array>();
  private dimensions?: { width: number; height: number };
  private generation = 0;
  private pendingFrames = new Map<number, { age: number; at: number }>();
  private canvas: HTMLCanvasElement;
  private lastPacketTick?: number;
  private firstPacketTick?: number;
  private lastDrawTick?: number;
  private capacityWaiters = new Set<() => void>();
  private pushPending = false;
  decodeQueuePeak = 0;
  backpressureWaits = 0;
  backpressureWaitMs = 0;
  maxBackpressureWaitMs = 0;
  discardedInFlight = 0;
  recoveryCode: RecoveryCode | null = null;
  recoveryAt: number | null = null;
  recoveryCounts: Record<RecoveryCode, number> = {
    "sequence-gap": 0,
    "input-expired": 0,
    "queue-overflow": 0,
    "invalid-input": 0,
    "decoder-error": 0,
    stalled: 0,
  };
  dropCounts: Record<DropCode, number> = {
    "late-input": 0,
    "expired-input": 0,
    "waiting-for-key": 0,
    "invalid-input": 0,
    "expired-output": 0,
    "orphan-output": 0,
  };
  recoveries = 0;
  recoveryReason: string | null = null;
  stale = false;
  decoded = 0;
  dropped = 0;
  /** Unix ms for diagnostics only. Stream freshness uses monotonic ticks. */
  lastFrameAt = 0;
  backendFrameAgeMs: number | null = null;
  bridgeFrameAgeMs: number | null = null;
  drawFrameAgeMs: number | null = null;
  meanDrawFrameAgeMs: number | null = null;
  maxDrawFrameAgeMs = 0;
  readonly timings = new FrameTimings();
  width = 0;
  height = 0;
  error: string | null = null;

  static async create(
    canvas: HTMLCanvasElement,
    codec: string,
    header?: StreamHeader
  ): Promise<HevcDecoder> {
    if (typeof VideoDecoder === "undefined")
      throw new Error("当前运行环境没有 WebCodecs VideoDecoder");
    if (!/^(hev1|hvc1)\./.test(codec)) throw new Error("请输入 HEVC codec string");
    const config: VideoDecoderConfig = { codec, optimizeForLatency: true };
    const support = await VideoDecoder.isConfigSupported(config);
    if (!support.supported) throw new Error(`当前运行环境不支持 HEVC：${codec}`);
    return new HevcDecoder(canvas, config, header);
  }

  constructor(canvas: HTMLCanvasElement, config: VideoDecoderConfig, header?: StreamHeader) {
    this.canvas = canvas;
    this.config = config;
    if (header) {
      this.parameters = new Map(header.parameters);
      this.dimensions = header.dimensions;
    }
    this.decoder = this.createDecoder();
    try {
      this.decoder.configure(config);
    } catch (error) {
      this.decoder.close();
      throw error;
    }
  }

  private createDecoder(): VideoDecoder {
    const canvas = this.canvas;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D unavailable");
    const generation = ++this.generation;
    const decoder = new VideoDecoder({
      output: (frame) => {
        try {
          if (this.closed || generation !== this.generation) return;
          const received = this.pendingFrames.get(frame.timestamp);
          this.pendingFrames.delete(frame.timestamp);
          const age = received ? received.age + performance.now() - received.at : Infinity;
          if (!received || age > MAX_FRAME_AGE_MS) {
            this.drop(received ? "expired-output" : "orphan-output");
            return;
          }
          if (canvas.width !== frame.displayWidth) canvas.width = frame.displayWidth;
          if (canvas.height !== frame.displayHeight) canvas.height = frame.displayHeight;
          context.drawImage(frame, 0, 0);
          this.lastDrawTick = performance.now();
          this.drawFrameAgeMs = received.age + this.lastDrawTick - received.at;
          this.timings.add(this.drawFrameAgeMs, this.lastDrawTick);
          this.maxDrawFrameAgeMs = Math.max(this.maxDrawFrameAgeMs, this.drawFrameAgeMs);
          this.meanDrawFrameAgeMs =
            ((this.meanDrawFrameAgeMs ?? 0) * this.decoded + this.drawFrameAgeMs) /
            (this.decoded + 1);
          this.width = frame.displayWidth;
          this.height = frame.displayHeight;
          this.decoded++;
          this.lastFrameAt = Date.now();
          this.stale = false;
        } catch (error) {
          this.error = String(error);
        } finally {
          frame.close();
        }
      },
      error: (error) => {
        if (!this.closed && generation === this.generation)
          this.resync(error.message, "decoder-error");
      },
    });
    decoder.ondequeue = () => {
      if (generation === this.generation) this.wakeCapacityWaiters();
    };
    return decoder;
  }

  get waiting(): boolean {
    return this.waitingForKey;
  }

  get parametersReady(): boolean {
    return [32, 33, 34].every((type) => this.parameters.has(type));
  }

  /** Worth keeping for the next decoder, unless this stream header only ever failed. */
  get header(): StreamHeader | undefined {
    const failed = !this.decoded && this.recoveryCounts["decoder-error"] > 0;
    return this.parametersReady && this.dimensions && !failed
      ? { parameters: new Map(this.parameters), dimensions: this.dimensions }
      : undefined;
  }

  get queueSize(): number {
    const size = this.decoder.state === "closed" ? 0 : this.decoder.decodeQueueSize;
    this.decodeQueuePeak = Math.max(this.decodeQueuePeak, size);
    return size;
  }

  get pendingOutputCount(): number {
    return this.pendingFrames.size;
  }

  get oldestPendingAgeMs(): number | null {
    const oldest = this.pendingFrames.values().next().value;
    return oldest ? Math.max(0, oldest.age + performance.now() - oldest.at) : null;
  }

  private drop(code: DropCode): void {
    this.dropped++;
    this.dropCounts[code]++;
  }

  private wakeCapacityWaiters(): void {
    for (const wake of this.capacityWaiters) wake();
  }

  /** One staged AU, with the same four-entry WebCodecs submission cap.
   * Brief decoder contention must yield a JS turn rather than discard references.
   */
  async pushWhenReady(frame: CompressedVideoFrame): Promise<void> {
    if (this.pushPending) throw new Error("Only one pending video submission is allowed");
    if (this.closed || this.error) return;
    if (this.queueSize < MAX_DECODE_QUEUE) {
      this.push(frame);
      return;
    }
    this.pushPending = true;
    const started = performance.now();
    const age =
      frame.received_age_ms ??
      (frame.timestamp > 0 ? Math.max(0, Date.now() - frame.timestamp) : 0);
    const receivedAt = frame.received_performance_ms ?? started;
    const current = { ...frame, received_age_ms: age, received_performance_ms: receivedAt };
    let waited = false;
    try {
      while (!this.closed && !this.error && this.queueSize >= MAX_DECODE_QUEUE) {
        const remaining = MAX_FRAME_AGE_MS - age - (performance.now() - receivedAt);
        if (remaining < 0) break;
        if (!waited) {
          waited = true;
          this.backpressureWaits++;
        }
        await new Promise<void>((resolve) => {
          const wake = () => {
            clearTimeout(timer);
            this.capacityWaiters.delete(wake);
            resolve();
          };
          // dequeue is primary; a bounded watchdog also handles driver stalls.
          const timer = setTimeout(wake, Math.min(remaining + 1, 50));
          this.capacityWaiters.add(wake);
        });
      }
      if (!this.closed && !this.error) this.push(current);
    } finally {
      if (waited) {
        const elapsed = performance.now() - started;
        this.backpressureWaitMs += elapsed;
        this.maxBackpressureWaitMs = Math.max(this.maxBackpressureWaitMs, elapsed);
      }
      this.pushPending = false;
    }
  }

  private resync(reason = "等待完整关键帧", code: RecoveryCode = "queue-overflow"): void {
    this.waitingForKey = true;
    this.discardedInFlight += this.pendingFrames.size;
    this.pendingFrames.clear();
    this.recoveryReason = reason;
    this.recoveries++;
    this.recoveryCode = code;
    this.recoveryAt = Date.now();
    this.recoveryCounts[code]++;
    try {
      if (this.decoder.state === "closed") this.decoder = this.createDecoder();
      else this.decoder.reset();
      this.decoder.configure(this.config);
    } catch (error) {
      this.error = String(error);
    }
    this.wakeCapacityWaiters();
  }

  frameAgeMs(now = performance.now()): number | null {
    return this.lastDrawTick === undefined ? null : Math.max(0, now - this.lastDrawTick);
  }

  /** Clear expired output and accept a restarted sender's sequence on recovery.
   * The watchdog must keep ticking even when the operator adjusts the wall clock.
   */
  checkStale(now = performance.now()): void {
    const reference = this.lastDrawTick ?? this.firstPacketTick;
    if (this.closed || this.stale || reference === undefined || now - reference <= VIDEO_STALE_MS)
      return;
    this.stale = true;
    this.lastSequence = undefined;
    this.resync("视频断流，等待关键帧恢复", "stalled");
    this.canvas.getContext("2d")?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  push(frame: CompressedVideoFrame): void {
    if (this.closed || this.error) return;
    try {
      const sequence = frame.frame_number;
      if (!Number.isInteger(sequence) || sequence < 0 || sequence > 65535)
        throw new Error("Invalid frame number");
      const now = performance.now();
      if (this.lastPacketTick !== undefined && now - this.lastPacketTick > VIDEO_STALE_MS)
        this.lastSequence = undefined;
      this.checkStale(now);
      if (this.lastSequence !== undefined) {
        const distance = (sequence - this.lastSequence + 65536) & 65535;
        if (!distance || distance >= 32768) {
          this.drop("late-input");
          return;
        }
        if (distance !== 1) this.resync("帧序号不连续，等待关键帧", "sequence-gap");
      }
      this.lastSequence = sequence;
      this.lastPacketTick = now;
      this.firstPacketTick ??= now;
      const receivedAge =
        frame.received_age_ms ??
        (frame.timestamp > 0 ? Math.max(0, Date.now() - frame.timestamp) : 0);
      const receivedAt = frame.received_performance_ms ?? performance.now();
      this.backendFrameAgeMs = frame.backend_age_ms ?? null;
      this.bridgeFrameAgeMs = receivedAge;
      if (receivedAge + performance.now() - receivedAt > MAX_FRAME_AGE_MS) {
        this.drop("expired-input");
        if (!this.waitingForKey) this.resync("桥接帧已过期，等待实时关键帧", "input-expired");
        return;
      }
      if (frame.data.length > MAX_ACCESS_UNIT_BYTES) throw new Error("Oversized access unit");
      let data = frame.data instanceof Uint8Array ? frame.data : new Uint8Array(frame.data);
      const info = parseAccessUnit(data);
      for (const [type, parameter] of info.parameters) {
        const previous = this.parameters.get(type);
        if (
          previous &&
          (previous.length !== parameter.length ||
            previous.some((byte, i) => byte !== parameter[i]))
        ) {
          if (type === 32) {
            this.parameters.delete(33);
            this.dimensions = undefined;
          }
          if (type <= 33) this.parameters.delete(34);
        }
        this.parameters.set(type, parameter);
      }
      if (info.dimensions) this.dimensions = info.dimensions;
      if (!info.pictures) return;
      const key = info.irap && [32, 33, 34].every((type) => this.parameters.has(type));
      const dimensions = this.dimensions;
      if (key && !info.key) {
        const parameters = [32, 33, 34].map((type) => this.parameters.get(type)!);
        const prefixLength = parameters.reduce((sum, parameter) => sum + parameter.length, 0);
        if (prefixLength + data.length > MAX_ACCESS_UNIT_BYTES)
          throw new Error("Oversized access unit");
        const prefixed = new Uint8Array(prefixLength + data.length);
        let offset = 0;
        for (const parameter of parameters) {
          prefixed.set(parameter, offset);
          offset += parameter.length;
        }
        prefixed.set(data, offset);
        data = prefixed;
      }
      if (
        key &&
        dimensions &&
        (this.config.codedWidth !== dimensions.width ||
          this.config.codedHeight !== dimensions.height)
      ) {
        // WebView2 otherwise supplies a default 1280x720 display/visible rectangle.
        this.config = {
          ...this.config,
          codedWidth: dimensions.width,
          codedHeight: dimensions.height,
        };
        this.decoder.configure(this.config);
      }
      if (this.queueSize >= MAX_DECODE_QUEUE)
        this.resync("解码队列达到上限，等待关键帧", "queue-overflow");
      if (this.waitingForKey && !key) {
        this.drop("waiting-for-key");
        return;
      }
      this.timestamp += 16667; // Local 60 fps presentation clock; not capture latency.
      // WebCodecs may finish a decode after a stall/reset. Only display output
      // belonging to an accepted, still-current access unit.
      for (const [timestamp, received] of this.pendingFrames) {
        if (received.age + performance.now() - received.at > MAX_FRAME_AGE_MS)
          this.pendingFrames.delete(timestamp);
      }
      this.pendingFrames.set(this.timestamp, { age: receivedAge, at: receivedAt });
      this.decoder.decode(
        new EncodedVideoChunk({ type: key ? "key" : "delta", timestamp: this.timestamp, data })
      );
      this.decodeQueuePeak = Math.max(this.decodeQueuePeak, this.queueSize);
      this.waitingForKey = false;
    } catch (error) {
      this.drop("invalid-input");
      this.resync(String(error), "invalid-input");
    }
  }

  close(): void {
    this.closed = true;
    this.pendingFrames.clear();
    if (this.decoder.state !== "closed") this.decoder.close();
    this.wakeCapacityWaiters();
    this.canvas.getContext("2d")?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
