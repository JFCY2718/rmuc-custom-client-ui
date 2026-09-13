/**
 * OperatorHudPreview — 操作手 HUD 预览组件（场景播放 + 预设评审版）
 *
 * 展示未来比赛中操作手需要看的信息预览。
 * 只使用 mock / dry-run 数据，不接真实 MQTT/UDP。
 * 不真实联网。不比赛可用。
 *
 * 布局：
 * - 左侧：场景选择 + 组件库 + Playback Controls
 * - 中间：HUD 预览画布（动态 mock 数据）
 * - 右侧：属性 / Alert Priority / Preset Review / 安全状态
 * - 底部：Timeline Preview + Diagnostics
 */

import { useState, useMemo, type CSSProperties } from "react";
import { type OperatorHudComponentType } from "../../ui/operatorHud/operatorHudLayout";
import { getAllSceneConfigs, type OperatorHudScene } from "../../ui/operatorHud/operatorHudScenes";
import { type OperatorHudMockMatchState } from "../../ui/operatorHud/operatorHudMockState";
import { resolveHudComponentDisplayValue } from "../../ui/operatorHud/operatorHudDataBinding";
import { deriveMockHudAlerts, type OperatorHudAlert } from "../../ui/operatorHud/operatorHudAlerts";
import { createMockStateForScene } from "../../ui/operatorHud/operatorHudMockScenarios";
import {
  createDefaultScenarioPlaybackState,
  playScenarioPlayback,
  pauseScenarioPlayback,
  resetScenarioPlayback,
  nextScenarioPlaybackScene,
  previousScenarioPlaybackScene,
  getCurrentPlaybackScene,
  type OperatorHudScenarioPlaybackState,
} from "../../ui/operatorHud/operatorHudScenarioPlayback";
import {
  createMockMatchTimeline,
  getTimelineEventsForScene,
} from "../../ui/operatorHud/operatorHudTimeline";
import {
  rankOperatorHudAlerts,
  getTopPriorityAlert,
  createAlertPriorityLegend,
  getAlertLevelColor,
  PRIORITY_COLORS,
} from "../../ui/operatorHud/operatorHudAlertPriority";
import { createOperatorHudPresetReview } from "../../ui/operatorHud/operatorHudPresetReview";
import {
  createOperatorHudUsabilityReview,
  summarizeUsabilityReview,
} from "../../ui/operatorHud/operatorHudUsabilityReview";
import {
  createOperatorHudAcceptanceCriteria,
  evaluateMockHudAcceptance,
} from "../../ui/operatorHud/operatorHudAcceptanceCriteria";
import {
  createOperatorHudFeedbackForm,
  summarizeOperatorFeedback,
} from "../../ui/operatorHud/operatorHudFeedbackForm";
import {
  createDefaultOperatorFeedbackTriageReport,
  summarizeOperatorFeedbackTriage,
} from "../../ui/operatorHud/operatorHudFeedbackTriage";
import {
  createEmptyOperatorHudIssueRegister,
  summarizeOperatorHudIssueRegister,
} from "../../ui/operatorHud/operatorHudIssueRegister";
import {
  createEmptyOperatorHudFixPlan,
  summarizeOperatorHudFixPlan,
} from "../../ui/operatorHud/operatorHudFixPlan";

/*
 * 这个组件此前有 50+ 处硬编码的 Flat UI 配色（#e74c3c/#3498db/#2ecc71 等），
 * 和 App.css 里已经建立的深色玻璃拟态主题是两套互不相干的体系：多处浅色背景
 * （#fff/#f8f9fa/#eee）没有配套设置文字色，继承 body 的近白色文字后对比度
 * 只有约 1:1，实质不可见；#3498db 完全无视用户在 ConfigPanel 里选的
 * --theme 颜色。下面两个 helper 把徽标/按钮统一到共享 token（复用
 * App.css :root 的 --rmuc-success/warning/danger/info），颜色只有一处来源。
 */
function statusBadgeStyle(color: string): CSSProperties {
  return {
    display: "inline-block",
    padding: "2px 8px",
    borderRadius: "4px",
    fontSize: "0.75em",
    fontWeight: 700,
    color,
    background: `color-mix(in srgb, ${color} 20%, transparent)`,
    border: `1px solid color-mix(in srgb, ${color} 45%, transparent)`,
  };
}

