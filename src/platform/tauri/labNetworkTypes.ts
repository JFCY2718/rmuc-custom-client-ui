/**
 * Lab Network Types — 实验室网络类型定义
 *
 * 前后端共享的 TS 类型，对应 Rust lab scaffold 返回结构。
 * manual duplicated TS types, not generated bindings
 */

/// 网络实验室门禁状态
export type NetworkLabGuardState = {
  enabled: boolean;
  dry_run_only: boolean;
  allow_udp_bind: boolean;
  allow_mqtt_tcp_connect: boolean;
  allow_hevc_decode: boolean;
  reason: string;
};

/// UDP 视频实验室计划
export type UdpVideoLabPlan = {
  ok: boolean;
  dry_run_only: boolean;
  socket_opened: boolean;
  bind_allowed: boolean;
  receive_allowed: boolean;
  planned_port: number;
  blocking_reasons: string[];
  notes: string[];
};

/// UDP 数据包统计（模拟）
export type UdpPacketStats = {
  dry_run: boolean;
  packets_received: number;
  bytes_received: number;
  packets_dropped: number;
  avg_packet_size: number;
  notes: string[];
};

/// MQTT TCP 实验室计划
export type MqttTcpLabPlan = {
  ok: boolean;
  dry_run_only: boolean;
  tcp_connected: boolean;
  connect_allowed: boolean;
  planned_host: string;
  planned_port: number;
  blocking_reasons: string[];
  notes: string[];
};

/// MQTT TCP 实验室状态
export type MqttTcpLabStatus = {
  tcp_connected: boolean;
  connect_allowed: boolean;
  dry_run_only: boolean;
  planned_host: string;
  planned_port: number;
  notes: string[];
};
