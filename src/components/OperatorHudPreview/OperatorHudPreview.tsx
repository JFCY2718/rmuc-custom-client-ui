/**
 * OperatorHudPreview — 操作手 HUD 预览组件
 *
 * 展示未来比赛中操作手需要看的信息预览。
 * 不真实联网。不比赛可用。
 *
 * 布局：
 * - 左侧：组件库
 * - 中间：HUD 预览画布
 * - 右侧：属性 / 数据绑定 / 安全状态
 * - 底部：diagnostics replay preview
 */

import { useState } from "react";
import { createDefaultOperatorHudLayout, validateOperatorHudLayoutSafety, type OperatorHudComponentType, type OperatorHudLayout } from "../../ui/operatorHud/operatorHudLayout";
import { getAllSceneConfigs, type OperatorHudScene } from "../../ui/operatorHud/operatorHudScenes";
import { createDefaultPreset, createLabDryRunPreset, createDiagnosticsReplayPreset } from "../../ui/operatorHud/operatorHudPresets";
import { createDryRunDiagnosticsReplayState, summarizeDiagnosticsReplayState } from "../../ui/operatorHud/operatorHudDiagnosticsReplay";

const COMPONENT_TYPE_LABELS: Record<OperatorHudComponentType, string> = {
  STATUS_CARD: "比赛状态卡",
  ROBOT_CARD: "机器人状态卡",
  MINI_MAP_PLACEHOLDER: "小地图占位",
  ALERT_BANNER: "告警横幅",
  VIDEO_OVERLAY_BOX: "视频叠加框",
  DIAGNOSTICS_BADGE: "诊断徽章",
  LAB_SAFETY_BADGE: "实验室安全徽章",
  EVENT_TIMELINE: "事件时间线",
};

const SCENE_LABELS: Record<OperatorHudScene, string> = {
  PRE_MATCH_CHECK: "赛前检查",
  NORMAL_MATCH: "正常比赛",
  RADAR_WARNING: "雷达预警",
  LOW_HP_OR_OFFLINE: "低血量/离线",
  LAB_DRY_RUN: "实验室 Dry-Run",
  DIAGNOSTICS_REPLAY: "诊断回放",
};

