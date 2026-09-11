import { useRef, useState } from "react";
import { ProtocolDebugPanel } from "../ProtocolDebugPanel/ProtocolDebugPanel";
import { VideoStreamPanel } from "../VideoStreamPanel/VideoStreamPanel";
import { DiagnosticsPanel } from "../DiagnosticsPanel/DiagnosticsPanel";
import { OperatorHudPreview } from "../OperatorHudPreview/OperatorHudPreview";
import { useDiagnosticsStore } from "../../state/diagnostics/useDiagnosticsStore";
import { layoutModeText, type LayoutMode } from "../../state/uiConfig";
import { useClientRuntimeStore } from "../../state/runtime/useClientRuntimeStore";
import {
  MODE_LABELS,
  MODE_DESCRIPTIONS,
  type ClientDataSourceMode,
} from "../../state/runtime/clientRuntime";
import { useUiConfigStore } from "../../state/useUiConfigStore";
import {
  evaluateOfficialReadiness,
  getOfficialUnlockCriteriaReport,
} from "../../protocol/official/officialReadiness";
import {
  createDefaultOfficialLabGateState,
  evaluateOfficialLabGate,
} from "../../state/runtime/officialLabGate";
import { getMqttClientEvaluation } from "../../protocol/mqtt/realMqttClientStatus";
import { evaluateTauriBridgeStatus } from "../../platform/tauri/tauriBridgeStatus";
import { createTauriBridgeClient } from "../../platform/tauri/tauriBridgeClient";
import { createControlledReadOnlyLabReport } from "../../protocol/official/controlledReadOnlyLab";
import { createLabDryRunChecklistPreview } from "../../protocol/official/labDryRunPreview";
import { createControlledReadOnlyDryRunDiagnostics } from "../../protocol/official/controlledReadOnlyDiagnostics";
import { createControlledReadOnlyExecutionPlan } from "../../protocol/official/controlledReadOnlyCandidate";
import {
  isProfileBundleJson,
  parseUiConfigJson,
  parseUiProfileBundleJson,
} from "../../utils/uiConfigValidation";
import { downloadJsonFile, makeExportFilename, readTextFile } from "../../utils/fileTransfer";

type ConfigPanelProps = {
  onEnterPreviewMode: () => void;
};

