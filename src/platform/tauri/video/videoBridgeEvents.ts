/**
 * Video Bridge Events — Tauri event channel 形状定义
 *
 * 定义 Tauri event channel 的事件名常量和 payload 类型。
 * 这是 future Tauri event channel shape，不是真实视频流。
 *
 * 当前状态：dry-run only，不接收真实视频事件。
 */

/**
 * 视频桥接状态事件名
 */
export const VIDEO_BRIDGE_STATUS_EVENT = "video-bridge-status";

/**
 * 视频帧 dry-run 事件名
 */
export const VIDEO_FRAME_DRY_RUN_EVENT = "video-frame-dry-run";

/**
 * 视频解码状态事件名
 */
export const VIDEO_DECODE_STATUS_EVENT = "video-decode-status";

/**
 * 视频桥接状态事件 payload
 *
 * Rust 后端将来通过此事件推送视频传输状态变化。
 * 当前为 dry-run 形状定义，不接收真实事件。
 */
export type VideoBridgeStatusEvent = {
  transportStatus: string;
  source: string;
  plannedPort: number;
  dryRun: boolean;
  timestamp: number;
  notes: string[];
};

/**
 * 视频帧 dry-run 事件 payload
 *
 * Rust 后端将来通过此事件推送视频帧信息。
 * 当前为 dry-run 形状定义，不接收真实帧数据。
 */
export type VideoFrameDryRunEvent = {
  frameNumber: number;
  timestamp: number;
  sizeBytes: number;
  dryRun: boolean;
};

/**
 * 视频解码状态事件 payload
 *
 * Rust 后端将来通过此事件推送解码器状态。
 * 当前为 dry-run 形状定义，不解码真实 HEVC。
 */
export type VideoDecodeStatusEvent = {
  decodeStatus: string;
  codec: string;
  supported: boolean;
  dryRun: boolean;
  timestamp: number;
  notes: string[];
};
