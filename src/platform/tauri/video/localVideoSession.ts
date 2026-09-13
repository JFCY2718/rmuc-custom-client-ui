import { invoke } from "@tauri-apps/api/core";
import { HevcDecoder, type CompressedVideoFrame } from "./hevcDecoder";

/** A session owns one receiver, one pull request and one decoder. */
export class LocalVideoSession {
  decoder?: HevcDecoder;
  error: string | null = null;
  private stopped = false;
  private ownsReceiver = false;
  private startTask?: Promise<void>;
  private stopTask?: Promise<void>;
  private timer?: ReturnType<typeof setTimeout>;

  start(canvas: HTMLCanvasElement, codec: string): Promise<void> {
    this.startTask = this.open(canvas, codec);
    return this.startTask;
  }

  private async open(canvas: HTMLCanvasElement, codec: string): Promise<void> {
    try {
      this.decoder = await HevcDecoder.create(canvas, codec);
      if (this.stopped) {
        this.decoder.close();
        return;
      }
      await invoke("udp_video_start", { bindAddr: "127.0.0.1:3334" });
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
      const frame = await invoke<CompressedVideoFrame | null>("udp_video_next_frame");
      if (this.stopped) return;
      if (frame) this.decoder?.push(frame);
      if (this.decoder?.error) throw new Error(this.decoder.error);
      this.timer = setTimeout(() => void this.poll(), frame ? 0 : 5);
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
    this.decoder?.close();
    if (this.ownsReceiver) {
      await invoke("udp_video_stop");
      this.ownsReceiver = false;
    }
  }
}
