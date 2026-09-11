/**
 * ProtocolDebugPanel — 协议调试面板
 *
 * ⚠️ DEV ONLY：仅用于本地开发调试，不可用于比赛。
 * 使用 devOfficialRuntime 共享实例，避免孤立的 adapter。
 *
 * 支持 JSON Dev Codec / Protobuf Dev Codec 切换。
 */

import { useEffect, useState, useCallback } from "react";
import {
  getDevOfficialRuntime,
  getDevOfficialCodecMode,
  setDevOfficialCodecMode,
} from "../../state/runtime/devOfficialRuntime";
import { useClientRuntimeStore } from "../../state/runtime/useClientRuntimeStore";
import type { GameState } from "../../state/game/gameState";
import { TOPICS } from "../../protocol/topics";
import { MODE_LABELS } from "../../state/runtime/clientRuntime";
import type { DevCodecMode } from "../../adapters/official/dev/createDevOfficialAdapter";
import { CommandDispatcher } from "../../protocol/commands/commandDispatcher";

// JSON codec 使用的 normalized payload
const JSON_PAYLOADS: Record<string, Record<string, unknown>> = {
  GameStatus: { phase: "running", remainingSeconds: 300, economy: 200 },
  GlobalUnitStatus: {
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
  },
  RobotPosition: { robotId: "hero", x: 50, y: 50, yaw: 90 },
  RobotDynamicStatus: {
    robotId: "hero",
    hp: 550,
    maxHp: 600,
    heat: 30,
    heatLimit: 120,
    energy: 250,
    ammo: 50,
    online: true,
  },
  Event: { level: "warning", text: `[Dev] 调试事件 ${new Date().toLocaleTimeString()}` },
};

// Protobuf dev codec 使用的 proto field name payload（keepCase: true）
const PROTO_PAYLOADS: Record<string, Record<string, unknown>> = {
  GameStatus: {
    current_round: 1,
    total_rounds: 3,
    red_score: 100,
    blue_score: 50,
    current_stage: 4,
    stage_countdown_sec: 300,
    stage_elapsed_sec: 60,
    is_paused: false,
  },
  GlobalUnitStatus: {
    base_health: 1200,
    base_status: 2,
    base_shield: 100,
    outpost_health: 600,
    outpost_status: 1,
    enemy_base_health: 1500,
    enemy_base_status: 1,
    enemy_base_shield: 200,
    enemy_outpost_health: 700,
    enemy_outpost_status: 2,
    robot_health: [550, 400, 450, 380, 500, 300, 600],
    robot_bullets: [200, 150, 180, 160, 190, 100, 0],
    total_damage_ally: 5000,
    total_damage_enemy: 4000,
  },
  RobotPosition: { x: 50, y: 50, z: 0, yaw: 90, robot_id: 1 },
  RobotDynamicStatus: {
    current_health: 550,
    current_heat: 30,
    last_projectile_fire_rate: 10,
    current_chassis_energy: 250,
    current_buffer_energy: 50,
    current_experience: 1000,
    experience_for_upgrade: 2000,
    total_projectiles_fired: 100,
    remaining_ammo: 50,
    is_out_of_combat: false,
    out_of_combat_countdown: 0,
    can_remote_heal: true,
    can_remote_ammo: false,
  },
  Event: { event_id: 1, param: "1,101" },
};

// Official-candidate codec 使用的 payload（field name 与 dev 相同，类型差异由 normalizer 处理）
const OFFICIAL_CANDIDATE_PAYLOADS: Record<string, Record<string, unknown>> = {
  GameStatus: {
    current_round: 1,
    total_rounds: 3,
    red_score: 100,
    blue_score: 50,
    current_stage: 4,
    stage_countdown_sec: 300,
    stage_elapsed_sec: 60,
    is_paused: false,
  },
  GlobalUnitStatus: {
    base_health: 1200,
    base_status: 2,
    base_shield: 100,
    outpost_health: 600,
    outpost_status: 1,
    enemy_base_health: 1500,
    enemy_base_status: 1,
    enemy_base_shield: 200,
    enemy_outpost_health: 700,
    enemy_outpost_status: 2,
    robot_health: [550, 400, 450, 380, 500, 300, 600],
    robot_bullets: [200, 150, 180, 160, 190, 100, 0],
    total_damage_ally: 5000,
    total_damage_enemy: 4000,
  },
  RobotPosition: { x: 50, y: 50, z: 0, yaw: 90, robot_id: 1 },
  RobotDynamicStatus: {
    current_health: 550,
    current_heat: 30,
    last_projectile_fire_rate: 10,
    current_chassis_energy: 250,
    current_buffer_energy: 50,
    current_experience: 1000,
    experience_for_upgrade: 2000,
    total_projectiles_fired: 100,
    remaining_ammo: 50,
    is_out_of_combat: false,
    out_of_combat_countdown: 0,
    can_remote_heal: true,
    can_remote_ammo: false,
  },
  Event: { event_id: 1, param: "1,101" },
};