function actionButtonStyle(accentColor: string): CSSProperties {
  return {
    background: `color-mix(in srgb, ${accentColor} 32%, rgba(255, 255, 255, 0.12))`,
    color: "#e8edf7",
    border: "none",
    padding: "4px 12px",
    borderRadius: "4px",
    fontSize: "0.75em",
    cursor: "pointer",
  };
}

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

const SCENE_ICONS: Record<OperatorHudScene, string> = {
  PRE_MATCH_CHECK: "🔍",
  NORMAL_MATCH: "⚔️",
  RADAR_WARNING: "📡",
  LOW_HP_OR_OFFLINE: "🩸",
  LAB_DRY_RUN: "🧪",
  DIAGNOSTICS_REPLAY: "🔄",
};

const PLAYBACK_STATUS_LABELS: Record<string, string> = {
  IDLE: "⏸ 空闲",
  PLAYING: "▶ 播放中",
  PAUSED: "⏸ 暂停",
  ENDED: "⏹ 结束",
};

export function OperatorHudPreview() {
  const [selectedScene, setSelectedScene] = useState<OperatorHudScene>("LAB_DRY_RUN");
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);
  const [showReplay, setShowReplay] = useState(false);
  const [showPresetReview, setShowPresetReview] = useState(false);
  const [showUsabilityReview, setShowUsabilityReview] = useState(false);
  const [showFeedbackTriage, setShowFeedbackTriage] = useState(false);
  const [playbackState, setPlaybackState] = useState<OperatorHudScenarioPlaybackState>(
    createDefaultScenarioPlaybackState()
  );

  const scenes = getAllSceneConfigs();
  const timeline = useMemo(() => createMockMatchTimeline(), []);
  const presetReview = useMemo(() => createOperatorHudPresetReview(), []);
  const alertPriorityLegend = useMemo(() => createAlertPriorityLegend(), []);
  const usabilityReview = useMemo(() => createOperatorHudUsabilityReview(), []);
  const acceptanceCriteria = useMemo(() => createOperatorHudAcceptanceCriteria(), []);
  const acceptanceResult = useMemo(() => evaluateMockHudAcceptance(), []);
  const feedbackForm = useMemo(() => createOperatorHudFeedbackForm(), []);
  const feedbackTriageReport = useMemo(() => createDefaultOperatorFeedbackTriageReport(), []);
  const issueRegister = useMemo(() => createEmptyOperatorHudIssueRegister(), []);
  const fixPlan = useMemo(() => createEmptyOperatorHudFixPlan(), []);

  const mockState: OperatorHudMockMatchState = useMemo(
    () => createMockStateForScene(selectedScene),
    [selectedScene]
  );

  const alerts: OperatorHudAlert[] = useMemo(() => deriveMockHudAlerts(mockState), [mockState]);

  const rankedAlerts = useMemo(() => rankOperatorHudAlerts(alerts), [alerts]);
  const topAlert = useMemo(() => getTopPriorityAlert(alerts), [alerts]);
  const sceneTimelineEvents = useMemo(
    () => getTimelineEventsForScene(timeline, selectedScene),
    [timeline, selectedScene]
  );

  const statusBarBindings = resolveHudComponentDisplayValue("STATUS_CARD", mockState);
  const labBindings = resolveHudComponentDisplayValue("LAB_SAFETY_BADGE", mockState);

  const getHpColor = (hp: number, maxHp: number) => {
    const ratio = hp / maxHp;
    if (ratio > 0.6) return "#35d07f";
    if (ratio > 0.3) return "#ffb84d";
    return "#ff5f6f";
  };

  const handlePlaybackAction = (action: "play" | "pause" | "reset" | "next" | "prev") => {
    setPlaybackState((prev) => {
      switch (action) {
        case "play":
          return playScenarioPlayback(prev);
        case "pause":
          return pauseScenarioPlayback(prev);
        case "reset":
          return resetScenarioPlayback(prev);
        case "next": {
          const next = nextScenarioPlaybackScene(prev);
          setSelectedScene(getCurrentPlaybackScene(next));
          return next;
        }
        case "prev": {
          const prev2 = previousScenarioPlaybackScene(prev);
          setSelectedScene(getCurrentPlaybackScene(prev2));
          return prev2;
        }
        default:
          return prev;
      }
    });
  };

  const currentPlaybackScene = getCurrentPlaybackScene(playbackState);

  return (
    <div
      style={{
        fontSize: "0.85em",
        border: "2px solid var(--theme, #3d76ff)",
        borderRadius: "8px",
        padding: "12px",
        marginTop: "12px",
      }}
    >
      <h3 style={{ margin: "0 0 8px", color: "var(--theme, #3d76ff)" }}>
        🎮 Operator HUD — Scenario Playback + Preset Review
      </h3>
      <p style={{ fontSize: "0.8em", color: "var(--rmuc-danger, #ff9aa5)", margin: "0 0 12px" }}>
        ⚠️ Mock data only. No real network. No competition use. canConnectOfficial=false.
      </p>

      {/* 安全状态栏 */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "12px", flexWrap: "wrap" }}>
        <span style={statusBadgeStyle("var(--rmuc-success, #35d07f)")}>Safety: PASS</span>
        <span style={statusBadgeStyle("var(--rmuc-info, #93a3c5)")}>canConnectOfficial=false</span>
        <span style={statusBadgeStyle("var(--rmuc-info, #93a3c5)")}>
          canOpenNetworkSockets=false
        </span>
        <span style={statusBadgeStyle("var(--rmuc-info, #93a3c5)")}>canUseInCompetition=false</span>
        <span style={statusBadgeStyle("var(--rmuc-danger, #ff9aa5)")}>OfficialLocked=true</span>
        <span style={statusBadgeStyle("var(--rmuc-danger, #ff9aa5)")}>no real network</span>
      </div>

      {/* Scenario Playback Controls */}
      <div
        style={{
          background: "rgba(255, 255, 255, 0.06)",
          borderRadius: "6px",
          padding: "8px 12px",
          marginBottom: "12px",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          flexWrap: "wrap",
        }}
      >
        <span style={{ color: "#e8edf7", fontSize: "0.85em", fontWeight: "bold" }}>
          🎬 Scenario Playback:
        </span>
        <span style={{ color: "var(--theme, #3d76ff)", fontSize: "0.8em" }}>
          {PLAYBACK_STATUS_LABELS[playbackState.playback.status]}
        </span>
        <span style={{ color: "var(--rmuc-info, #93a3c5)", fontSize: "0.8em" }}>
          Scene {playbackState.playback.currentSceneIndex + 1}/
          {playbackState.playback.scenes.length}: {SCENE_ICONS[currentPlaybackScene]}{" "}
          {SCENE_LABELS[currentPlaybackScene]}
        </span>
        <div style={{ display: "flex", gap: "4px", marginLeft: "auto" }}>
          {[
            { action: "prev" as const, label: "⏮ 上一个" },
            { action: "play" as const, label: "▶ Play" },
            { action: "pause" as const, label: "⏸ Pause" },
            { action: "next" as const, label: "下一个 ⏭" },
            { action: "reset" as const, label: "🔄 Reset" },
          ].map(({ action, label }) => (
            <button
              key={action}
              onClick={() => handlePlaybackAction(action)}
              style={actionButtonStyle("var(--theme, #3d76ff)")}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "200px 1fr 280px", gap: "12px" }}>
        {/* 左侧：场景选择 + 组件库 */}
        <div
          style={{ background: "rgba(255, 255, 255, 0.06)", padding: "8px", borderRadius: "4px" }}
        >
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9em" }}>🎬 场景选择</h4>
          {scenes.map((scene) => (
            <div
              key={scene.id}
              onClick={() => setSelectedScene(scene.id)}
              style={{
                padding: "6px 8px",
                marginBottom: "4px",
                background:
                  selectedScene === scene.id
                    ? "var(--theme, #3d76ff)"
                    : "rgba(255, 255, 255, 0.06)",
                color: selectedScene === scene.id ? "#fff" : "#e8edf7",
                borderRadius: "4px",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                cursor: "pointer",
                fontSize: "0.8em",
              }}
            >
              {SCENE_ICONS[scene.id]} {SCENE_LABELS[scene.id]}
            </div>
          ))}

          <h4 style={{ margin: "12px 0 8px", fontSize: "0.9em" }}>📦 组件类型</h4>
          {(Object.entries(COMPONENT_TYPE_LABELS) as [OperatorHudComponentType, string][]).map(
            ([type, label]) => (
              <div
                key={type}
                style={{
                  padding: "4px 8px",
                  marginBottom: "4px",
                  background: "rgba(255, 255, 255, 0.06)",
                  borderRadius: "4px",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  fontSize: "0.8em",
                }}
              >
                {label}
              </div>
            )
          )}
        </div>

        {/* 中间：HUD 预览画布（动态 mock 数据） */}
        <div
          style={{
            background: "#101827",
            borderRadius: "4px",
            padding: "12px",
            position: "relative",
            minHeight: "500px",
          }}
        >
          {/* 比赛状态栏 */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "12px",
            }}
          >
            <div style={{ color: "var(--theme, #3d76ff)", fontSize: "1.2em", fontWeight: "bold" }}>
              {SCENE_ICONS[selectedScene]} {SCENE_LABELS[selectedScene]}
            </div>
            <div style={{ color: "#fff", fontSize: "1em" }}>
              {mockState.matchPhase === "NOT_STARTED"
                ? "未开始"
                : mockState.matchPhase === "NORMAL"
                  ? `${Math.floor(mockState.gameTimeRemaining / 60)}:${String(mockState.gameTimeRemaining % 60).padStart(2, "0")}`
                  : mockState.matchPhase === "ENDED"
                    ? "已结束"
                    : mockState.matchPhase}
            </div>
          </div>

          {/* 比分 */}
          <div
            style={{ display: "flex", justifyContent: "center", gap: "24px", marginBottom: "16px" }}
          >
            <div style={{ textAlign: "center" }}>
              <div style={{ color: "#9cc4ff", fontSize: "0.7em" }}>蓝方</div>
              <div style={{ color: "#fff", fontSize: "2em", fontWeight: "bold" }}>
                {mockState.blueTeam.score}
              </div>
            </div>
            <div
              style={{ color: "var(--rmuc-info, #93a3c5)", fontSize: "1em", alignSelf: "center" }}
            >
              VS
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ color: "#ff95a2", fontSize: "0.7em" }}>红方</div>
              <div style={{ color: "#fff", fontSize: "2em", fontWeight: "bold" }}>
                {mockState.redTeam.score}
              </div>
            </div>
          </div>

          {/* 机器人状态 */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "8px",
              marginBottom: "12px",
            }}
          >
            {mockState.ownRobots.map((robot) => (
              <div
                key={robot.id}
                onClick={() => setSelectedComponent(robot.id)}
                style={{
                  background:
                    selectedComponent === robot.id
                      ? "color-mix(in srgb, var(--theme, #3d76ff) 45%, rgba(255, 255, 255, 0.06))"
                      : "rgba(255, 255, 255, 0.06)",
                  border: `2px solid ${!robot.online ? "#ff5f6f" : robot.hp < robot.maxHp * 0.3 ? "#ffb84d" : "#35d07f"}`,
                  borderRadius: "6px",
                  padding: "8px",
                  cursor: "pointer",
                  opacity: robot.online ? 1 : 0.6,
                }}
              >
                <div
                  style={{
                    color: "#fff",
                    fontSize: "0.8em",
                    fontWeight: "bold",
                    marginBottom: "4px",
                  }}
                >
                  {robot.name} Lv.{robot.level}
                </div>
                <div
                  style={{
                    background: "rgba(255, 255, 255, 0.12)",
                    borderRadius: "4px",
                    height: "8px",
                    overflow: "hidden",
                    marginBottom: "4px",
                  }}
                >
                  <div
                    style={{
                      background: getHpColor(robot.hp, robot.maxHp),
                      width: `${(robot.hp / robot.maxHp) * 100}%`,
                      height: "100%",
                      borderRadius: "4px",
                    }}
                  />
                </div>
                <div style={{ color: "var(--rmuc-info, #93a3c5)", fontSize: "0.7em" }}>
                  HP: {robot.hp}/{robot.maxHp} | Heat: {robot.heat}
                </div>
                <div style={{ fontSize: "0.65em", marginTop: "2px" }}>
                  {robot.online ? (
                    <span style={{ color: "#35d07f" }}>● Online</span>
                  ) : (
                    <span style={{ color: "#ff5f6f" }}>● Offline</span>
                  )}
                  {robot.alive ? null : (
                    <span style={{ color: "#ff5f6f", marginLeft: "8px" }}>💀</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* 敌方机器人 */}
          {mockState.enemyRobots.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              <div style={{ color: "#ff95a2", fontSize: "0.8em", marginBottom: "4px" }}>
                🔴 敌方
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {mockState.enemyRobots.map((robot) => (
                  <div
                    key={robot.id}
                    style={{
                      background: "rgba(255, 255, 255, 0.06)",
                      border: `1px solid ${robot.alive ? "#ff95a2" : "rgba(255, 255, 255, 0.2)"}`,
                      borderRadius: "4px",
                      padding: "6px 10px",
                      fontSize: "0.75em",
                      opacity: robot.alive ? 1 : 0.5,
                    }}
                  >
                    <span style={{ color: "#fff" }}>{robot.name}</span>
                    <span style={{ color: "var(--rmuc-info, #93a3c5)", marginLeft: "6px" }}>
                      HP: {robot.hp}/{robot.maxHp}
                    </span>
                    {!robot.alive && (
                      <span style={{ color: "#ff95a2", marginLeft: "4px" }}>💀</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 雷达预警 */}
          {mockState.radarWarning.active && (
            <div
              style={{
                background: "color-mix(in srgb, #ff9aa5 22%, transparent)",
                color: "#ff9aa5",
                padding: "8px 12px",
                borderRadius: "4px",
                marginBottom: "12px",
                fontSize: "0.85em",
                fontWeight: "bold",
              }}
            >
              📡 雷达预警: {mockState.radarWarning.enemyPositions.length} 个敌方单位 (
              {mockState.radarWarning.warningLevel})
            </div>
          )}

          {/* 活跃告警（按优先级排序） */}
          {rankedAlerts.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              {rankedAlerts.slice(0, 5).map((alert) => (
                <div key={alert.id} style={statusBadgeStyle(getAlertLevelColor(alert.level))}>
                  [{alert.level.toUpperCase()}] {alert.message}
                </div>
              ))}
            </div>
          )}

          {/* LabSafetyBadge 始终显示 */}
          <div
            style={{
              position: "absolute",
              bottom: "8px",
              left: "8px",
              ...statusBadgeStyle("var(--rmuc-danger, #ff9aa5)"),
              fontWeight: "bold",
            }}
          >
            ⚠️ LAB DRY-RUN — No Real Network
          </div>

          {/* DiagnosticsReplay 按钮 */}
          <button
            onClick={() => setShowReplay(!showReplay)}
            style={{
              position: "absolute",
              bottom: "8px",
              right: "120px",
              ...actionButtonStyle("var(--theme, #3d76ff)"),
            }}
          >
            {showReplay ? "Hide" : "Show"} Timeline
          </button>

          {/* Preset Review 按钮 */}
          <button
            onClick={() => setShowPresetReview(!showPresetReview)}
            style={{
              position: "absolute",
              bottom: "8px",
              right: "120px",
              ...actionButtonStyle("#9b59b6"),
            }}
          >
            {showPresetReview ? "Hide" : "Show"} Presets
          </button>

          {/* Usability Review 按钮 */}
          <button
            onClick={() => setShowUsabilityReview(!showUsabilityReview)}
            style={{
              position: "absolute",
              bottom: "8px",
              right: "120px",
              ...actionButtonStyle("#1abc9c"),
            }}
          >
            {showUsabilityReview ? "Hide" : "Show"} Review
          </button>

          {/* Feedback Triage 按钮 */}
          <button
            onClick={() => setShowFeedbackTriage(!showFeedbackTriage)}
            style={{
              position: "absolute",
              bottom: "8px",
              right: "8px",
              ...actionButtonStyle("var(--rmuc-warning, #ffb84d)"),
            }}
          >
            {showFeedbackTriage ? "Hide" : "Show"} Triage
          </button>
        </div>

        {/* 右侧：属性 / Alert Priority / Preset Review / 安全状态 */}
        <div
          style={{
            background: "rgba(255, 255, 255, 0.06)",
            padding: "8px",
            borderRadius: "4px",
            fontSize: "0.85em",
          }}
        >
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9em" }}>📊 Mock Match State</h4>
          <p style={{ margin: "0 0 4px" }}>
            <strong>场景:</strong> {SCENE_LABELS[selectedScene]}
          </p>
          <p style={{ margin: "0 0 4px" }}>
            <strong>阶段:</strong> {mockState.matchPhase}
          </p>
          <p style={{ margin: "0 0 4px" }}>
            <strong>剩余:</strong> {mockState.gameTimeRemaining}s
          </p>
          <p style={{ margin: "0 0 4px" }}>
            <strong>比分:</strong> {mockState.blueTeam.score} vs {mockState.redTeam.score}
          </p>
          <p style={{ margin: "0 0 4px" }}>
            <strong>己方:</strong> {mockState.ownRobots.filter((r) => r.alive).length}/
            {mockState.ownRobots.length} 存活
          </p>
          <p style={{ margin: "0 0 4px" }}>
            <strong>敌方:</strong> {mockState.enemyRobots.filter((r) => r.alive).length}/
            {mockState.enemyRobots.length} 存活
          </p>

          {/* Alert Priority Preview */}
          <h4 style={{ margin: "12px 0 8px", fontSize: "0.9em" }}>🔔 Alert Priority</h4>
          {topAlert && (
            <div
              style={{
                ...statusBadgeStyle(getAlertLevelColor(topAlert.level)),
                display: "block",
                fontWeight: "bold",
                marginBottom: "4px",
              }}
            >
              最高: [{topAlert.level.toUpperCase()}] {topAlert.message}
            </div>
          )}
          <div style={{ fontSize: "0.75em" }}>
            {alertPriorityLegend.map((item) => (
              <div
                key={item.priority}
                style={{ display: "flex", alignItems: "center", gap: "4px", marginBottom: "2px" }}
              >
                <span
                  style={{
                    background: item.color,
                    width: "8px",
                    height: "8px",
                    borderRadius: "50%",
                    display: "inline-block",
                  }}
                />
                <span style={{ fontWeight: "bold" }}>{item.label}:</span>
                <span style={{ color: "var(--rmuc-info, #93a3c5)" }}>{item.description}</span>
              </div>
            ))}
          </div>

          {/* Preset Review Preview */}
          <h4 style={{ margin: "12px 0 8px", fontSize: "0.9em" }}>📐 Preset Review</h4>
          <div style={{ fontSize: "0.75em", maxHeight: "120px", overflowY: "auto" }}>
            {presetReview.slice(0, 3).map((item) => (
              <div
                key={item.presetId}
                style={{
                  marginBottom: "4px",
                  padding: "4px 6px",
                  background: "rgba(255, 255, 255, 0.06)",
                  borderRadius: "4px",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                }}
              >
                <strong>{item.presetName}</strong> — {item.recommendedScene}
                <div style={{ color: "var(--rmuc-info, #93a3c5)", fontSize: "0.85em" }}>
                  适用: {item.bestFor.join(", ")}
                </div>
              </div>
            ))}
          </div>

          {/* 安全状态 */}
          <h4 style={{ margin: "12px 0 8px", fontSize: "0.9em" }}>🔒 安全状态</h4>
          <div>
            <p style={{ margin: "0 0 2px", color: "var(--rmuc-danger, #ff9aa5)" }}>
              canConnectOfficial: false
            </p>
            <p style={{ margin: "0 0 2px", color: "var(--rmuc-danger, #ff9aa5)" }}>
              canOpenNetworkSockets: false
            </p>
            <p style={{ margin: "0 0 2px", color: "var(--rmuc-danger, #ff9aa5)" }}>
              canUseInCompetition: false
            </p>
            <p style={{ margin: "0 0 2px", color: "var(--rmuc-danger, #ff9aa5)" }}>
              OfficialLocked: true
            </p>
            <p style={{ margin: "0 0 2px", color: "var(--rmuc-danger, #ff9aa5)" }}>
              noRealNetwork: true
            </p>
          </div>

          {/* 数据绑定 */}
          <h4 style={{ margin: "12px 0 8px", fontSize: "0.9em" }}>📋 数据绑定 (MOCK)</h4>
          {statusBarBindings.map((b, i) => (
            <p key={i} style={{ margin: "0 0 2px", fontSize: "0.8em" }}>
              <strong>{b.field}:</strong> {b.value}
              {b.unit ? ` ${b.unit}` : ""}
            </p>
          ))}
        </div>
      </div>

      {/* 底部：Timeline Preview + Diagnostics */}
      {showReplay && (
        <div
          style={{
            marginTop: "12px",
            background: "rgba(255, 255, 255, 0.06)",
            padding: "8px",
            borderRadius: "4px",
          }}
        >
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9em" }}>
            🔄 Timeline Preview — {SCENE_LABELS[selectedScene]}
          </h4>
          <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
            Source: MOCK | Events: {sceneTimelineEvents.length} | noRealNetwork: true
          </p>
          <div style={{ maxHeight: "150px", overflowY: "auto" }}>
            {sceneTimelineEvents.length === 0 ? (
              <p style={{ color: "var(--rmuc-info, #93a3c5)", fontSize: "0.8em" }}>
                当前场景无时间线事件
              </p>
            ) : (
              sceneTimelineEvents.map((evt) => (
                <div
                  key={evt.id}
                  style={{
                    padding: "4px 8px",
                    marginBottom: "4px",
                    borderLeft: `3px solid ${PRIORITY_COLORS[evt.priority]}`,
                    background: "rgba(255, 255, 255, 0.06)",
                    fontSize: "0.8em",
                  }}
                >
                  <span style={{ color: "var(--rmuc-info, #93a3c5)", marginRight: "8px" }}>
                    [{evt.priority}]
                  </span>
                  {evt.message}
                </div>
              ))
            )}
          </div>
          {labBindings.map((b, i) => (
            <p key={i} style={{ margin: "4px 0 2px", fontSize: "0.8em" }}>
              <strong>{b.field}:</strong> {b.value}
            </p>
          ))}
        </div>
      )}

      {/* 底部：Preset Review */}
      {showPresetReview && (
        <div
          style={{
            marginTop: "12px",
            background: "rgba(255, 255, 255, 0.06)",
            padding: "8px",
            borderRadius: "4px",
          }}
        >
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9em" }}>📐 Preset Review — 6 种布局预设</h4>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
            {presetReview.map((item) => (
              <div
                key={item.presetId}
                style={{
                  background: "rgba(255, 255, 255, 0.06)",
                  padding: "8px",
                  borderRadius: "4px",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  fontSize: "0.8em",
                }}
              >
                <div style={{ fontWeight: "bold", marginBottom: "4px" }}>{item.presetName}</div>
                <div
                  style={{
                    color: "var(--theme, #3d76ff)",
                    fontSize: "0.85em",
                    marginBottom: "4px",
                  }}
                >
                  推荐: {item.recommendedScene}
                </div>
                <div style={{ fontSize: "0.8em" }}>
                  <strong>适用:</strong> {item.bestFor.join(", ")}
                </div>
                <div style={{ fontSize: "0.8em" }}>
                  <strong>优势:</strong> {item.strengths.join(", ")}
                </div>
                <div style={{ fontSize: "0.8em", color: "var(--rmuc-danger, #ff9aa5)" }}>
                  <strong>风险:</strong> {item.risks.join(", ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 底部：Operator Review / Usability Acceptance */}
      {showUsabilityReview && (
        <div
          style={{
            marginTop: "12px",
            background: "rgba(255, 255, 255, 0.06)",
            padding: "8px",
            borderRadius: "4px",
          }}
        >
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9em" }}>
            📝 Operator Review / Usability Acceptance
          </h4>
          <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
            mock / dry-run only | no real network | not competition usable
          </p>

          {/* Acceptance Criteria */}
          <div style={{ marginBottom: "12px" }}>
            <h5 style={{ margin: "0 0 4px", fontSize: "0.85em" }}>
              ✅ Acceptance Criteria ({acceptanceResult.passedCount}/{acceptanceResult.total}{" "}
              passed)
            </h5>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "4px" }}>
              {acceptanceCriteria.map((c) => (
                <div
                  key={c.id}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "4px",
                    fontSize: "0.75em",
                    color: c.passed
                      ? "var(--rmuc-success, #35d07f)"
                      : "var(--rmuc-danger, #ff9aa5)",
                    background: c.passed
                      ? "color-mix(in srgb, var(--rmuc-success, #35d07f) 18%, transparent)"
                      : "color-mix(in srgb, var(--rmuc-danger, #ff9aa5) 18%, transparent)",
                  }}
                >
                  {c.passed ? "✅" : "❌"} {c.name}
                </div>
              ))}
            </div>
          </div>

          {/* Usability Review Summary */}
          <div style={{ marginBottom: "12px" }}>
            <h5 style={{ margin: "0 0 4px", fontSize: "0.85em" }}>📊 Usability Review Summary</h5>
            <pre className="debug-box" style={{ fontSize: "0.7em", whiteSpace: "pre-wrap" }}>
              {summarizeUsabilityReview(usabilityReview)}
            </pre>
          </div>

          {/* Feedback Form Preview */}
          <div style={{ marginBottom: "12px" }}>
            <h5 style={{ margin: "0 0 4px", fontSize: "0.85em" }}>📋 Feedback Form Preview</h5>
            <pre className="debug-box" style={{ fontSize: "0.7em", whiteSpace: "pre-wrap" }}>
              {summarizeOperatorFeedback(feedbackForm)}
            </pre>
            <div
              style={{ fontSize: "0.75em", color: "var(--rmuc-info, #93a3c5)", marginTop: "4px" }}
            >
              问题数: {feedbackForm.questions.length} | 安全: canConnectOfficial=
              {feedbackForm.safety.canConnectOfficial ? "true" : "false"}, noRealNetwork=
              {feedbackForm.safety.noRealNetwork ? "true" : "false"}
            </div>
          </div>

          {/* Screenshot Checklist Preview */}
          <div>
            <h5 style={{ margin: "0 0 4px", fontSize: "0.85em" }}>
              📸 Screenshot Checklist Preview
            </h5>
            <div style={{ fontSize: "0.75em" }}>
              {[
                "主 HUD 画布",
                "preset selector",
                "scene selector",
                "playback controls",
                "timeline preview",
                "alert priority panel",
                "preset review panel",
                "safety badge",
                "diagnostics preview",
              ].map((item) => (
                <div key={item} style={{ padding: "2px 0" }}>
                  ☐ {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 底部：Operator Feedback Triage */}
      {showFeedbackTriage && (
        <div
          style={{
            marginTop: "12px",
            background: "rgba(255, 255, 255, 0.06)",
            padding: "8px",
            borderRadius: "4px",
          }}
        >
          <h4 style={{ margin: "0 0 8px", fontSize: "0.9em" }}>📋 Operator Feedback Triage</h4>
          <p style={{ fontSize: "0.8em", color: "var(--rmuc-danger, #ff9aa5)", margin: "0 0 8px" }}>
            ⚠️ No UI fixes will be applied until operator feedback is collected. No fake feedback.
            No real network.
          </p>

          {/* Feedback Triage Report */}
          <div style={{ marginBottom: "12px" }}>
            <h5 style={{ margin: "0 0 4px", fontSize: "0.85em" }}>📊 Feedback Triage Report</h5>
            <pre className="debug-box" style={{ fontSize: "0.7em", whiteSpace: "pre-wrap" }}>
              {summarizeOperatorFeedbackTriage(feedbackTriageReport)}
            </pre>
          </div>

          {/* Issue Register Preview */}
          <div style={{ marginBottom: "12px" }}>
            <h5 style={{ margin: "0 0 4px", fontSize: "0.85em" }}>📝 Issue Register Preview</h5>
            <pre className="debug-box" style={{ fontSize: "0.7em", whiteSpace: "pre-wrap" }}>
              {summarizeOperatorHudIssueRegister(issueRegister)}
            </pre>
          </div>

          {/* Fix Plan Preview */}
          <div style={{ marginBottom: "12px" }}>
            <h5 style={{ margin: "0 0 4px", fontSize: "0.85em" }}>🔧 Fix Plan Preview</h5>
            <pre className="debug-box" style={{ fontSize: "0.7em", whiteSpace: "pre-wrap" }}>
              {summarizeOperatorHudFixPlan(fixPlan)}
            </pre>
          </div>

          {/* Status */}
          <div style={{ fontSize: "0.75em", color: "var(--rmuc-info, #93a3c5)" }}>
            <p>status: {feedbackTriageReport.status}</p>
            <p>feedbackCount: {feedbackTriageReport.feedbackCount}</p>
            <p>issueCount: {feedbackTriageReport.issueCount}</p>
            <p>
              安全: canConnectOfficial=
              {feedbackTriageReport.safety.canConnectOfficial ? "true" : "false"}, noRealNetwork=
              {feedbackTriageReport.safety.noRealNetwork ? "true" : "false"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
