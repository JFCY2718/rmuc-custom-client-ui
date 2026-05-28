/**
 * dev-only command payload normalizer
 *
 * ⚠️ DEV ONLY：将 OfficialCommandEnvelope 的 payload 转换为
 * 适合 dev proto candidate encode 的 plain object。
 *
 * 不是官方协议映射。字段名和默认值均为 dev-only 推导。
 * 对未知字段保守处理，不捏造官方字段。
 */

import type { OfficialCommandEnvelope } from "./officialCommandTypes";

const TARGET_NAME_TO_ID: Record<string, number> = {
  outpost: 1,
  base_fixed: 2,
  random_fixed: 3,
  random_mobile: 4,
  end_mobile: 5,
};

const MODE_NAME_TO_ID: Record<string, number> = {
  defense: 8,
  offense: 7,
  move: 9,
  heal: 1,
  supply: 2,
  remote_ammo: 3,
  remote_heal: 4,
  confirm_respawn: 5,
  confirm_pay_respawn: 6,
};

function safeNumber(v: unknown, fallback: number): number {
  return typeof v === "number" ? v : fallback;
}

/**
 * 将 envelope payload 转为 dev proto encode 可用的 plain object。
 * 如果是 ProjectileExchangeCommand_UNVERIFIED，返回 null。
 */
export function devNormalizeCommandPayload(
  envelope: OfficialCommandEnvelope
): Record<string, unknown> | null {
  // ProjectileExchangeCommand_UNVERIFIED 禁止 publish
  if (envelope.type === "ProjectileExchangeCommand_UNVERIFIED") {
    return null;
  }

  const p = envelope.payload;

  switch (envelope.type) {
    case "MapClickCmd":
      return {
        is_send_all: 0,
        robot_id: new Uint8Array(7),
        mode: 1,
        enemy_id: 0,
        ascii: 0,
        type: 1,
        map_x: safeNumber(p.x, 0),
        map_y: safeNumber(p.y, 0),
      };

    case "RobotPerformanceSelectionCommand":
      return {
        shooter: 1,
        chassis: 2,
        sentry_control: 0,
      };

    case "DartCommand": {
      const targetName = typeof p.target === "string" ? p.target : "outpost";
      return {
        target_id: TARGET_NAME_TO_ID[targetName] ?? 1,
        open: false,
        launch_confirm: false,
      };
    }

    case "SentryCtrlCommand": {
      const modeName = typeof p.mode === "string" ? p.mode : "defense";
      return {
        command_id: MODE_NAME_TO_ID[modeName] ?? 8,
      };
    }

    case "AirSupportCommand":
      return {
        command_id: 1,
      };

    default:
      return null;
  }
}
