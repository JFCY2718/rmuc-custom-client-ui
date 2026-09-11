/**
 * Operator HUD Data Binding — v5.4.3
 *
 * 操作手 HUD 数据绑定模型。
 * 只导出 TypeScript 类型和纯函数。
 * 不导入 mqtt / udp / tauri invoke / socket。
 * 不执行任何网络。
 * 不接真实 MQTT topic。
 * 不接真实 UDP packet。
 * 所有绑定来源都标记为 MOCK 或 DRY_RUN。
 *
 * 当前默认必须返回 canConnectOfficial=false。
 * 当前默认必须返回 canOpenNetworkSockets=false。
 * 当前默认必须返回 canUseInCompetition=false。
 */

import type { OperatorHudComponentType } from "./operatorHudLayout";
import type { OperatorHudMockMatchState } from "./operatorHudMockState";

export type OperatorHudBindingSource = "MOCK" | "DRY_RUN" | "STATIC";

export interface OperatorHudDataBinding {
  componentId: string;
  componentType: OperatorHudComponentType;
  bindingSource: OperatorHudBindingSource;
  field: string;
  value: string;
  unit?: string;
}

/**
 * 解析 HUD 组件显示值。
 *
 * 从 mock state 中提取对应字段的值。
 * 不执行网络操作。
 */
export function resolveHudComponentDisplayValue(
  componentType: OperatorHudComponentType,
  mockState: OperatorHudMockMatchState
): { field: string; value: string; unit?: string }[] {
  switch (componentType) {
    case "STATUS_CARD":
      return [
        { field: "matchPhase", value: mockState.matchPhase },
        { field: "gameTimeRemaining", value: String(mockState.gameTimeRemaining), unit: "s" },
        { field: "blueScore", value: String(mockState.blueTeam.score) },
        { field: "redScore", value: String(mockState.redTeam.score) },
      ];
    case "ROBOT_CARD":
      return mockState.ownRobots.map((r) => ({
        field: `robot-${r.id}`,
        value: `${r.name}: HP ${r.hp}/${r.maxHp} ${r.alive ? "✓" : "✗"} ${r.online ? "Online" : "Offline"}`,
      }));
    case "MINI_MAP_PLACEHOLDER":
      return [
        { field: "robotCount", value: String(mockState.miniMap.robotPositions.length) },
        { field: "buffZoneCount", value: String(mockState.miniMap.buffZones.length) },
      ];
    case "ALERT_BANNER":
      return [
        {
          field: "radarWarning",
          value: mockState.radarWarning.active
            ? `⚠️ ${mockState.radarWarning.warningLevel}`
            : "None",
        },
        {
          field: "offlineRobots",
          value: String(mockState.ownRobots.filter((r) => !r.online).length),
        },
        {
          field: "lowHpRobots",
          value: String(mockState.ownRobots.filter((r) => r.hp < r.maxHp * 0.3).length),
        },
      ];
    case "VIDEO_OVERLAY_BOX":
      return [
        { field: "connected", value: String(mockState.videoOverlay.connected) },
        { field: "resolution", value: mockState.videoOverlay.resolution },
        { field: "fps", value: String(mockState.videoOverlay.fps) },
        { field: "source", value: mockState.videoOverlay.source },
      ];
    case "DIAGNOSTICS_BADGE":
      return [
        { field: "eventCount", value: String(mockState.diagnostics.eventCount) },
        { field: "lastEvent", value: mockState.diagnostics.lastEventMessage },
      ];
    case "LAB_SAFETY_BADGE":
      return [
        { field: "noRealNetwork", value: String(mockState.safety.noRealNetwork) },
        { field: "canConnectOfficial", value: String(mockState.safety.canConnectOfficial) },
        { field: "canUseInCompetition", value: String(mockState.safety.canUseInCompetition) },
      ];
    case "EVENT_TIMELINE":
      return [
        { field: "matchPhase", value: mockState.matchPhase },
        { field: "gameTime", value: `${mockState.gameTimeRemaining}s remaining` },
      ];
    default:
      return [];
  }
}

/**
 * 将 mock state 绑定到 HUD 布局。
 *
 * 返回每个组件的数据绑定结果。
 * 不执行网络操作。
 * 所有绑定来源都是 MOCK 或 DRY_RUN。
 */
export function bindMockStateToHudLayout(
  componentIds: string[],
  componentTypes: OperatorHudComponentType[],
  mockState: OperatorHudMockMatchState
): OperatorHudDataBinding[] {
  const bindings: OperatorHudDataBinding[] = [];

  for (let i = 0; i < componentIds.length; i++) {
    const componentId = componentIds[i];
    const componentType = componentTypes[i];
    const values = resolveHudComponentDisplayValue(componentType, mockState);

    for (const v of values) {
      bindings.push({
        componentId,
        componentType,
        bindingSource: "MOCK",
        field: v.field,
        value: v.value,
        unit: v.unit,
      });
    }
  }

  return bindings;
}
