import { useState } from "react";
import { SEASON_BASELINE } from "../../protocol/official/seasonBaseline";
import { isTauri } from "@tauri-apps/api/core";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import { ROBOT_ROLES } from "./operatorModel";
import type { RobotId } from "../../state/game/gameState";
import { SENTRY_COMMANDS } from "../../protocol/official/officialV2MessageNormalizer";

export function SimulatorSettings() {
  const live = useSimulatorStore();
  const [draft, setDraft] = useState(live.config);
  const locked =
    live.busy || live.status === "connected" || (live.status === "disconnected" && live.enabled);
  const exportDiagnostics = () => {
    const report = {
      at: new Date().toISOString(),
      source: "localhost-simulator",
      baseline: SEASON_BASELINE,
      status: live.status,
      config: live.config,
      received: live.received,
      malformed: live.malformed,
      reconnects: live.reconnects,
      dropped: live.dropped,
      lastPacketAt: live.telemetry.game.updatedAt,
      error: live.error,
      commands: live.commands,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "rmuc-local-diagnostics.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className="simulator-settings" aria-label="本机 MQTT 联调">
      <h3>本机 MQTT 联调</h3>
      <p>先运行 npm run simulator，再连接。地址固定为 127.0.0.1，使用 V2 Protobuf。</p>
      <div className="simulator-fields">
        <label>
          Broker 端口
          <input
            type="number"
            min={1}
            max={65535}
            disabled={locked}
            value={draft.port}
            onChange={(e) => setDraft({ ...draft, port: Number(e.target.value) })}
          />
        </label>
        <label>
          己方颜色
          <select
            disabled={locked}
            value={draft.team}
            onChange={(e) => setDraft({ ...draft, team: e.target.value as "red" | "blue" })}
          >
            <option value="red">红方</option>
            <option value="blue">蓝方</option>
          </select>
        </label>
        <label>
          当前连接机器人
          <select
            disabled={locked}
            value={draft.robot}
            onChange={(e) => setDraft({ ...draft, robot: e.target.value as RobotId })}
          >
            {ROBOT_ROLES.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          地图 X 范围（米）
          <input
            type="number"
            min={1}
            max={1000}
            disabled={locked}
            value={draft.mapWidth}
            onChange={(e) => setDraft({ ...draft, mapWidth: Number(e.target.value) })}
          />
        </label>
        <label>
          地图 Y 范围（米）
          <input
            type="number"
            min={1}
            max={1000}
            disabled={locked}
            value={draft.mapHeight}
            onChange={(e) => setDraft({ ...draft, mapHeight: Number(e.target.value) })}
          />
        </label>
      </div>
      <p>
        默认 28×15 米来自 2026
        规则；底图像素与定位坐标仍需标定。动态消息归属连接机器人，不随观察对象切换。
      </p>
      <div className="simulator-actions">
        <button
          className="primary-action"
          disabled={!isTauri() || locked}
          onClick={() => void live.connect(draft)}
        >
          连接本机 MQTT
        </button>
        <button
          className="small-button"
          disabled={live.busy || !live.enabled}
          onClick={() => void live.useDemo()}
        >
          断开并返回演示
        </button>
        <button className="small-button" onClick={exportDiagnostics}>
          导出诊断
        </button>
      </div>
      <p role="status">
        {
          {
            idle: "未连接",
            connecting: "等待 broker 确认",
            connected: "MQTT 已连接",
            disconnected: "MQTT 已断开，等待重连",
            error: "MQTT 连接失败",
          }[live.status]
        }{" "}
        · 收包 {live.received} · 异常 {live.malformed} · 重连 {live.reconnects} · 丢弃{" "}
        {live.dropped}
      </p>
      {live.error && <p role="alert">{live.error}</p>}
    </section>
  );
}

export function SimulatorCommands() {
  const live = useSimulatorStore();
  const [command, setCommand] = useState(8);
  const [confirm, setConfirm] = useState(false);
  return (
    <section className="simulator-commands" aria-label="MQTT 指令回环">
      <p>通过本机 broker 发送哨兵指令，由模拟器返回 SentryCtrlResult。回执仅证明本地协议回环。</p>
      <label>
        哨兵指令
        <select
          value={command}
          onChange={(e) => {
            setCommand(Number(e.target.value));
            setConfirm(false);
          }}
        >
          {Object.entries(SENTRY_COMMANDS).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <button
        className="primary-action"
        disabled={live.status !== "connected" || live.commands.some((item) => item.pending)}
        onClick={() => {
          if (confirm) {
            void live.sendSentry(command);
            setConfirm(false);
          } else setConfirm(true);
        }}
      >
        {confirm ? "确认发送到本机模拟器" : "发送联调指令"}
      </button>
      <div className="simulator-command-log" role="log">
        {live.commands.map((item) => (
          <p key={item.id}>
            {SENTRY_COMMANDS[item.commandId]} · {item.text}
          </p>
        ))}
      </div>
      {live.error && <p role="alert">{live.error}</p>}
    </section>
  );
}
