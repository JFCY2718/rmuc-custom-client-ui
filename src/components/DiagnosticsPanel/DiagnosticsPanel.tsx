/**
 * DiagnosticsPanel — 诊断面板
 *
 * 显示诊断事件列表，提供 Clear 和 Add Demo 按钮。
 * UI 简洁，不影响现有主界面。
 */

import { useDiagnosticsStore } from "../../state/diagnostics/useDiagnosticsStore";
import {
  exportDiagnosticsAsJson,
  createDiagnosticsSummary,
} from "../../state/diagnostics/diagnosticsExport";
import { createDemoDiagnosticsBatch } from "../../state/diagnostics/diagnosticsSelfTest";

const levelColors: Record<string, string> = {
  info: "var(--theme, #3d76ff)",
  warning: "#ffb84d",
  error: "#ff9aa5",
  success: "#35d07f",
};

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function DiagnosticsPanel() {
  const events = useDiagnosticsStore((s) => s.events);
  const clearDiagnostics = useDiagnosticsStore((s) => s.clearDiagnostics);
  const addDiagnostic = useDiagnosticsStore((s) => s.addDiagnostic);
  const addWarning = useDiagnosticsStore((s) => s.addWarning);
  const addError = useDiagnosticsStore((s) => s.addError);
  const addSuccess = useDiagnosticsStore((s) => s.addSuccess);

  const handleAddDemo = () => {
    const batch = createDemoDiagnosticsBatch();
    for (const event of batch) {
      addDiagnostic(event);
    }
  };

  const handleExportJson = () => {
    try {
      const json = exportDiagnosticsAsJson(events);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rmuc-diagnostics-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      addError("build", "Failed to export diagnostics JSON", String(err));
    }
  };

  const handleCopySummary = async () => {
    try {
      const summary = createDiagnosticsSummary(events);
      const text = JSON.stringify(summary, null, 2);
      await navigator.clipboard.writeText(text);
      addSuccess("build", "Diagnostics summary copied to clipboard");
    } catch {
      addWarning("build", "Clipboard not available, summary not copied");
    }
  };

  return (
    <div style={{ fontSize: "0.85em" }}>
      <div style={{ display: "flex", gap: "4px", marginBottom: "8px", flexWrap: "wrap" }}>
        <button className="wide-action" onClick={handleAddDemo}>
          Add Demo Diagnostics
        </button>
        <button className="wide-action" onClick={handleExportJson}>
          Export Diagnostics JSON
        </button>
        <button className="wide-action" onClick={handleCopySummary}>
          Copy Diagnostics Summary
        </button>
        <button className="wide-action danger" onClick={clearDiagnostics}>
          Clear
        </button>
      </div>

      {events.length === 0 && (
        <p style={{ color: "var(--rmuc-info, #93a3c5)", textAlign: "center" }}>
          No diagnostic events
        </p>
      )}

      <div style={{ maxHeight: "300px", overflowY: "auto" }}>
        {events.map((event) => (
          <div
            key={event.id}
            className="debug-box"
            style={{
              padding: "4px 8px",
              marginBottom: "4px",
              borderLeft: `3px solid ${levelColors[event.level] || "var(--rmuc-info, #93a3c5)"}`,
              fontSize: "0.85em",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>
                <span style={{ color: levelColors[event.level], fontWeight: "bold" }}>
                  [{event.level.toUpperCase()}]
                </span>{" "}
                <span style={{ color: "var(--rmuc-info, #93a3c5)" }}>[{event.category}]</span>{" "}
                {event.message}
              </span>
              <span style={{ color: "var(--rmuc-info, #93a3c5)", fontSize: "0.8em" }}>
                {formatTime(event.createdAt)}
              </span>
            </div>
            {event.details && (
              <div
                style={{ color: "var(--rmuc-info, #93a3c5)", fontSize: "0.8em", marginTop: "2px" }}
              >
                {event.details}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
