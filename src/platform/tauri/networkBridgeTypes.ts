/**
 * 网络桥接类型定义
 *
 * 前后端共享的 TS 类型。
 * 不要求 Rust 自动生成类型，本版本只手写 TS 类型。
 */

export type PlannedTransport =
  | "mqtt-tcp"
  | "udp-video"
  | "hevc-decode"
  | "event-channel"
  | "unknown";

export type BridgeComponentStatus = {
  transport: PlannedTransport;
  planned_port: number;
  status: string;
  dry_run: boolean;
};

export type NetworkBridgeStatus = {
  ok: boolean;
  dry_run_only: boolean;
  no_network: boolean;
  mqtt_tcp: BridgeComponentStatus;
  udp_video: BridgeComponentStatus;
  hevc_decode: BridgeComponentStatus;
  event_channel: BridgeComponentStatus;
  blocking_reasons: string[];
  notes: string[];
};

export type NetworkBridgePlan = {
  ok: boolean;
  dry_run_only: boolean;
  no_network: boolean;
  transport: PlannedTransport;
  planned_port: number;
  blocking_reasons: string[];
  notes: string[];
};
