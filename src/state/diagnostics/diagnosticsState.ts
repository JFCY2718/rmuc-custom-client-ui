/**
 * Diagnostics State — 诊断状态定义
 *
 * 定义诊断事件的类型和状态结构。
 * 用于记录运行时、协议、平台等各层的诊断信息。
 */

export type DiagnosticLevel = "info" | "warning" | "error" | "success";

export type DiagnosticCategory =
  | "runtime"
  | "protocol"
  | "tauri"
  | "mqtt"
  | "udp"
  | "video"
  | "official-lock"
  | "build"
  | "unknown";

export type DiagnosticEvent = {
  id: string;
  level: DiagnosticLevel;
  category: DiagnosticCategory;
  message: string;
  details?: string;
  createdAt: number;
};

export type DiagnosticsState = {
  events: DiagnosticEvent[];
  maxEvents: number;
};
