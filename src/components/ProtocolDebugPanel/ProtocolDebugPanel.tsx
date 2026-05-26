/**
 * ProtocolDebugPanel — 协议调试面板
 *
 * ⚠️ DEV ONLY：仅用于本地开发调试，不可用于比赛。
 * 通过 FakeMqttClient + DevJsonProtoCodec 验证协议链路。
 */

import { useEffect, useRef, useState } from "react";
import { createDevOfficialAdapter } from "../../adapters/official/dev/createDevOfficialAdapter";
import type { GameState } from "../../state/game/gameState";
import { TOPICS } from "../../protocol/topics";

export function ProtocolDebugPanel() {
  const adapterRef = useRef(createDevOfficialAdapter());
  const { fakeMqttClient, codec } = adapterRef.current;

  const [snapshot, setSnapshot] = useState<GameState>(
    adapterRef.current.adapter.getSnapshot()
  );
  const [connected, setConnected] = useState(false);
  const [publishedCount, setPublishedCount] = useState(0);

  useEffect(() => {
    const unsub = adapterRef.current.adapter.subscribe((state) => {
      setSnapshot(state);
      setPublishedCount(fakeMqttClient.getPublishedMessages().length);
    });
    return unsub;
  }, [fakeMqttClient]);

  const handleConnect = async () => {
    await adapterRef.current.adapter.connect();
    setConnected(true);
  };

  const handleDisconnect = async () => {
    await adapterRef.current.adapter.disconnect();
    setConnected(false);
  };

  const inject = async (topic: string, data: Record<string, unknown>) => {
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
    inject(TOPICS.GameStatus, {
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
    fakeMqttClient.clearPublishedMessages();
    setPublishedCount(0);
  };

  const baseStatus = snapshot.global.base;
  const outpostStatus = snapshot.global.outpost;
  const aerialStatus = snapshot.global.aerial;

  return (
    <div style={{ fontSize: "0.85em", padding: "8px 0" }}>
      <p style={{ color: "#e74c3c", fontWeight: "bold", margin: "0 0 8px" }}>
        Dev Only，不可用于比赛
      </p>

      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginBottom: "8px" }}>
        <button onClick={handleConnect} disabled={connected}>连接 Fake MQTT</button>
        <button onClick={handleDisconnect} disabled={!connected}>断开</button>
      </div>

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
        <div>阶段: {snapshot.match.phase} · 剩余 {snapshot.match.remainingSeconds}s</div>
        <div>match.economy: {snapshot.match.economy} · global.economy: {snapshot.global.economy}</div>
        <div>基地 HP: {baseStatus.hp}/{baseStatus.maxHp} ({baseStatus.status})</div>
        <div>前哨站 HP: {outpostStatus.hp}/{outpostStatus.maxHp} ({outpostStatus.status})</div>
        <div>空中: {aerialStatus.status} · 飞行 {aerialStatus.remainingFlightSeconds}s · 支援 {aerialStatus.supportCount}/{aerialStatus.maxSupportCount}</div>
        <div>机器人: {Object.values(snapshot.robots).filter((r) => r.online).length} 在线</div>
        <div>事件: {snapshot.events.length} 条</div>
        <div>已发布消息: {publishedCount} 条</div>
        <div>updatedAt: {new Date(snapshot.updatedAt).toLocaleTimeString()}</div>
      </div>
    </div>
  );
}
