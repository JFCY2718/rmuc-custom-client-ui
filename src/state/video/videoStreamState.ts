/**
 * Video Stream State — 视频流状态定义
 *
 * UDP 3334 / HEVC 图传链路的前端数据模型。
 * 当前只建立规划状态，不接真实 UDP、不解码真实 HEVC。
 *
 * This is video stream planning state only.
 * No real UDP socket or HEVC decoder is active.
 */

export type VideoTransportStatus =
  | "idle"
  | "planned"
  | "dry_run"
  | "connecting"
  | "receiving"
  | "error"
  | "unsupported";

export type VideoDecodeStatus =
  | "idle"
  | "planned"
  | "checking"
  | "supported"
  | "unsupported"
  | "error";

export type VideoStreamState = {
  transportStatus: VideoTransportStatus;
  decodeStatus: VideoDecodeStatus;
  source: string;
  plannedHost: string;
  plannedPort: number;
  codec: string;
  fps: number;
  bitrateKbps: number;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  droppedFrames: number;
  lastFrameAt: number | null;
  error: string | null;
  notes: string[];
};

/**
 * 默认视频流状态。
 *
 * source = "tauri-udp-3334-dry-run"
 * plannedPort = 3334
 * codec = "HEVC/H.265"
 * transportStatus = "planned"
 * decodeStatus = "planned"
 */
export const defaultVideoStreamState: VideoStreamState = {
  transportStatus: "planned",
  decodeStatus: "planned",
  source: "tauri-udp-3334-dry-run",
  plannedHost: "192.168.12.1",
  plannedPort: 3334,
  codec: "HEVC/H.265",
  fps: 0,
  bitrateKbps: 0,
  frameWidth: 0,
  frameHeight: 0,
  frameCount: 0,
  droppedFrames: 0,
  lastFrameAt: null,
  error: null,
  notes: [
    "This is video stream planning state only.",
    "No real UDP socket or HEVC decoder is active.",
    "Planned port: 3334 (UDP)",
    "Planned codec: HEVC/H.265",
  ],
};