function formatTime(time: number) {
  return new Date(time).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ConfigPanel({ onEnterPreviewMode }: ConfigPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const [profileName, setProfileName] = useState("指挥默认方案");
  const labGateState = createDefaultOfficialLabGateState();
  const [labGateResult, setLabGateResult] = useState<string>("");
  const [mqttEvalResult, setMqttEvalResult] = useState<string>("");
  const [tauriEvalResult, setTauriEvalResult] = useState<string>("");
  const [runtimeDiagResult, setRuntimeDiagResult] = useState<string>("");

  const runtime = useClientRuntimeStore((store) => store.runtime);
  const setMode = useClientRuntimeStore((store) => store.setMode);

  const config = useUiConfigStore((store) => store.config);
  const profiles = useUiConfigStore((store) => store.profiles);

  const updateConfig = useUiConfigStore((store) => store.updateConfig);
  const replaceConfig = useUiConfigStore((store) => store.replaceConfig);
  const resetConfig = useUiConfigStore((store) => store.resetConfig);
  const applyPreset = useUiConfigStore((store) => store.applyPreset);

  const saveProfile = useUiConfigStore((store) => store.saveProfile);
  const loadProfile = useUiConfigStore((store) => store.loadProfile);
  const deleteProfile = useUiConfigStore((store) => store.deleteProfile);
  const clearProfiles = useUiConfigStore((store) => store.clearProfiles);
  const importProfiles = useUiConfigStore((store) => store.importProfiles);

  const exportConfig = async () => {
    const text = JSON.stringify(config, null, 2);

    try {
      await navigator.clipboard.writeText(text);
      alert("当前配置已复制到剪贴板");
    } catch {
      setImportText(text);
      alert("剪贴板不可用，配置已填入导入框");
    }
  };

  const exportProfiles = async () => {
    const text = JSON.stringify(
      {
        version: "rmuc-ui-customizer-v0.8",
        exportedAt: Date.now(),
        profiles,
      },
      null,
      2
    );

    try {
      await navigator.clipboard.writeText(text);
      alert("全部方案已复制到剪贴板");
    } catch {
      setImportText(text);
      alert("剪贴板不可用，全部方案已填入导入框");
    }
  };

  const downloadCurrentConfig = () => {
    downloadJsonFile(makeExportFilename("rmuc-ui-config"), config);
  };

  const downloadAllProfiles = () => {
    downloadJsonFile(makeExportFilename("rmuc-ui-profiles"), {
      version: "rmuc-ui-customizer-v0.8",
      exportedAt: Date.now(),
      profiles,
    });
  };

  const importFromText = (text: string) => {
    if (!text.trim()) {
      setImportError("请先粘贴 JSON 或选择 .json 文件");
      return;
    }

    try {
      if (isProfileBundleJson(text)) {
        const importedProfiles = parseUiProfileBundleJson(text);
        importProfiles(importedProfiles);
        setImportError("");
        alert(`方案合集导入成功，共 ${importedProfiles.length} 个方案`);
        return;
      }

      const normalized = parseUiConfigJson(text);
      replaceConfig(normalized);
      setImportError("");
      alert("单个配置导入成功");
    } catch {
      setImportError("JSON 格式或字段结构错误，请检查后再导入");
    }
  };

  const importConfig = () => {
    importFromText(importText);
  };

  const handleFileImport = async (file: File | undefined) => {
    if (!file) return;

    try {
      const text = await readTextFile(file);
      setImportText(text);
      importFromText(text);
    } catch {
      setImportError("文件读取失败，请重新选择 .json 文件");
    }
  };

  const handleSaveProfile = () => {
    saveProfile(profileName);
    alert(`已保存方案：${profileName.trim() || "未命名方案"}`);
  };

  return (
    <aside className="config-panel">
      <div className="config-header">
        <h1>RMUC UI Customizer</h1>
        <p>v5.4.0 · Controlled Real Read-Only Lab Execution</p>
      </div>

      <section className="config-section">
        <h2>运行模式</h2>
        <button className="wide-action primary" onClick={onEnterPreviewMode}>
          进入实战预览模式
        </button>
      </section>

      <section className="config-section">
        <h2>数据源模式</h2>
        <div className="preset-grid">
          {(["mock", "dev_official", "official_locked"] as ClientDataSourceMode[]).map((mode) => (
            <button
              key={mode}
              className={runtime.mode === mode ? "active" : ""}
              onClick={() => setMode(mode)}
            >
              {MODE_LABELS[mode]}
            </button>
          ))}
        </div>
        <p style={{ fontSize: "0.85em", color: "var(--rmuc-info, #93a3c5)", margin: "6px 0 0" }}>
          {MODE_DESCRIPTIONS[runtime.mode]}
        </p>
        {runtime.mode === "official_locked" && (
          <p
            style={{
              color: "var(--rmuc-danger, #ff9aa5)",
              fontWeight: "bold",
              fontSize: "0.85em",
              margin: "4px 0 0",
            }}
          >
            真实官方连接未启用：topic/proto/mapper 未确认
          </p>
        )}
      </section>

      <section className="config-section">
        <h2>Official Readiness</h2>
        {(() => {
          const readiness = evaluateOfficialReadiness();
          return (
            <div style={{ fontSize: "0.85em" }}>
              <p>
                <strong>状态:</strong> {readiness.status}
              </p>
              <p>
                <strong>canConnectOfficial:</strong> {readiness.canConnectOfficial ? "是" : "否"}
              </p>
              <p>
                <strong>blockingReasons:</strong> {readiness.blockingReasons.length} 个
              </p>
              {readiness.blockingReasons.length > 0 && (
                <ul style={{ margin: "4px 0", paddingLeft: "18px" }}>
                  {readiness.blockingReasons.slice(0, 3).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                  {readiness.blockingReasons.length > 3 && <li>...</li>}
                </ul>
              )}
            </div>
          );
        })()}
      </section>

      <section className="config-section">
        <h2>Official Lab Unlock Criteria</h2>
        <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
          Lab criteria only, Official remains locked.
        </p>
        {(() => {
          const criteriaReport = getOfficialUnlockCriteriaReport();
          return (
            <div style={{ fontSize: "0.85em" }}>
              <p>
                <strong>Readiness:</strong> LOCKED
              </p>
              <p>
                <strong>canConnectOfficial:</strong> 否
              </p>
              <p>
                <strong>Criteria passed:</strong> {criteriaReport.passedCount}/
                {criteriaReport.totalCount}
              </p>
              <p>
                <strong>Blocking reasons:</strong> {criteriaReport.blockingReasons.length} 个
              </p>
              <details style={{ marginTop: "4px" }}>
                <summary style={{ cursor: "pointer", color: "var(--theme, #3d76ff)" }}>
                  Show criteria details
                </summary>
                <ul style={{ margin: "4px 0", paddingLeft: "18px", fontSize: "0.8em" }}>
                  {criteriaReport.criteria.map((c) => (
                    <li
                      key={c.id}
                      style={{
                        color: c.passed
                          ? "var(--rmuc-success, #35d07f)"
                          : "var(--rmuc-danger, #ff9aa5)",
                      }}
                    >
                      {c.passed ? "✅" : "❌"} {c.label} — {c.detail}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          );
        })()}
      </section>

      <section className="config-section">
        <h2>Official Lab Gate</h2>
        <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
          ⚠️ Dry-run only, no network. 实验室门禁，不是比赛认证。
        </p>
        {(() => {
          const readiness = evaluateOfficialReadiness();
          const gateResult = evaluateOfficialLabGate(readiness, labGateState);
          return (
            <div style={{ fontSize: "0.85em" }}>
              <p>
                <strong>Readiness:</strong> {readiness.status}
              </p>
              <p>
                <strong>canConnectOfficial:</strong> {readiness.canConnectOfficial ? "是" : "否"}
              </p>
              <p>
                <strong>Gate enabled:</strong> {labGateState.enabled ? "是" : "否"}
              </p>
              <p>
                <strong>dryRunOnly:</strong> {labGateState.dryRunOnly ? "是" : "否"}
              </p>
              <p>
                <strong>Gate 结果:</strong>{" "}
                {gateResult.allowed ? `允许 (${gateResult.mode})` : `阻断`}
              </p>
              {!gateResult.allowed && (
                <p style={{ color: "var(--rmuc-danger, #ff9aa5)" }}>{gateResult.reason}</p>
              )}
              <button
                className="wide-action"
                onClick={() => {
                  const result = evaluateOfficialLabGate(readiness, labGateState);
                  setLabGateResult(
                    `Gate: ${result.allowed ? "允许" : "阻断"} (${result.mode})\n` +
                      `Reason: ${result.reason}\n` +
                      `Blocking: ${result.blockingReasons.length} 个`
                  );
                }}
              >
                Run Official Dry-run Check
              </button>
              {labGateResult && (
                <pre
                  className="debug-box"
                  style={{
                    fontSize: "0.8em",
                    padding: "8px",
                    marginTop: "8px",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {labGateResult}
                </pre>
              )}
            </div>
          );
        })()}
      </section>

      <section className="config-section">
        <h2>v5.1 Schema Alignment</h2>
        <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
          ⚠️ Schema alignment only. No real network. No competition use.
        </p>
        {(() => {
          return (
            <div style={{ fontSize: "0.85em" }}>
              <p>
                <strong>Version:</strong> v5.1.0 Schema Alignment + Readiness UI Candidate
              </p>
              <p>
                <strong>Topic rule:</strong> CONFIRMED_BY_OFFICIAL_DOC (topic = instruction name)
              </p>
              <p>
                <strong>QoS / frequency:</strong> CONFIRMED_BY_OFFICIAL_DOC
              </p>
              <p>
                <strong>MQTT server:</strong> 192.168.12.1:3333 (disabled / lab-unverified)
              </p>
              <p>
                <strong>UDP video:</strong> 3334 (doc-confirmed, receive/decode lab-unverified)
              </p>
              <p>
                <strong>6001:</strong> SOURCE_UNKNOWN (not official)
              </p>
              <p>
                <strong>Official standalone .proto:</strong> NOT_FOUND
              </p>
              <p>
                <strong>PDF message definitions:</strong> CONFIRMED_BY_OFFICIAL_DOC
              </p>
              <p>
                <strong>canConnectOfficial:</strong> false
              </p>
              <p>
                <strong>canUseInCompetition:</strong> false
              </p>
              <p>
                <strong>canOpenNetworkSockets:</strong> false
              </p>
              <p>
                <strong>Official:</strong> remains locked
              </p>
              <p style={{ color: "var(--rmuc-danger, #ff9aa5)", fontWeight: "bold" }}>
                No real network in v5.1
              </p>
            </div>
          );
        })()}
      </section>

      <section className="config-section">
        <h2>v5.2 Manual Lab Planning</h2>
        <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
          ⚠️ Manual lab planning only. No real network execution. DRY_RUN_ONLY.
        </p>
        {(() => {
          return (
            <div style={{ fontSize: "0.85em" }}>
              <p>
                <strong>Version:</strong> v5.2.0 Manual MQTT + UDP Video Lab Candidate Planning
              </p>
              <p>
                <strong>Mode:</strong> DRY_RUN_ONLY
              </p>
              <p>
                <strong>MQTT server:</strong> 192.168.12.1:3333 (doc-confirmed, disabled,
                lab-unverified)
              </p>
              <p>
                <strong>Topic rule:</strong> INSTRUCTION_NAME (doc-confirmed)
              </p>
              <p>
                <strong>UDP video:</strong> 3334 (doc-confirmed, bind disabled, lab-unverified)
              </p>
              <p>
                <strong>6001:</strong> SOURCE_UNKNOWN (not official)
              </p>
              <p>
                <strong>HEVC:</strong> doc-confirmed, decode disabled
              </p>
              <p>
                <strong>canConnectOfficial:</strong> false
              </p>
              <p>
                <strong>canOpenNetworkSockets:</strong> false
              </p>
              <p>
                <strong>canUseInCompetition:</strong> false
              </p>
              <p>
                <strong>OfficialLocked:</strong> true
              </p>
              <p style={{ color: "var(--rmuc-danger, #ff9aa5)", fontWeight: "bold" }}>
                No real network execution in v5.2
              </p>
            </div>
          );
        })()}
      </section>

      <section className="config-section">
        <h2>v5.2.1 Manual Lab Authorization Gate</h2>
        <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
          ⚠️ Authorization gate only. No real network execution. NO_AUTHORIZATION.
        </p>
        {(() => {
          return (
            <div style={{ fontSize: "0.85em" }}>
              <p>
                <strong>Version:</strong> v5.2.1 Manual Lab Authorization Gate
              </p>
              <p>
                <strong>Authorization Level:</strong> NO_AUTHORIZATION
              </p>
              <p>
                <strong>Requires explicit user authorization:</strong> 是
              </p>
              <p>
                <strong>Required phrase:</strong> 我确认当前处于授权实验室环境
              </p>
              <p>
                <strong>MQTT read-only lab:</strong> prepared but disabled
              </p>
              <p>
                <strong>UDP 3334 receive-only lab:</strong> prepared but disabled
              </p>
              <p>
                <strong>MQTT publish:</strong> forbidden
              </p>
              <p>
                <strong>HEVC decode:</strong> forbidden
              </p>
              <p>
                <strong>Competition use:</strong> forbidden
              </p>
              <p>
                <strong>canConnectOfficial:</strong> false
              </p>
              <p>
                <strong>canOpenNetworkSockets:</strong> false
              </p>
              <p>
                <strong>canUseInCompetition:</strong> false
              </p>
              <p>
                <strong>OfficialLocked:</strong> true
              </p>
              <p style={{ color: "var(--rmuc-danger, #ff9aa5)", fontWeight: "bold" }}>
                No real network execution in v5.2.1
              </p>
            </div>
          );
        })()}
      </section>

      <section className="config-section">
        <h2>v5.4.0 Controlled Real Read-Only Lab Execution</h2>
        <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
          ⚠️ Authorization verified. Ready for manual lab execution. No real network. Manual
          execution required.
        </p>
        {(() => {
          const labReport = createControlledReadOnlyLabReport();
          const checklistPreview = createLabDryRunChecklistPreview();
          const executionPlan = createControlledReadOnlyExecutionPlan();
          const controlledDiag = createControlledReadOnlyDryRunDiagnostics();
          return (
            <div style={{ fontSize: "0.85em" }}>
              <p>
                <strong>Version:</strong> v5.4.0 Controlled Real Read-Only Lab Execution
              </p>
              <p>
                <strong>Authorization Level:</strong> AUTHORIZED_BUT_NOT_EXECUTED
              </p>
              <p>
                <strong>Mode:</strong> READY_FOR_MANUAL_EXECUTION
              </p>
              <p>
                <strong>Authorization status:</strong> ✅ 用户已提供授权语句
              </p>
              <p>
                <strong>Required phrase:</strong> 我确认当前处于授权实验室环境
              </p>
              <p>
                <strong>Next step:</strong> 用户手动设置 RMUC_ALLOW_LAB_NETWORK 并触发测试
              </p>
              <p>
                <strong>Checklist Preview:</strong> available (
                {checklistPreview.checklistItems.length} items)
              </p>
              <p>
                <strong>Session Manifest Preview:</strong> available
              </p>
              <p>
                <strong>Diagnostics Preview:</strong> available
              </p>
              <p>
                <strong>MQTT read-only candidate:</strong> prepared, disabled by default
              </p>
              <p>
                <strong>First MQTT topic:</strong> {labReport.mqttReadOnly.firstTopic}
              </p>
              <p>
                <strong>MQTT publish:</strong> forbidden
              </p>
              <p>
                <strong>UDP 3334 receive-only candidate:</strong> prepared, disabled by default
              </p>
              <p>
                <strong>UDP 6001:</strong> SOURCE_UNKNOWN
              </p>
              <p>
                <strong>HEVC decode:</strong> forbidden
              </p>
              <p>
                <strong>Competition use:</strong> forbidden
              </p>
              <p>
                <strong>canConnectOfficial:</strong> false
              </p>
              <p>
                <strong>canOpenNetworkSockets:</strong> false
              </p>
              <p>
                <strong>canUseInCompetition:</strong> false
              </p>
              <p>
                <strong>OfficialLocked:</strong> true
              </p>
              <p>
                <strong>Execution plan executable:</strong> {executionPlan.executable ? "是" : "否"}
              </p>
              <p>
                <strong>Future manual execution required:</strong> 是
              </p>
              <p>
                <strong>Blockers:</strong> {labReport.blockers.length} 个
              </p>
              <p>
                <strong>Warnings:</strong> {labReport.warnings.length} 个
              </p>
              <p style={{ color: "var(--rmuc-danger, #ff9aa5)", fontWeight: "bold" }}>
                No real network execution during development
              </p>
              <details style={{ marginTop: "8px" }}>
                <summary style={{ cursor: "pointer", color: "var(--theme, #3d76ff)" }}>
                  Preview: Controlled Read-Only Lab Report
                </summary>
                <pre
                  className="debug-box"
                  style={{
                    fontSize: "0.75em",
                    padding: "8px",
                    marginTop: "4px",
                    whiteSpace: "pre-wrap",
                    maxHeight: "200px",
                    overflowY: "auto",
                  }}
                >
                  {JSON.stringify(labReport, null, 2)}
                </pre>
              </details>
              <details style={{ marginTop: "4px" }}>
                <summary style={{ cursor: "pointer", color: "var(--theme, #3d76ff)" }}>
                  Preview: Execution Plan
                </summary>
                <pre
                  className="debug-box"
                  style={{
                    fontSize: "0.75em",
                    padding: "8px",
                    marginTop: "4px",
                    whiteSpace: "pre-wrap",
                    maxHeight: "200px",
                    overflowY: "auto",
                  }}
                >
                  {JSON.stringify(executionPlan, null, 2)}
                </pre>
              </details>
              <details style={{ marginTop: "4px" }}>
                <summary style={{ cursor: "pointer", color: "var(--theme, #3d76ff)" }}>
                  Preview: Dry-Run Diagnostics
                </summary>
                <pre
                  className="debug-box"
                  style={{
                    fontSize: "0.75em",
                    padding: "8px",
                    marginTop: "4px",
                    whiteSpace: "pre-wrap",
                    maxHeight: "200px",
                    overflowY: "auto",
                  }}
                >
                  {JSON.stringify(controlledDiag, null, 2)}
                </pre>
              </details>
            </div>
          );
        })()}
      </section>

      <section className="config-section">
        <h2>MQTT Client Evaluation</h2>
        <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
          ⚠️ MQTT client is lab-disabled. No network connection will be made.
        </p>
        {(() => {
          const mqttEval = getMqttClientEvaluation();
          return (
            <div style={{ fontSize: "0.85em" }}>
              <p>
                <strong>Library:</strong> {mqttEval.libraryName}
              </p>
              <p>
                <strong>Installed:</strong> {mqttEval.installed ? "是" : "否"}
              </p>
              <p>
                <strong>Browser raw TCP:</strong>{" "}
                {mqttEval.rawTcpSupportedInBrowser ? "支持" : "不支持"}
              </p>
              <p>
                <strong>WebSocket required:</strong>{" "}
                {mqttEval.websocketRequiredInBrowser ? "是" : "否"}
              </p>
              <p>
                <strong>Recommended transport:</strong> {mqttEval.recommendedTransport}
              </p>
              <p>
                <strong>Status:</strong> {mqttEval.status}
              </p>
              <button
                className="wide-action"
                onClick={() => {
                  const evalResult = getMqttClientEvaluation();
                  setMqttEvalResult(
                    `Library: ${evalResult.libraryName}\n` +
                      `Installed: ${evalResult.installed}\n` +
                      `Browser raw TCP: ${evalResult.rawTcpSupportedInBrowser}\n` +
                      `WebSocket required: ${evalResult.websocketRequiredInBrowser}\n` +
                      `Recommended: ${evalResult.recommendedTransport}\n` +
                      `Status: ${evalResult.status}\n` +
                      `Notes: ${evalResult.notes}`
                  );
                }}
              >
                Run MQTT Client Evaluation
              </button>
              {mqttEvalResult && (
                <pre
                  className="debug-box"
                  style={{
                    fontSize: "0.8em",
                    padding: "8px",
                    marginTop: "8px",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {mqttEvalResult}
                </pre>
              )}
            </div>
          );
        })()}
      </section>

      <section className="config-section">
        <h2>Tauri Bridge Feasibility</h2>
        <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
          ⚠️ Browser mode cannot assume raw TCP/UDP. Tauri bridge is planned for lab networking.
        </p>
        {(() => {
          const tauriEval = evaluateTauriBridgeStatus();
          return (
            <div style={{ fontSize: "0.85em" }}>
              <p>
                <strong>Status:</strong> {tauriEval.status}
              </p>
              <p>
                <strong>Frontend invoke available:</strong>{" "}
                {tauriEval.frontendInvokeAvailable ? "是" : "否"}
              </p>
              <p>
                <strong>Rust backend available:</strong>{" "}
                {tauriEval.rustBackendAvailable ? "是" : "否"}
              </p>
              <p>
                <strong>Recommended next step:</strong> {tauriEval.recommendedNextStep}
              </p>
              {tauriEval.notes.length > 0 && (
                <ul style={{ margin: "4px 0", paddingLeft: "18px" }}>
                  {tauriEval.notes.map((note, i) => (
                    <li key={i}>{note}</li>
                  ))}
                </ul>
              )}
              <button
                className="wide-action"
                onClick={() => {
                  const evalResult = evaluateTauriBridgeStatus();
                  setTauriEvalResult(
                    `Status: ${evalResult.status}\n` +
                      `Frontend invoke: ${evalResult.frontendInvokeAvailable}\n` +
                      `Rust backend: ${evalResult.rustBackendAvailable}\n` +
                      `Recommended: ${evalResult.recommendedNextStep}\n` +
                      `Notes:\n${evalResult.notes.map((n) => `  - ${n}`).join("\n")}`
                  );
                }}
              >
                Run Tauri Bridge Evaluation
              </button>
              <button
                className="wide-action"
                onClick={async () => {
                  const client = createTauriBridgeClient();
                  const result = await client.dryRunPing();
                  setTauriEvalResult(
                    `Tauri Bridge Ping (Dry-run)\n` +
                      `Available: ${client.isAvailable()}\n` +
                      `OK: ${result.ok}\n` +
                      `Message: ${result.message}`
                  );
                }}
              >
                Run Tauri Bridge Ping
              </button>
              <button
                className="wide-action"
                onClick={async () => {
                  const client = createTauriBridgeClient();
                  const result = await client.getNetworkPlan();
                  setTauriEvalResult(
                    `Network Plan\n` +
                      `OK: ${result.ok}\n` +
                      `Transport: ${result.transport}\n` +
                      `Notes:\n${result.notes.map((n) => `  - ${n}`).join("\n")}`
                  );
                }}
              >
                Show Network Plan
              </button>
              <button
                className="wide-action"
                onClick={async () => {
                  const client = createTauriBridgeClient();
                  const result = await client.getNetworkBridgeStatus();
                  setTauriEvalResult(
                    `Network Bridge Status (Dry-run only, no socket opened)\n` +
                      `OK: ${result.ok}\n` +
                      `MQTT TCP: port ${result.mqtt_tcp.planned_port} (${result.mqtt_tcp.status})\n` +
                      `UDP Video: port ${result.udp_video.planned_port} (${result.udp_video.status})\n` +
                      `HEVC Decode: ${result.hevc_decode.status}\n` +
                      `Event Channel: ${result.event_channel.status}\n` +
                      `Blocking: ${result.blocking_reasons.length} reasons\n` +
                      `Notes:\n${result.notes.map((n) => `  - ${n}`).join("\n")}`
                  );
                }}
              >
                Check Network Bridge Status
              </button>
              <button
                className="wide-action"
                onClick={async () => {
                  const client = createTauriBridgeClient();
                  const result = await client.dryRunMqttTcpPlan();
                  setTauriEvalResult(
                    `MQTT TCP Plan (Dry-run only, no socket opened)\n` +
                      `OK: ${result.ok}\n` +
                      `Transport: ${result.transport}\n` +
                      `Planned Port: ${result.planned_port}\n` +
                      `Blocking: ${result.blocking_reasons.join(", ")}\n` +
                      `Notes:\n${result.notes.map((n) => `  - ${n}`).join("\n")}`
                  );
                }}
              >
                MQTT TCP Plan
              </button>
              <button
                className="wide-action"
                onClick={async () => {
                  const client = createTauriBridgeClient();
                  const result = await client.dryRunUdpVideoPlan();
                  setTauriEvalResult(
                    `UDP Video Plan (Dry-run only, no socket opened)\n` +
                      `OK: ${result.ok}\n` +
                      `Transport: ${result.transport}\n` +
                      `Planned Port: ${result.planned_port}\n` +
                      `Blocking: ${result.blocking_reasons.join(", ")}\n` +
                      `Notes:\n${result.notes.map((n) => `  - ${n}`).join("\n")}`
                  );
                }}
              >
                UDP Video Plan
              </button>
              <button
                className="wide-action"
                onClick={async () => {
                  const client = createTauriBridgeClient();
                  const result = await client.dryRunHevcDecodePlan();
                  setTauriEvalResult(
                    `HEVC Decode Plan (Dry-run only, no decode performed)\n` +
                      `OK: ${result.ok}\n` +
                      `Transport: ${result.transport}\n` +
                      `Blocking: ${result.blocking_reasons.join(", ")}\n` +
                      `Notes:\n${result.notes.map((n) => `  - ${n}`).join("\n")}`
                  );
                }}
              >
                HEVC Decode Plan
              </button>
              <button
                className="wide-action"
                onClick={async () => {
                  const client = createTauriBridgeClient();
                  const result = await client.dryRunBridgeEventPlan();
                  setTauriEvalResult(
                    `Bridge Event Plan (Dry-run only, no events sent)\n` +
                      `OK: ${result.ok}\n` +
                      `Transport: ${result.transport}\n` +
                      `Blocking: ${result.blocking_reasons.join(", ")}\n` +
                      `Notes:\n${result.notes.map((n) => `  - ${n}`).join("\n")}`
                  );
                }}
              >
                Bridge Event Plan
              </button>
              {tauriEvalResult && (
                <pre
                  className="debug-box"
                  style={{
                    fontSize: "0.8em",
                    padding: "8px",
                    marginTop: "8px",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {tauriEvalResult}
                </pre>
              )}
            </div>
          );
        })()}
      </section>

      <section className="config-section">
        <h2>布局预设</h2>
        <div className="preset-grid">
          {(Object.keys(layoutModeText) as LayoutMode[]).map((mode) => (
            <button
              key={mode}
              className={config.layoutMode === mode ? "active" : ""}
              onClick={() => applyPreset(mode)}
            >
              {layoutModeText[mode]}
            </button>
          ))}
        </div>
      </section>

      <section className="config-section">
        <h2>方案保存</h2>

        <label className="control-row">
          <span>方案名称</span>
          <input
            className="text-input"
            value={profileName}
            onChange={(event) => setProfileName(event.target.value)}
            placeholder="例如：指挥默认方案"
          />
        </label>

        <button className="wide-action" onClick={handleSaveProfile}>
          保存当前 UI 为方案
        </button>

        <div className="profile-list">
          {profiles.length === 0 && <p className="empty-profile">还没有保存方案</p>}

          {profiles.map((profile) => (
            <article className="profile-item" key={profile.id}>
              <div>
                <strong>{profile.name}</strong>
                <span>更新：{formatTime(profile.updatedAt)}</span>
              </div>

              <div className="profile-actions">
                <button onClick={() => loadProfile(profile.id)}>加载</button>
                <button className="danger-mini" onClick={() => deleteProfile(profile.id)}>
                  删除
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="config-section">
        <h2>视觉风格</h2>

        <label className="control-row">
          <span>主题色</span>
          <input
            type="color"
            value={config.themeColor}
            onChange={(event) => updateConfig({ themeColor: event.target.value })}
          />
        </label>

        <label className="control-row">
          <span>背景亮度：{config.backgroundLevel}</span>
          <input
            type="range"
            min="0"
            max="30"
            value={config.backgroundLevel}
            onChange={(event) => updateConfig({ backgroundLevel: Number(event.target.value) })}
          />
        </label>

        <label className="control-row">
          <span>卡片圆角：{config.cardRadius}px</span>
          <input
            type="range"
            min="0"
            max="32"
            value={config.cardRadius}
            onChange={(event) => updateConfig({ cardRadius: Number(event.target.value) })}
          />
        </label>

        <label className="control-row">
          <span>字体缩放：{config.fontScale.toFixed(2)}</span>
          <input
            type="range"
            min="0.8"
            max="1.25"
            step="0.05"
            value={config.fontScale}
            onChange={(event) => updateConfig({ fontScale: Number(event.target.value) })}
          />
        </label>
      </section>

      <section className="config-section">
        <h2>模块显示</h2>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={config.showTopBar}
            onChange={(event) => updateConfig({ showTopBar: event.target.checked })}
          />
          <span>顶部比赛状态栏</span>
        </label>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={config.showMiniMap}
            onChange={(event) => updateConfig({ showMiniMap: event.target.checked })}
          />
          <span>小地图</span>
        </label>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={config.showRobotStatus}
            onChange={(event) => updateConfig({ showRobotStatus: event.target.checked })}
          />
          <span>机器人状态</span>
        </label>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={config.showVideoPanel}
            onChange={(event) => updateConfig({ showVideoPanel: event.target.checked })}
          />
          <span>图传 HUD 占位</span>
        </label>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={config.showCommandPanel}
            onChange={(event) => updateConfig({ showCommandPanel: event.target.checked })}
          />
          <span>指令面板</span>
        </label>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={config.showEventLog}
            onChange={(event) => updateConfig({ showEventLog: event.target.checked })}
          />
          <span>事件流</span>
        </label>
      </section>

      <section className="config-section">
        <h2>配置导入 / 导出</h2>

        <input
          ref={fileInputRef}
          className="hidden-file-input"
          type="file"
          accept="application/json,.json"
          onChange={(event) => {
            handleFileImport(event.target.files?.[0]);
            event.currentTarget.value = "";
          }}
        />

        <textarea
          className="json-box"
          placeholder="可粘贴单个 UI 配置 JSON，也可粘贴全部方案 JSON"
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
        />

        {importError && <p className="import-error">{importError}</p>}

        <div className="config-actions">
          <button onClick={exportConfig}>复制当前配置 JSON</button>
          <button onClick={downloadCurrentConfig}>下载当前配置 .json</button>
          <button onClick={importConfig}>导入文本框 JSON</button>
          <button onClick={() => fileInputRef.current?.click()}>从 .json 文件导入</button>
          <button onClick={exportProfiles}>复制全部方案 JSON</button>
          <button onClick={downloadAllProfiles}>下载全部方案 .json</button>
          <button className="danger" onClick={resetConfig}>
            重置当前配置
          </button>
          <button className="danger" onClick={clearProfiles}>
            清空保存方案
          </button>
        </div>
      </section>

      <section className="config-section">
        <details>
          <summary style={{ cursor: "pointer", fontWeight: "bold" }}>
            协议调试面板（Dev Only）
          </summary>
          <ProtocolDebugPanel />
        </details>
      </section>

      <section className="config-section">
        <details>
          <summary style={{ cursor: "pointer", fontWeight: "bold" }}>
            Video Stream Panel（Dry Run）
          </summary>
          <VideoStreamPanel />
        </details>
      </section>

      <section className="config-section">
        <details>
          <summary style={{ cursor: "pointer", fontWeight: "bold" }}>
            Desktop Runtime Diagnostics
          </summary>
          <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
            ⚠️ All network operations are lab-disabled / dry-run.
          </p>
          <div style={{ fontSize: "0.85em" }}>
            <p>
              <strong>Rust/Cargo:</strong>{" "}
              {typeof window !== "undefined" && "__TAURI_INTERNALS__" in window
                ? "Tauri environment detected"
                : "Browser mode (Rust not available in browser)"}
            </p>
            <button
              className="wide-action"
              onClick={async () => {
                const client = createTauriBridgeClient();
                const guard = await client.getNetworkLabGuardStatus();
                setRuntimeDiagResult(
                  `Network Lab Guard Status\n` +
                    `Enabled: ${guard.enabled}\n` +
                    `Dry-run only: ${guard.dry_run_only}\n` +
                    `Allow UDP bind: ${guard.allow_udp_bind}\n` +
                    `Allow MQTT TCP: ${guard.allow_mqtt_tcp_connect}\n` +
                    `Allow HEVC decode: ${guard.allow_hevc_decode}\n` +
                    `Reason: ${guard.reason}`
                );
              }}
            >
              Check Network Lab Guard
            </button>
            <button
              className="wide-action"
              onClick={async () => {
                const client = createTauriBridgeClient();
                const plan = await client.getMqttTcpLabPlan();
                setRuntimeDiagResult(
                  `MQTT TCP Lab Plan\n` +
                    `OK: ${plan.ok}\n` +
                    `Dry-run: ${plan.dry_run_only}\n` +
                    `TCP connected: ${plan.tcp_connected}\n` +
                    `Connect allowed: ${plan.connect_allowed}\n` +
                    `Host: ${plan.planned_host}\n` +
                    `Port: ${plan.planned_port}\n` +
                    `Blocking: ${plan.blocking_reasons.join(", ")}\n` +
                    `Notes:\n${plan.notes.map((n) => `  - ${n}`).join("\n")}`
                );
              }}
            >
              Query MQTT TCP Lab Plan
            </button>
            <button
              className="wide-action"
              onClick={async () => {
                const client = createTauriBridgeClient();
                const plan = await client.getUdpVideoLabPlan();
                setRuntimeDiagResult(
                  `UDP Video Lab Plan\n` +
                    `OK: ${plan.ok}\n` +
                    `Dry-run: ${plan.dry_run_only}\n` +
                    `Socket opened: ${plan.socket_opened}\n` +
                    `Bind allowed: ${plan.bind_allowed}\n` +
                    `Planned port: ${plan.planned_port}\n` +
                    `Blocking: ${plan.blocking_reasons.join(", ")}\n` +
                    `Notes:\n${plan.notes.map((n) => `  - ${n}`).join("\n")}`
                );
              }}
            >
              Query UDP Video Lab Plan
            </button>
            <button
              className="wide-action"
              onClick={async () => {
                const client = createTauriBridgeClient();
                const env = await client.getLabEnvSummary();
                setRuntimeDiagResult(
                  `Lab Env Summary\n` +
                    `Token present: ${env.env_token_present}\n` +
                    `Token valid: ${env.env_token_valid}\n` +
                    `Env key: ${env.env_key}\n` +
                    `Checked at: ${env.checked_at}`
                );
              }}
            >
              Check Lab Env Token
            </button>
            <button
              className="wide-action"
              onClick={async () => {
                const client = createTauriBridgeClient();
                const result = await client.evaluateGatedUdpBindRequest("0.0.0.0", 3334);
                setRuntimeDiagResult(
                  `Evaluate UDP Bind Gate (dry-run only)\n` +
                    `OK: ${result.ok}\n` +
                    `Socket opened: ${result.socket_opened}\n` +
                    `Host: ${result.host}\n` +
                    `Port: ${result.port}\n` +
                    `Reason: ${result.reason}\n` +
                    `Blocking: ${result.blocking_reasons.join(", ")}\n` +
                    `Warnings:\n${result.warnings.map((w) => `  - ${w}`).join("\n")}`
                );
              }}
            >
              Evaluate UDP Bind Gate
            </button>
            <button
              className="wide-action"
              onClick={async () => {
                const client = createTauriBridgeClient();
                const result = await client.evaluateGatedMqttTcpConnectRequest(
                  "192.168.12.1",
                  3333
                );
                setRuntimeDiagResult(
                  `Evaluate MQTT TCP Connect Gate (dry-run only)\n` +
                    `OK: ${result.ok}\n` +
                    `TCP connected: ${result.tcp_connected}\n` +
                    `Host: ${result.host}\n` +
                    `Port: ${result.port}\n` +
                    `Reason: ${result.reason}\n` +
                    `Blocking: ${result.blocking_reasons.join(", ")}\n` +
                    `Warnings:\n${result.warnings.map((w) => `  - ${w}`).join("\n")}`
                );
              }}
            >
              Evaluate MQTT TCP Connect Gate
            </button>
            {runtimeDiagResult && (
              <pre
                className="debug-box"
                style={{
                  fontSize: "0.8em",
                  padding: "8px",
                  marginTop: "8px",
                  whiteSpace: "pre-wrap",
                }}
              >
                {runtimeDiagResult}
              </pre>
            )}
          </div>
        </details>
      </section>

      <section className="config-section">
        <details>
          <summary style={{ cursor: "pointer", fontWeight: "bold" }}>Diagnostics Panel</summary>
          <DiagnosticsPanel />
        </details>
      </section>

      <section className="config-section">
        <details>
          <summary style={{ cursor: "pointer", fontWeight: "bold" }}>
            Demo / Review Candidate Summary
          </summary>
          <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
            Demo/review only. Official remains locked.
          </p>
          {(() => {
            const readiness = evaluateOfficialReadiness();
            return (
              <div style={{ fontSize: "0.85em" }}>
                <p>
                  <strong>Review status:</strong> DEMO_READY_LOCKED
                </p>
                <p>
                  <strong>demoReady:</strong> 是
                </p>
                <p>
                  <strong>reviewReady:</strong> 是
                </p>
                <p>
                  <strong>competitionReady:</strong> 否
                </p>
                <p>
                  <strong>officialLocked:</strong> 是
                </p>
                <p>
                  <strong>topicsConfirmed:</strong> 否
                </p>
                <p>
                  <strong>desktopArtifactsDetected:</strong> 是
                </p>
                <p>
                  <strong>blockingReasons:</strong> {readiness.blockingReasons.length} 个
                </p>
                <button
                  className="wide-action"
                  onClick={() => {
                    const addDiagnostic = useDiagnosticsStore.getState().addDiagnostic;
                    addDiagnostic({
                      level: "info",
                      category: "official-lock",
                      message: "Demo/review candidate status: DEMO_READY_LOCKED",
                      details: `competitionReady=false, officialLocked=true, topicsConfirmed=false, blockingReasons=${readiness.blockingReasons.length}`,
                    });
                  }}
                >
                  Add Demo Review Diagnostics
                </button>
              </div>
            );
          })()}
        </details>
      </section>

      <section className="config-section">
        <details>
          <summary style={{ cursor: "pointer", fontWeight: "bold" }}>
            Lab Readiness / Release QC
          </summary>
          <p style={{ fontSize: "0.8em", color: "var(--rmuc-danger, #ff9aa5)", margin: "0 0 8px" }}>
            ⚠️ 当前仍不能用于比赛。所有网络操作 dry-run only。
          </p>
          {(() => {
            const readiness = evaluateOfficialReadiness();
            return (
              <div style={{ fontSize: "0.85em" }}>
                <p>
                  <strong>Official readiness:</strong> {readiness.status}
                </p>
                <p>
                  <strong>canConnectOfficial:</strong> {readiness.canConnectOfficial ? "是" : "否"}
                </p>
                <p>
                  <strong>Official lab gate:</strong> 默认锁定 (enabled=false)
                </p>
                <p>
                  <strong>Tauri env:</strong> 需手动检查 (npm run qc:tauri-env)
                </p>
                <p>
                  <strong>Diagnostics export:</strong> 可用 (Export JSON / Copy Summary)
                </p>
                <p>
                  <strong>Video:</strong> 仍为 dry-run，不接真实 UDP/HEVC
                </p>
                <button
                  className="wide-action"
                  onClick={() => {
                    const addDiagnostic = useDiagnosticsStore.getState().addDiagnostic;
                    addDiagnostic({
                      level: "warning",
                      category: "official-lock",
                      message: "Lab readiness check: still not competition-ready",
                      details: `OfficialReadiness=${readiness.status}, canConnectOfficial=${readiness.canConnectOfficial}, blockingReasons=${readiness.blockingReasons.length}`,
                    });
                    addDiagnostic({
                      level: "info",
                      category: "build",
                      message: "Lab readiness check: run qc:tauri-env for Tauri build env",
                      details: "npm run qc:tauri-env to check Rust/Cargo/WebKitGTK availability",
                    });
                    addDiagnostic({
                      level: "info",
                      category: "video",
                      message: "Lab readiness check: video still dry-run",
                      details: "No real UDP socket opened, no HEVC decode active",
                    });
                  }}
                >
                  Add Lab Readiness Demo Diagnostics
                </button>
              </div>
            );
          })()}
        </details>
      </section>

      <section className="config-section">
        <details>
          <summary style={{ cursor: "pointer", fontWeight: "bold" }}>
            🎮 Operator HUD Layout Preview (v5.4.2)
          </summary>
          <p style={{ fontSize: "0.8em", color: "var(--rmuc-info, #93a3c5)", margin: "0 0 8px" }}>
            ⚠️ Preview only. No real network. No competition use.
          </p>
          <OperatorHudPreview />
        </details>
      </section>
    </aside>
  );
}
