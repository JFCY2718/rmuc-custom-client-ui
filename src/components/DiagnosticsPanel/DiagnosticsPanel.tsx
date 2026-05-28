/**
 * DiagnosticsPanel — 诊断面板
 *
 * 显示诊断事件列表，提供 Clear 和 Add Demo 按钮。
 * UI 简洁，不影响现有主界面。
 */

import { useDiagnosticsStore } from "../../state/diagnostics/useDiagnosticsStore";

const levelColors: Record<string, string> = {
  info: "#3498db",
  warning: "#f39c12",
  error: "#e74c3c",
  success: "#2ecc71",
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
  const addInfo = useDiagnosticsStore((s) => s.addInfo);
  const addWarning = useDiagnosticsStore((s) => s.addWarning);
  const addError = useDiagnosticsStore((s) => s.addError);
  const addSuccess = useDiagnosticsStore((s) => s.addSuccess);

  const handleAddDemo = () => {
    addInfo("runtime", "Runtime diagnostic demo", "This is a demo info event");
    addWarning("protocol", "Protocol warning demo", "This is a demo warning");
    addError("tauri", "Tauri error demo", "This is a demo error");
    addSuccess("build", "Build success demo", "This is a demo success");
  };

  return (
    <div style={{ fontSize: "0.85em" }}>
      <div style={{ display: "flex", gap: "4px", marginBottom: "8px" }}>
        <button className="wide-action" onClick={handleAddDemo}>
          Add Demo Diagnostics
        </button>
        <button className="wide-action danger" onClick={clearDiagnostics}>
          Clear
        </button>
      </div>

      {events.length === 0 && (
        <p style={{ color: "#999", textAlign: "center" }}>No diagnostic events</p>
      )}

      <div style={{ maxHeight: "300px", overflowY: "auto" }}>
        {events.map((event) => (
          <div
            key={event.id}
            style={{
              padding: "4px 8px",
              marginBottom: "4px",
              borderLeft: `3px solid ${levelColors[event.level] || "#999"}`,
              background: "#f9f9f9",
              fontSize: "0.85em",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>
                <span style={{ color: levelColors[event.level], fontWeight: "bold" }}>
                  [{event.level.toUpperCase()}]
                </span>
                {" "}
                <span style={{ color: "#666" }}>[{event.category}]</span>
                {" "}
                {event.message}
              </span>
              <span style={{ color: "#999", fontSize: "0.8em" }}>
                {formatTime(event.createdAt)}
              </span>
            </div>
            {event.details && (
              <div style={{ color: "#666", fontSize: "0.8em", marginTop: "2px" }}>
                {event.details}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
