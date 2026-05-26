/**
 * ProtocolDebugPanel — 协议调试面板
 *
 * ⚠️ DEV ONLY：仅用于本地开发调试，不可用于比赛。
 * 使用 devOfficialRuntime 共享实例，避免孤立的 adapter。
 */

import { useEffect, useState } from "react";
import { getDevOfficialRuntime } from "../../state/runtime/devOfficialRuntime";
import { useClientRuntimeStore } from "../../state/runtime/useClientRuntimeStore";
import type { GameState } from "../../state/game/gameState";
import { TOPICS } from "../../protocol/topics";
import { MODE_LABELS } from "../../state/runtime/clientRuntime";

export function ProtocolDebugPanel() {
  const runtime = useClientRuntimeStore((store) => store.runtime);
  const isDevOfficial = runtime.mode === "dev_official";

  const [snapshot, setSnapshot] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(false);
  const [publishedCount, setPublishedCount] = useState(0);

  // 只在 dev_official 模式下连接共享 runtime
  useEffect(() => {
    if (!isDevOfficial) {
      setConnected(false);
      setSnapshot(null);
      return;
    }

    const { adapter, fakeMqttClient } = getDevOfficialRuntime();

    const unsub = adapter.subscribe((state) => {
      setSnapshot(state);
      setPublishedCount(fakeMqttClient.getPublishedMessages().length);
    });

    // 尝试连接
    adapter.connect().then(() => {
      setConnected(true);
      setSnapshot(adapter.getSnapshot());
    });

    return () => {
      unsub();
    };
  }, [isDevOfficial]);

  const inject = (topic: string, data: Record<string, unknown>) => {
    if (!isDevOfficial) return;
    const { fakeMqttClient, codec } = getDevOfficialRuntime();
    const payload = codec.encode("GameStatus" as never, data);
    fakeMqttClient.injectMessage(topic, payload);
    setPublishedCount(fakeMqttClient.getPublishedMessages().length);
  };

  const injectGameStatus = () =>
    inject(TOPICS.GameStatus, {
      phase: "running",
      remainingSeconds: 300,
      economy: 200,
    });

  const injectGlobalUnitStatus = () =>
    inject(TOPICS.GlobalUnitStatus, {
      teamSide: "red",
      economy: 250,
      baseHp: 1200,
      baseMaxHp: 1500,
      outpostHp: 600,
      outpostMaxHp: 750,
      aerialStatus: "flying",
      remainingFlightSeconds: 8,
      supportCount: 2,
      maxSupportCount: 3,
    });

  const injectRobotPosition = () =>
    inject(TOPICS.RobotPosition, {
      robotId: "hero",
      x: 50,
      y: 50,
      yaw: 90,
    });

  const injectRobotDynamicStatus = () =>
    inject(TOPICS.RobotDynamicStatus, {
      robotId: "hero",
      hp: 550,
      maxHp: 600,
      heat: 30,
      heatLimit: 120,
      energy: 250,
      ammo: 50,
      online: true,
    });

  const injectEvent = () =>
    inject(TOPICS.Event, {
      level: "warning",
      text: `[Dev] 调试事件 ${new Date().toLocaleTimeString()}`,
    });

  const handleClearPublished = () => {
    if (!isDevOfficial) return;
    const { fakeMqttClient } = getDevOfficialRuntime();
    fakeMqttClient.clearPublishedMessages();
    setPublishedCount(0);
  };

  if (!isDevOfficial) {
    return (
      <div style={{ fontSize: "0.85em", padding: "8px 0" }}>
        <p style={{ color: "#e67e22", margin: "0 0 8px" }}>
          当前模式：{MODE_LABELS[runtime.mode]}
        </p>
        <p style={{ color: "#999", margin: 0 }}>
          切换到 DevOfficial 调试模式后，注入消息可影响 DevOfficial snapshot。
        </p>
      </div>
    );
  }

  const baseStatus = snapshot?.global.base;
  const outpostStatus = snapshot?.global.outpost;
  const aerialStatus = snapshot?.global.aerial;

  return (
    <div style={{ fontSize: "0.85em", padding: "8px 0" }}>
      <p style={{ color: "#e74c3c", fontWeight: "bold", margin: "0 0 8px" }}>
        Dev Only，不可用于比赛
      </p>

      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginBottom: "8px" }}>
        <button onClick={injectGameStatus} disabled={!connected}>注入 GameStatus</button>
        <button onClick={injectGlobalUnitStatus} disabled={!connected}>注入 GlobalUnitStatus</button>
        <button onClick={injectRobotPosition} disabled={!connected}>注入 RobotPosition</button>
        <button onClick={injectRobotDynamicStatus} disabled={!connected}>注入 RobotDynamicStatus</button>
        <button onClick={injectEvent} disabled={!connected}>注入 Event</button>
        <button onClick={handleClearPublished}>清空已发布</button>
      </div>

      <div style={{ background: "rgba(0,0,0,0.2)", padding: "6px 8px", borderRadius: "4px", lineHeight: 1.6 }}>
        <div>状态: {connected ? "已连接" : "未连接"}</div>
        {snapshot && baseStatus && outpostStatus && aerialStatus && (
          <>
            <div>阶段: {snapshot.match.phase} · 剩余 {snapshot.match.remainingSeconds}s</div>
            <div>match.economy: {snapshot.match.economy} · global.economy: {snapshot.global.economy}</div>
            <div>基地 HP: {baseStatus.hp}/{baseStatus.maxHp} ({baseStatus.status})</div>
            <div>前哨站 HP: {outpostStatus.hp}/{outpostStatus.maxHp} ({outpostStatus.status})</div>
            <div>空中: {aerialStatus.status} · 飞行 {aerialStatus.remainingFlightSeconds}s · 支援 {aerialStatus.supportCount}/{aerialStatus.maxSupportCount}</div>
            <div>机器人: {Object.values(snapshot.robots).filter((r) => r.online).length} 在线</div>
            <div>事件: {snapshot.events.length} 条</div>
          </>
        )}
        <div>已发布消息: {publishedCount} 条</div>
      </div>
    </div>
  );
}
