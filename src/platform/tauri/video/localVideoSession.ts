import { invoke } from "@tauri-apps/api/core";
import { HevcDecoder, type StreamHeader } from "./hevcDecoder";
import { parseBinaryVideoFrame } from "./binaryVideoFrame";

// The official client may send the parameter sets only once, when it first connects. A receiver
// restarted by the operator would otherwise wait for them forever. Newer sets replace these.
const headers = new Map<string, StreamHeader>();

/** A session owns one receiver, one pull request and one decoder. */
export class LocalVideoSession {
  decoder?: HevcDecoder;
  error: string | null = null;
  private stopped = false;
  private ownsReceiver = false;
  private source = "simulator";
  private startTask?: Promise<void>;
  private stopTask?: Promise<void>;
  private timer?: ReturnType<typeof setTimeout>;

  start(
    canvas: HTMLCanvasElement,
    codec: string,
    source: "simulator" | "referee" = "simulator"
  ): Promise<void> {
    if (this.stopped) return Promise.reject(new Error("Video session is stopped"));
    this.startTask ??= this.open(canvas, codec, source);
    return this.startTask;
  }

  private async open(
    canvas: HTMLCanvasElement,
    codec: string,
    source: "simulator" | "referee"
  ): Promise<void> {
    this.source = source;
    try {
      this.decoder = await HevcDecoder.create(canvas, codec, headers.get(source));
      if (this.stopped) {
        this.decoder.close();
        return;
      }
      await invoke(
        "udp_video_start",
        source === "referee"
          ? { bindAddr: "192.168.12.2:3334", profile: "Lab" }
          : { bindAddr: "127.0.0.1:3334" }
      );
      this.ownsReceiver = true;
      if (!this.stopped) void this.poll();
    } catch (error) {
      this.decoder?.close();
      this.error = String(error);
      throw error;
    }
  }

  private async poll(): Promise<void> {
    if (this.stopped) return;
    try {
      const bytes = await invoke<ArrayBuffer>("udp_video_next_frame_binary");
      if (this.stopped) return;
      const frame = parseBinaryVideoFrame(bytes);
      if (frame) await this.decoder?.pushWhenReady(frame);
      if (this.stopped) return;
      this.decoder?.checkStale();
      if (this.decoder?.error) throw new Error(this.decoder.error);
      // Native IPC waits up to 40 ms for the next AU. Request it immediately
      // after a successful delivery so a timer clamp cannot amplify jitter.
      if (frame) void this.poll();
      else this.timer = setTimeout(() => void this.poll(), 5);
    } catch (error) {
      this.error = String(error);
      await this.stop().catch((stopError: unknown) => {
        this.error += `; ${String(stopError)}`;
      });
    }
  }

  stop(): Promise<void> {
    this.stopTask ??= this.shutdown().catch((error: unknown) => {
      this.stopTask = undefined;
      throw error;
    });
    return this.stopTask;
  }

  private async shutdown(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.startTask?.catch(() => undefined);
    if (this.decoder) {
      const header = this.decoder.header;
      if (header) headers.set(this.source, header);
      else headers.delete(this.source);
      this.decoder.close();
    }
    if (this.ownsReceiver) {
      await invoke("udp_video_stop");
      this.ownsReceiver = false;
    }
  }
}