export function OperatorHudPreview() {
  const [layout] = useState<OperatorHudLayout>(createDefaultOperatorHudLayout());
  const [selectedScene, setSelectedScene] = useState<OperatorHudScene>("LAB_DRY_RUN");
  const [selectedPreset, setSelectedPreset] = useState<string>("lab-dry-run");
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);
  const [showReplay, setShowReplay] = useState(false);

  const scenes = getAllSceneConfigs();
  const presets = [
    createDefaultPreset(),
    createLabDryRunPreset(),
    createDiagnosticsReplayPreset(),
  ];
  const replayState = createDryRunDiagnosticsReplayState();
  const safetyValidation = validateOperatorHudLayoutSafety(layout);

  const currentPreset = presets.find((p) => p.id === selectedPreset) || presets[0];

  return (
    <div style={{ fontSize: "0.85em", border: "2px solid #3498db", borderRadius: "8px", padding: "12px", marginTop: "12px" }}>
      <h3 style={{ margin: "0 0 8px", color: "#3498db" }}>
        🎮 Operator HUD Layout Preview
      </h3>
      <p style={{ fontSize: "0.8em", color: "#e74c3c", margin: "0 0 12px" }}>
        ⚠️ Preview only. No real network. No competition use. canConnectOfficial=false.
      </p>

      {/* 安全状态栏 */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "12px", flexWrap: "wrap" }}>
        <span style={{ background: safetyValidation.valid ? "#2ecc71" : "#e74c3c", color: "#fff", padding: "2px 8px", borderRadius: "4px", fontSize: "0.75em" }}>
          Safety: {safetyValidation.valid ? "PASS" : "FAIL"}
        </span>
        <span style={{ background: "#95a5a6", color: "#fff", padding: "2px 8px", borderRadius: "4px", fontSize: "0.75em" }}>
          canConnectOfficial=false
        </span>
        <span style={{ background: "#95a5a6", color: "#fff", padding: "2px 8px", borderRadius: "4px", fontSize: "0.75em" }}>
          canOpenNetworkSockets=false
        </span>
        <span style={{ background: "#95a5a6", color: "#fff", padding: "2px 8px", borderRadius: "4px", fontSize: "0.75em" }}>
          canUseInCompetition=false
        </span>
        <span style={{ background: "#e74c3c", color: "#fff", padding: "2px 8px", borderRadius: "4px", fontSize: "0.75em" }}>
          OfficialLocked=true
        </span>
        <span style={{ background: "#e74c3c", color: "#fff", padding: "2px 8px", borderRadius: "4px", fontSize: "0.75em" }}>
          no real network
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "200px 1fr 250px", gap: "12px" }}>
        {/* 左侧：组件库 */}
        <div style={{ background: "#f8f9fa", padding: "8px", borderRadius: "4px" }}>
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9em" }}>📦 组件库</h4>
          {(Object.entries(COMPONENT_TYPE_LABELS) as [OperatorHudComponentType, string][]).map(([type, label]) => (
            <div
              key={type}
              style={{
                padding: "4px 8px",
                marginBottom: "4px",
                background: "#fff",
                borderRadius: "4px",
                border: "1px solid #ddd",
                cursor: "pointer",
                fontSize: "0.8em",
              }}
            >
              {label}
            </div>
          ))}

          <h4 style={{ margin: "12px 0 8px", fontSize: "0.9em" }}>🎬 场景</h4>
          {scenes.map((scene) => (
            <div
              key={scene.id}
              onClick={() => setSelectedScene(scene.id)}
              style={{
                padding: "4px 8px",
                marginBottom: "4px",
                background: selectedScene === scene.id ? "#3498db" : "#fff",
                color: selectedScene === scene.id ? "#fff" : "#333",
                borderRadius: "4px",
                border: "1px solid #ddd",
                cursor: "pointer",
                fontSize: "0.8em",
              }}
            >
              {SCENE_LABELS[scene.id]}
            </div>
          ))}

          <h4 style={{ margin: "12px 0 8px", fontSize: "0.9em" }}>📐 预设</h4>
          {presets.map((preset) => (
            <div
              key={preset.id}
              onClick={() => setSelectedPreset(preset.id)}
              style={{
                padding: "4px 8px",
                marginBottom: "4px",
                background: selectedPreset === preset.id ? "#3498db" : "#fff",
                color: selectedPreset === preset.id ? "#fff" : "#333",
                borderRadius: "4px",
                border: "1px solid #ddd",
                cursor: "pointer",
                fontSize: "0.8em",
              }}
            >
              {preset.name}
            </div>
          ))}
        </div>

        {/* 中间：HUD 预览画布 */}
        <div style={{ background: "#1a1a2e", borderRadius: "4px", padding: "8px", position: "relative", minHeight: "400px" }}>
          <div style={{ color: "#fff", fontSize: "0.75em", marginBottom: "8px" }}>
            🖥️ HUD Canvas — {currentPreset.name} — Scene: {SCENE_LABELS[selectedScene]}
          </div>

          {/* 模拟 HUD 组件 */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
            {currentPreset.layout.components.slice(0, 9).map((comp) => (
              <div
                key={comp.id}
                onClick={() => setSelectedComponent(comp.id)}
                style={{
                  background: selectedComponent === comp.id ? "#3498db" : "#16213e",
                  border: `1px solid ${selectedComponent === comp.id ? "#3498db" : "#0f3460"}`,
                  borderRadius: "4px",
                  padding: "8px",
                  cursor: "pointer",
                  minHeight: "60px",
                }}
              >
                <div style={{ color: "#e94560", fontSize: "0.7em", marginBottom: "4px" }}>
                  {COMPONENT_TYPE_LABELS[comp.type]}
                </div>
                <div style={{ color: "#fff", fontSize: "0.8em" }}>
                  {comp.label}
                </div>
                <div style={{ color: "#95a5a6", fontSize: "0.65em", marginTop: "4px" }}>
                  {comp.width}×{comp.height}
                </div>
              </div>
            ))}
          </div>

          {/* LabSafetyBadge 始终显示 */}
          <div style={{
            position: "absolute",
            bottom: "8px",
            left: "8px",
            background: "#e74c3c",
            color: "#fff",
            padding: "4px 12px",
            borderRadius: "4px",
            fontSize: "0.75em",
            fontWeight: "bold",
          }}>
            ⚠️ LAB DRY-RUN — No Real Network
          </div>

          {/* DiagnosticsReplay 按钮 */}
          <button
            onClick={() => setShowReplay(!showReplay)}
            style={{
              position: "absolute",
              bottom: "8px",
              right: "8px",
              background: "#3498db",
              color: "#fff",
              border: "none",
              padding: "4px 12px",
              borderRadius: "4px",
              fontSize: "0.75em",
              cursor: "pointer",
            }}
          >
            {showReplay ? "Hide" : "Show"} Diagnostics Replay
          </button>
        </div>

        {/* 右侧：属性 / 安全状态 */}
        <div style={{ background: "#f8f9fa", padding: "8px", borderRadius: "4px" }}>
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9em" }}>📋 属性面板</h4>

          {selectedComponent ? (
            <div>
              <p style={{ fontSize: "0.8em", margin: "0 0 4px" }}>
                <strong>组件:</strong> {selectedComponent}
              </p>
              <p style={{ fontSize: "0.8em", margin: "0 0 4px" }}>
                <strong>预设:</strong> {currentPreset.name}
              </p>
              <p style={{ fontSize: "0.8em", margin: "0 0 4px" }}>
                <strong>场景:</strong> {SCENE_LABELS[selectedScene]}
              </p>
            </div>
          ) : (
            <p style={{ fontSize: "0.8em", color: "#999" }}>点击组件查看属性</p>
          )}

          <h4 style={{ margin: "12px 0 8px", fontSize: "0.9em" }}>🔒 安全状态</h4>
          <div style={{ fontSize: "0.8em" }}>
            <p style={{ margin: "0 0 4px" }}>
              <strong>canConnectOfficial:</strong>{" "}
              <span style={{ color: "#e74c3c" }}>false</span>
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>canOpenNetworkSockets:</strong>{" "}
              <span style={{ color: "#e74c3c" }}>false</span>
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>canUseInCompetition:</strong>{" "}
              <span style={{ color: "#e74c3c" }}>false</span>
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>OfficialLocked:</strong>{" "}
              <span style={{ color: "#e74c3c" }}>true</span>
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>noRealNetwork:</strong>{" "}
              <span style={{ color: "#e74c3c" }}>true</span>
            </p>
          </div>

          <h4 style={{ margin: "12px 0 8px", fontSize: "0.9em" }}>📊 布局信息</h4>
          <div style={{ fontSize: "0.8em" }}>
            <p style={{ margin: "0 0 4px" }}>
              <strong>Canvas:</strong> {layout.canvasWidth}×{layout.canvasHeight}
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>Components:</strong> {currentPreset.layout.components.length}
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>Safety:</strong>{" "}
              <span style={{ color: safetyValidation.valid ? "#2ecc71" : "#e74c3c" }}>
                {safetyValidation.valid ? "PASS" : "FAIL"}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* 底部：diagnostics replay preview */}
      {showReplay && (
        <div style={{ marginTop: "12px", background: "#f8f9fa", padding: "8px", borderRadius: "4px" }}>
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9em" }}>🔄 Diagnostics Replay Preview</h4>
          <p style={{ fontSize: "0.8em", color: "#999", margin: "0 0 8px" }}>
            Mode: {replayState.mode} | Events: {replayState.events.length} | noRealNetwork: {replayState.safety.noRealNetwork ? "true" : "false"}
          </p>
          <div style={{ maxHeight: "150px", overflowY: "auto" }}>
            {replayState.events.map((evt) => (
              <div
                key={evt.id}
                style={{
                  padding: "4px 8px",
                  marginBottom: "4px",
                  borderLeft: `3px solid ${evt.level === "error" ? "#e74c3c" : evt.level === "warning" ? "#f39c12" : evt.level === "success" ? "#2ecc71" : "#3498db"}`,
                  background: "#fff",
                  fontSize: "0.8em",
                }}
              >
                <span style={{ color: "#999", marginRight: "8px" }}>[{evt.category}]</span>
                {evt.message}
                {evt.details && <span style={{ color: "#666", marginLeft: "8px" }}>— {evt.details}</span>}
              </div>
            ))}
          </div>
          <pre style={{ fontSize: "0.7em", background: "#eee", padding: "8px", marginTop: "8px", whiteSpace: "pre-wrap", maxHeight: "100px", overflowY: "auto" }}>
            {summarizeDiagnosticsReplayState(replayState)}
          </pre>
        </div>
      )}
    </div>
  );
}
