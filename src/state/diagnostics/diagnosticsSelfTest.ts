/**
 * Diagnostics Self Test — 诊断自测工具
 *
 * 提供 createDemoDiagnosticsBatch() 覆盖所有 category。
 * 用于 UI demo 和脚本检查。
 */

import type { DiagnosticEvent, DiagnosticCategory } from "./diagnosticsState";

type DemoEvent = Omit<DiagnosticEvent, "id" | "createdAt">;

/**
 * 创建 demo 诊断批次，覆盖所有 category。
 */
export function createDemoDiagnosticsBatch(): DemoEvent[] {
  const categories: DiagnosticCategory[] = [
    "runtime",
    "protocol",
    "tauri",
    "mqtt",
    "udp",
    "video",
    "official-lock",
    "build",
  ];

  const events: DemoEvent[] = [];

  for (const category of categories) {
    events.push({
      level: "info",
      category,
      message: `[${category}] Demo info event`,
      details: `This is a demo info event for category: ${category}`,
    });
  }

  events.push({
    level: "warning",
    category: "protocol",
    message: "[protocol] Demo warning: topic not confirmed",
    details: "All topics remain UNVERIFIED",
  });

  events.push({
    level: "error",
    category: "official-lock",
    message: "[official-lock] Demo error: OfficialLocked",
    details: "canConnectOfficial = false",
  });

  events.push({
    level: "success",
    category: "build",
    message: "[build] Demo success: npm run build passed",
    details: "TypeScript and Vite build completed",
  });

  return events;
}
