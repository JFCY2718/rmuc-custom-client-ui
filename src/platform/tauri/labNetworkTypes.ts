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

/// 实验室环境摘要
export type LabEnvSummary = {
  env_token_present: boolean;
  env_token_valid: boolean;
  env_key: string;
  checked_at: string;
};

/// 实验室网络解锁请求
export type LabNetworkUnlockRequest = {
  requested_operation: string;
  acknowledged_risk: boolean;
  dry_run_only: boolean;
  operator_note: string;
  env_allow_token_present: boolean;
};

/// 实验室网络解锁决策
export type LabNetworkDecision = {
  allowed: boolean;
  operation: string;
  reason: string;
  blocking_reasons: string[];
  warnings: string[];
};

/// Gated UDP bind 请求
export type GatedUdpBindRequest = {
  host: string;
  port: number;
  acknowledged_risk: boolean;
  dry_run_only: boolean;
  operator_note: string;
};

/// Gated UDP bind 结果
export type GatedUdpBindResult = {
  ok: boolean;
  socket_opened: boolean;
  host: string;
  port: number;
  reason: string;
  blocking_reasons: string[];
  warnings: string[];
};

/// Gated TCP connect 请求
export type GatedTcpConnectRequest = {
  host: string;
  port: number;
  acknowledged_risk: boolean;
  dry_run_only: boolean;
  operator_note: string;
};

/// Gated TCP connect 结果
export type GatedTcpConnectResult = {
  ok: boolean;
  tcp_connected: boolean;
  host: string;
  port: number;
  reason: string;
  blocking_reasons: string[];
  warnings: string[];
};