export function ProtocolDebugPanel() {
  const runtime = useClientRuntimeStore((store) => store.runtime);
  const isDevOfficial = runtime.mode === "dev_official";

  const [snapshot, setSnapshot] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(false);
  const [publishedCount, setPublishedCount] = useState(0);
  const [lastTopic, setLastTopic] = useState<string>("");
  const [lastPayloadLen, setLastPayloadLen] = useState(0);
  const [codecMode, setCodecModeState] = useState<DevCodecMode>(getDevOfficialCodecMode());

  // 只在 dev_official 模式下连接共享 runtime。
  // 断开时的状态复位放在 cleanup 里，避免在 effect 体内同步 setState 触发级联渲染。
  useEffect(() => {
    if (!isDevOfficial) {
      return;
    }

    const { adapter, fakeMqttClient } = getDevOfficialRuntime({ codecMode });

    const unsub = adapter.subscribe((state) => {
      setSnapshot(state);
      setPublishedCount(fakeMqttClient.getPublishedMessages().length);
    });

    adapter.connect().then(() => {
      setConnected(true);
      setSnapshot(adapter.getSnapshot());
    });

    return () => {
      unsub();
      setConnected(false);
      setSnapshot(null);
    };
  }, [isDevOfficial, codecMode]);

  const handleCodecModeChange = (mode: DevCodecMode) => {
    setCodecModeState(mode);
    setDevOfficialCodecMode(mode);
  };

  const inject = (messageName: string) => {
    if (!isDevOfficial) return;
    const { fakeMqttClient, codec } = getDevOfficialRuntime({ codecMode });

    const topicMap: Record<string, string> = {
      GameStatus: TOPICS.GameStatus,
      GlobalUnitStatus: TOPICS.GlobalUnitStatus,
      RobotPosition: TOPICS.RobotPosition,
      RobotDynamicStatus: TOPICS.RobotDynamicStatus,
      Event: TOPICS.Event,
    };

    const topic = topicMap[messageName];
    if (!topic) return;

    const payloads =
      codecMode === "protobuf-dev"
        ? PROTO_PAYLOADS
        : codecMode === "protobuf-official-candidate"
          ? OFFICIAL_CANDIDATE_PAYLOADS
          : JSON_PAYLOADS;
    const payload = payloads[messageName];
    if (!payload) return;

    const encoded = codec.encode(messageName as never, payload);
    fakeMqttClient.injectMessage(topic, encoded);
    const msgs = fakeMqttClient.getPublishedMessages();
    setPublishedCount(msgs.length);
    if (msgs.length > 0) {
      const last = msgs[msgs.length - 1];
      setLastTopic(last.topic);
      setLastPayloadLen(last.payload.length);
    }
  };

  const handleClearPublished = () => {
    if (!isDevOfficial) return;
    const { fakeMqttClient } = getDevOfficialRuntime({ codecMode });
    fakeMqttClient.clearPublishedMessages();
    setPublishedCount(0);
    setLastTopic("");
    setLastPayloadLen(0);
  };

  const handleTestMapClickCmd = useCallback(async () => {
    if (!isDevOfficial) return;
    const { fakeMqttClient, codec } = getDevOfficialRuntime({ codecMode });
    const dispatcher = new CommandDispatcher({
      publish: (topic, payload) => fakeMqttClient.publish(topic, payload),
      encode: (messageName, value) => codec.encode(messageName as never, value),
    });
    const result = await dispatcher.dispatch({
      id: `test-map-${Date.now()}`,
      type: "MAP_CLICK",
      label: "测试地图点击",
      payload: { x: 42, y: 58, source: "debug-panel" },
      status: "pending",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    const msgs = fakeMqttClient.getPublishedMessages();
    setPublishedCount(msgs.length);
    if (msgs.length > 0) {
      const last = msgs[msgs.length - 1];
      setLastTopic(last.topic);
      setLastPayloadLen(last.payload.length);
    }
    console.debug("[ProtocolDebugPanel] MapClickCmd test result:", result);
  }, [isDevOfficial, codecMode]);

  if (!isDevOfficial) {
    return (
      <div style={{ fontSize: "0.85em", padding: "8px 0" }}>
        <p style={{ color: "var(--rmuc-warning, #ffb84d)", margin: "0 0 8px" }}>
          当前模式：{MODE_LABELS[runtime.mode]}
        </p>
        <p style={{ color: "var(--rmuc-info, #93a3c5)", margin: 0 }}>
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
      <p style={{ color: "var(--rmuc-danger, #ff9aa5)", fontWeight: "bold", margin: "0 0 8px" }}>
        Dev Only，不可用于比赛
      </p>

      {/* Codec Mode 切换 */}
      <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "8px" }}>
        <span style={{ color: "var(--rmuc-info, #93a3c5)" }}>Codec:</span>
        <label
          style={{
            cursor: "pointer",
            color:
              codecMode === "json" ? "var(--rmuc-success, #35d07f)" : "var(--rmuc-info, #93a3c5)",
          }}
        >
          <input
            type="radio"
            name="codecMode"
            value="json"
            checked={codecMode === "json"}
            onChange={() => handleCodecModeChange("json")}
            style={{ marginRight: "4px" }}
          />
          JSON Dev Codec
        </label>
        <label
          style={{
            cursor: "pointer",
            color:
              codecMode === "protobuf-dev" ? "var(--theme, #3d76ff)" : "var(--rmuc-info, #93a3c5)",
          }}
        >
          <input
            type="radio"
            name="codecMode"
            value="protobuf-dev"
            checked={codecMode === "protobuf-dev"}
            onChange={() => handleCodecModeChange("protobuf-dev")}
            style={{ marginRight: "4px" }}
          />
          Protobuf Dev Codec
        </label>
        <label
          style={{
            cursor: "pointer",
            color:
              codecMode === "protobuf-official-candidate"
                ? "var(--rmuc-warning, #ffb84d)"
                : "var(--rmuc-info, #93a3c5)",
          }}
        >
          <input
            type="radio"
            name="codecMode"
            value="protobuf-official-candidate"
            checked={codecMode === "protobuf-official-candidate"}
            onChange={() => handleCodecModeChange("protobuf-official-candidate")}
            style={{ marginRight: "4px" }}
          />
          Official-Candidate Codec
        </label>
      </div>

      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginBottom: "8px" }}>
        <button onClick={() => inject("GameStatus")} disabled={!connected}>
          注入 GameStatus
        </button>
        <button onClick={() => inject("GlobalUnitStatus")} disabled={!connected}>
          注入 GlobalUnitStatus
        </button>
        <button onClick={() => inject("RobotPosition")} disabled={!connected}>
          注入 RobotPosition
        </button>
        <button onClick={() => inject("RobotDynamicStatus")} disabled={!connected}>
          注入 RobotDynamicStatus
        </button>
        <button onClick={() => inject("Event")} disabled={!connected}>
          注入 Event
        </button>
        <button
          onClick={handleTestMapClickCmd}
          disabled={!connected}
          style={{ color: "var(--theme, #3d76ff)" }}
        >
          测试 MapClickCmd
        </button>
        <button onClick={handleClearPublished}>清空已发布</button>
      </div>

      <div
        style={{
          background: "rgba(0,0,0,0.2)",
          padding: "6px 8px",
          borderRadius: "4px",
          lineHeight: 1.6,
        }}
      >
        <div>
          状态: {connected ? "已连接" : "未连接"} · Codec: {codecMode}
        </div>
        {snapshot && baseStatus && outpostStatus && aerialStatus && (
          <>
            <div>
              阶段: {snapshot.match.phase} · 剩余 {snapshot.match.remainingSeconds}s
            </div>
            <div>
              match.economy: {snapshot.match.economy} · global.economy: {snapshot.global.economy}
            </div>
            <div>
              基地 HP: {baseStatus.hp}/{baseStatus.maxHp} ({baseStatus.status})
            </div>
            <div>
              前哨站 HP: {outpostStatus.hp}/{outpostStatus.maxHp} ({outpostStatus.status})
            </div>
            <div>
              空中: {aerialStatus.status} · 飞行 {aerialStatus.remainingFlightSeconds}s · 支援{" "}
              {aerialStatus.supportCount}/{aerialStatus.maxSupportCount}
            </div>
            <div>机器人: {Object.values(snapshot.robots).filter((r) => r.online).length} 在线</div>
            <div>事件: {snapshot.events.length} 条</div>
          </>
        )}
        <div>
          已发布消息: {publishedCount} 条{lastTopic ? ` · 最近 topic: ${lastTopic}` : ""}
          {lastPayloadLen ? ` · payload: ${lastPayloadLen}B` : ""}
        </div>
      </div>
    </div>
  );
}
