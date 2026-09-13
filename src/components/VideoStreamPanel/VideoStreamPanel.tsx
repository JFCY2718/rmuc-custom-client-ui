/**
 * VideoStreamPanel — 视频流状态面板（Dry Run）
 *
 * 显示 UDP 3334 / HEVC 图传链路的规划状态。
 * 提供 dry-run 操作按钮，不接真实视频。
 *
 * Dry-run only. No UDP socket opened. No HEVC decode active.
 */

import { LocalVideoPanel } from "./LocalVideoPanel";
import { useState } from "react";
import { useVideoStreamStore } from "../../state/video/useVideoStreamStore";
import { createTauriBridgeClient } from "../../platform/tauri/tauriBridgeClient";

export function VideoStreamPanel() {
  const video = useVideoStreamStore((s) => s.video);
  const applyDryRunPlan = useVideoStreamStore((s) => s.applyDryRunPlan);
  const markDecodeSupport = useVideoStreamStore((s) => s.markDecodeSupport);
  const recordDryRunFrameEvent = useVideoStreamStore((s) => s.recordDryRunFrameEvent);
  const resetVideoStream = useVideoStreamStore((s) => s.resetVideoStream);

  const [capabilityResult, setCapabilityResult] = useState<string>("");
  const [labPlanResult, setLabPlanResult] = useState<string>("");

  const handleApplyDryRunPlan = async () => {
    try {
      const client = createTauriBridgeClient();
      const result = await client.dryRunUdpVideoPlan();
      applyDryRunPlan({
        transport: result.transport,
        plannedPort: result.planned_port,
        notes: result.notes,
      });
    } catch {
      // fallback: 直接应用默认计划
      applyDryRunPlan({
        transport: "udp-video",
        plannedPort: 3334,
        notes: [
          "Dry-run only, no socket opened",
          "UDP video stream planned for port 3334",
          "Browser fallback mode",
        ],
      });
    }
  };

  const handleCheckDecodeCapability = () => {
    // 不做真实解码，只做 capability hint
    // 使用 HTMLVideoElement.canPlayType 做基本检测
    try {
      const video = document.createElement("video");
      const canPlayHevc = video.canPlayType('video/mp4; codecs="hev1"');
      const canPlayHvc1 = video.canPlayType('video/mp4; codecs="hvc1"');

      let result = "HEVC Capability Hint (not match-grade):\n";
      result += `  canPlayType(hev1): ${canPlayHevc || "no"}\n`;
      result += `  canPlayType(hvc1): ${canPlayHvc1 || "no"}\n`;

      if (canPlayHevc || canPlayHvc1) {
        result += "\n  Browser reports possible HEVC support.\n";
        result += "  This is a hint only, not a match-grade confirmation.\n";
        markDecodeSupport("supported", [
          "Browser capability hint: HEVC possibly supported",
          "Not a match-grade confirmation",
          "Real decode not active",
        ]);
      } else {
        result += "\n  Browser does not report HEVC support.\n";
        result += "  Hardware decoder may still be available via Tauri.\n";
        markDecodeSupport("unsupported", [
          "Browser capability hint: HEVC not supported",
          "Hardware decoder may still be available via Tauri",
          "Real decode not active",
        ]);
      }

      // MediaCapabilities API check (if available)
      if (typeof navigator !== "undefined" && navigator.mediaCapabilities) {
        result += "\n  MediaCapabilities API available.\n";
        result += "  (Detailed check requires actual codec config)\n";
      }

      setCapabilityResult(result);
    } catch {
      setCapabilityResult("Capability check failed. Browser API not available.");
      markDecodeSupport("error", ["Capability check failed"]);
    }
  };

  const handleSimulateFrameEvent = () => {
    recordDryRunFrameEvent({
      frameNumber: video.frameCount + 1,
      timestamp: Date.now(),
      sizeBytes: 0,
    });
  };

  const handleReset = () => {
    resetVideoStream();
    setCapabilityResult("");
    setLabPlanResult("");
  };

  const handleQueryUdpLabPlan = async () => {
    try {
      const client = createTauriBridgeClient();
      const result = await client.getUdpVideoLabPlan();
      setLabPlanResult(
        `UDP Video Lab Plan\n` +
          `OK: ${result.ok}\n` +
          `Dry-run: ${result.dry_run_only}\n` +
          `Socket opened: ${result.socket_opened}\n` +
          `Bind allowed: ${result.bind_allowed}\n` +
          `Planned port: ${result.planned_port}\n` +
          `Blocking: ${result.blocking_reasons.join(", ")}\n` +
          `Notes:\n${result.notes.map((n) => `  - ${n}`).join("\n")}`
      );
    } catch {
      setLabPlanResult("Failed to query UDP lab plan");
    }
  };

  const handleSimulatePacketStats = async () => {
    try {
      const client = createTauriBridgeClient();
      const result = await client.simulateUdpPacketStats();
      // 更新 dry-run frameCount / notes
      recordDryRunFrameEvent({
        frameNumber: video.frameCount + 1,
        timestamp: Date.now(),
        sizeBytes: 0,
      });
      setLabPlanResult(
        `UDP Packet Stats (Simulated)\n` +
          `Dry-run: ${result.dry_run}\n` +
          `Packets received: ${result.packets_received}\n` +
          `Bytes received: ${result.bytes_received}\n` +
          `Packets dropped: ${result.packets_dropped}\n` +
          `Avg packet size: ${result.avg_packet_size}\n` +
          `Notes:\n${result.notes.map((n) => `  - ${n}`).join("\n")}`
      );
    } catch {
      setLabPlanResult("Failed to simulate packet stats");
    }
  };

  return (
    <div style={{ fontSize: "0.85em" }}>
      <LocalVideoPanel />
      <details>
        <summary>Dry-run 视频诊断工具</summary>
        <p style={{ color: "var(--rmuc-danger, #ff9aa5)", fontWeight: "bold", margin: "0 0 8px" }}>
          Dry-run only. No UDP socket opened. No HEVC decode active.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 12px" }}>
          <span>
            <strong>transportStatus:</strong>
          </span>
          <span>{video.transportStatus}</span>

          <span>
            <strong>decodeStatus:</strong>
          </span>
          <span>{video.decodeStatus}</span>

          <span>
            <strong>source:</strong>
          </span>
          <span>{video.source}</span>

          <span>
            <strong>plannedPort:</strong>
          </span>
          <span>{video.plannedPort}</span>

          <span>
            <strong>codec:</strong>
          </span>
          <span>{video.codec}</span>

          <span>
            <strong>fps:</strong>
          </span>
          <span>{video.fps}</span>

          <span>
            <strong>bitrateKbps:</strong>
          </span>
          <span>{video.bitrateKbps}</span>

          <span>
            <strong>frame size:</strong>
          </span>
          <span>
            {video.frameWidth}x{video.frameHeight}
          </span>

          <span>
            <strong>frameCount:</strong>
          </span>
          <span>{video.frameCount}</span>

          <span>
            <strong>droppedFrames:</strong>
          </span>
          <span>{video.droppedFrames}</span>

          <span>
            <strong>lastFrameAt:</strong>
          </span>
          <span>{video.lastFrameAt ? new Date(video.lastFrameAt).toLocaleString() : "null"}</span>

          <span>
            <strong>error:</strong>
          </span>
          <span style={{ color: video.error ? "var(--rmuc-danger, #ff9aa5)" : undefined }}>
            {video.error ?? "null"}
          </span>
        </div>

        {video.notes.length > 0 && (
          <ul style={{ margin: "8px 0", paddingLeft: "18px" }}>
            {video.notes.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ul>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginTop: "8px" }}>
          <button className="wide-action" onClick={handleApplyDryRunPlan}>
            Apply UDP 3334 Dry-run Plan
          </button>
          <button className="wide-action" onClick={handleCheckDecodeCapability}>
            Check HEVC Decode Capability
          </button>
          <button className="wide-action" onClick={handleSimulateFrameEvent}>
            Simulate Dry-run Frame Event
          </button>
          <button className="wide-action" onClick={handleQueryUdpLabPlan}>
            Query UDP Lab Plan
          </button>
          <button className="wide-action" onClick={handleSimulatePacketStats}>
            Simulate UDP Packet Stats
          </button>
          <button className="wide-action danger" onClick={handleReset}>
            Reset Video State
          </button>
        </div>

        {capabilityResult && (
          <pre
            className="debug-box"
            style={{ fontSize: "0.8em", marginTop: "8px", whiteSpace: "pre-wrap" }}
          >
            {capabilityResult}
          </pre>
        )}

        {labPlanResult && (
          <pre
            className="debug-box"
            style={{ fontSize: "0.8em", marginTop: "8px", whiteSpace: "pre-wrap" }}
          >
            {labPlanResult}
          </pre>
        )}
      </details>
    </div>
  );
}
