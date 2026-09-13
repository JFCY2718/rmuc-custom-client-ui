/** HEVC Annex B access units; no MP4/length-prefixed input is accepted. */
export const DEFAULT_HEVC_CODEC = "hev1.1.6.L120.B0";
export const MAX_DECODE_QUEUE = 4;
export const MAX_ACCESS_UNIT_BYTES = 5 * 1024 * 1024;

export interface CompressedVideoFrame {
  frame_number: number;
  data: number[];
  timestamp: number;
}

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

export function inspectAccessUnit(data: Uint8Array): {
  key: boolean;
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
    if (type === 33) dimensions = spsDimensions(data.subarray(header, end));
    if (type <= 31 && data[header + 2] & 0x80) pictures++;
  }
  if (pictures !== 1) throw new Error("Expected one HEVC picture per UDP frame");
  const irap = [...types].some((type) => type >= 16 && type <= 21);
  return { key: irap && [32, 33, 34].every((type) => types.has(type)), dimensions };
}

export class HevcDecoder {
  private decoder: VideoDecoder;
  private config: VideoDecoderConfig;
  private lastSequence: number | undefined;
  private timestamp = 0;
  private waitingForKey = true;
  private closed = false;
  decoded = 0;
  dropped = 0;
  lastFrameAt = 0;
  width = 0;
  height = 0;
  error: string | null = null;

  static async create(canvas: HTMLCanvasElement, codec: string): Promise<HevcDecoder> {
    if (typeof VideoDecoder === "undefined")
      throw new Error("当前运行环境没有 WebCodecs VideoDecoder");
    if (!/^(hev1|hvc1)\./.test(codec)) throw new Error("请输入 HEVC codec string");
    const config: VideoDecoderConfig = { codec, optimizeForLatency: true };
    const support = await VideoDecoder.isConfigSupported(config);
    if (!support.supported) throw new Error(`当前运行环境不支持 HEVC：${codec}`);
    return new HevcDecoder(canvas, config);
  }

  constructor(canvas: HTMLCanvasElement, config: VideoDecoderConfig) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D unavailable");
    this.config = config;
    this.decoder = new VideoDecoder({
      output: (frame) => {
        try {
          if (this.closed) return;
          if (canvas.width !== frame.displayWidth) canvas.width = frame.displayWidth;
          if (canvas.height !== frame.displayHeight) canvas.height = frame.displayHeight;
          context.drawImage(frame, 0, 0);
          this.width = frame.displayWidth;
          this.height = frame.displayHeight;
          this.decoded++;
          this.lastFrameAt = Date.now();
        } catch (error) {
          this.error = String(error);
        } finally {
          frame.close();
        }
      },
      error: (error) => {
        this.error = error.message;
      },
    });
    this.decoder.configure(config);
  }

  get waiting(): boolean {
    return this.waitingForKey;
  }

  private resync(): void {
    this.waitingForKey = true;
    if (this.decoder.state === "configured") {
      this.decoder.reset();
      this.decoder.configure(this.config);
    }
  }

  push(frame: CompressedVideoFrame): void {
    if (this.closed || this.error) return;
    try {
      const sequence = frame.frame_number;
      if (!Number.isInteger(sequence) || sequence < 0 || sequence > 65535)
        throw new Error("Invalid frame number");
      if (this.lastSequence !== undefined && sequence !== ((this.lastSequence + 1) & 65535))
        this.resync();
      this.lastSequence = sequence;
      if (frame.data.length > MAX_ACCESS_UNIT_BYTES) throw new Error("Oversized access unit");
      const data = new Uint8Array(frame.data);
      const { key, dimensions } = inspectAccessUnit(data);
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
      if (this.decoder.decodeQueueSize >= MAX_DECODE_QUEUE) this.resync();
      if (this.waitingForKey && !key) {
        this.dropped++;
        return;
      }
      this.timestamp += 16667; // Local 60 fps presentation clock; not capture latency.
      this.decoder.decode(
        new EncodedVideoChunk({ type: key ? "key" : "delta", timestamp: this.timestamp, data })
      );
      this.waitingForKey = false;
    } catch {
      this.dropped++;
      this.resync();
    }
  }

  close(): void {
    this.closed = true;
    if (this.decoder.state !== "closed") this.decoder.close();
  }
}
