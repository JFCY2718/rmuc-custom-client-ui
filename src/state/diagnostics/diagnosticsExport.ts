/**
 * Diagnostics Export — 诊断导出工具
 *
 * 提供诊断事件的 snapshot、JSON 导出和摘要功能。
 * 不引入新依赖，不写文件系统，只返回 JSON string / plain object。
 */

import type { DiagnosticEvent } from "./diagnosticsState";

type DiagnosticsSnapshot = {
  exportedAt: number;
  project: string;
  warning: string;
  eventCount: number;
  events: DiagnosticEvent[];
};

type DiagnosticsSummary = {
  exportedAt: number;
  project: string;
  warning: string;
  totalEvents: number;
  byLevel: Record<string, number>;
  byCategory: Record<string, number>;
  latestEvent: DiagnosticEvent | null;
};

/**
 * 创建诊断 snapshot。
 */
export function createDiagnosticsSnapshot(events: DiagnosticEvent[]): DiagnosticsSnapshot {
  return {
    exportedAt: Date.now(),
    project: "rmuc-custom-client-ui",
    warning: "Not competition-ready",
    eventCount: events.length,
    events: [...events],
  };
}

/**
 * 导出诊断为 JSON string。
 */
export function exportDiagnosticsAsJson(events: DiagnosticEvent[]): string {
  const snapshot = createDiagnosticsSnapshot(events);
  return JSON.stringify(snapshot, null, 2);
}

/**
 * 创建诊断摘要。
 */
export function createDiagnosticsSummary(events: DiagnosticEvent[]): DiagnosticsSummary {
  const byLevel: Record<string, number> = {};
  const byCategory: Record<string, number> = {};

  for (const event of events) {
    byLevel[event.level] = (byLevel[event.level] || 0) + 1;
    byCategory[event.category] = (byCategory[event.category] || 0) + 1;
  }

  return {
    exportedAt: Date.now(),
    project: "rmuc-custom-client-ui",
    warning: "Not competition-ready",
    totalEvents: events.length,
    byLevel,
    byCategory,
    latestEvent: events.length > 0 ? events[0] : null,
  };
}
