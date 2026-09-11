/**
 * Dev-only message normalizer
 *
 * ⚠️ DEV ONLY：将 protobufjs decode 后的 snake_case 对象转换为
 * officialMessageMapper 期望的 normalized 格式。
 *
 * 这不是官方字段映射，仅代表本地开发验证所需的最小转换逻辑。
 * 不抛出不必要异常；字段不存在时返回 null。
 */

import type { ProtoMessageName } from "../protobuf/protoCodec";

// Stage 枚举 -> MatchPhase 映射
const STAGE_MAP: Record<number, string> = {
  0: "preparing",
  1: "self_check",
  2: "self_check",
  3: "countdown",
  4: "running",
  5: "finished",
};

// Robot ID 数字 -> RobotId 字符串
const ROBOT_ID_MAP: Record<number, string> = {
  1: "hero",
  2: "engineer",
  3: "infantry1",
  4: "infantry2",
  5: "infantry3",
  7: "sentry",
  6: "aerial",
};

// Penalty type 枚举 -> 事件级别
const PENALTY_MAP: Record<number, string> = {
  1: "黄牌",
  2: "双方黄牌",
  3: "红牌",
  4: "超功率",
  5: "超热量",
  6: "超射速",
};

// Event ID -> 事件描述前缀
const EVENT_ID_MAP: Record<number, string> = {
  1: "击杀",
  2: "前哨站被摧毁",
  3: "大能量机关激活",
  4: "能量机关已激活",
  5: "己方英雄狙击伤害",
  6: "对方英雄狙击伤害",
  7: "对方呼叫空中支援",
  8: "对方空中支援被反制",
  9: "飞镖命中",
  10: "对方飞镖闸门开启",
  11: "基地遭到攻击",
  12: "对方前哨站停转",
  13: "对方基地护甲展开",
  14: "强制退出缓冲期",
  15: "装配结果",
};

function safeNumber(v: unknown, fallback: number = 0): number {
  return typeof v === "number" ? v : fallback;
}

function safeBool(v: unknown, fallback: boolean = false): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function robotIdFromProto(id: unknown): string {
  return ROBOT_ID_MAP[typeof id === "number" ? id : 0] ?? "hero";
}

/**
 * 将 protobuf decoded 输出转为 normalized 格式。
 * 如果 messageName 不支持，返回 null。
 */
export function devNormalizeMessage(messageName: ProtoMessageName, decoded: unknown): unknown {
  if (typeof decoded !== "object" || decoded === null) return null;
  const d = decoded as Record<string, unknown>;

  switch (messageName) {
    case "GameStatus":
      return {
        phase: STAGE_MAP[safeNumber(d.current_stage)] ?? "preparing",
        remainingSeconds: safeNumber(d.stage_countdown_sec),
        economy: 0,
      };

    case "GlobalUnitStatus":
      return {
        teamSide: "red",
        economy: 0,
        baseHp: safeNumber(d.base_health),
        baseMaxHp: 1500,
        baseShieldHp: safeNumber(d.base_shield),
        outpostHp: safeNumber(d.outpost_health),
        outpostMaxHp: 750,
        aerialStatus: "unavailable",
        remainingFlightSeconds: 0,
        supportCount: 0,
        maxSupportCount: 0,
        robotHealth: Array.isArray(d.robot_health) ? (d.robot_health as number[]) : [],
        robotBullets: Array.isArray(d.robot_bullets) ? (d.robot_bullets as number[]) : [],
        totalDamageAlly: safeNumber(d.total_damage_ally),
        totalDamageEnemy: safeNumber(d.total_damage_enemy),
      };

    case "RobotDynamicStatus":
      return {
        robotId: robotIdFromProto(d.robot_id),
        hp: safeNumber(d.current_health),
        maxHp: 500,
        heat: safeNumber(d.current_heat),
        heatLimit: 120,
        energy: safeNumber(d.current_chassis_energy),
        ammo: safeNumber(d.remaining_ammo),
        online: true,
      };

    case "RobotPosition":
      return {
        robotId: robotIdFromProto(d.robot_id),
        x: safeNumber(d.x),
        y: safeNumber(d.y),
        yaw: safeNumber(d.yaw),
      };

    case "Event": {
      const eventId = safeNumber(d.event_id);
      const desc = EVENT_ID_MAP[eventId] ?? `事件#${eventId}`;
      return {
        level: "info",
        text: `[${desc}] ${d.param ?? ""}`,
      };
    }

    case "PenaltyInfo": {
      const penaltyType = safeNumber(d.penalty_type);
      const desc = PENALTY_MAP[penaltyType] ?? `判罚#${penaltyType}`;
      return {
        level: "warning",
        text: `[判罚] ${desc} x${safeNumber(d.total_penalty_num)} 持续${safeNumber(d.penalty_effect_sec)}s`,
      };
    }

    case "MapClickInfo":
      return {
        level: "info",
        text: `[地图标记] type=${safeNumber(d.type)} pos=(${safeNumber(d.map_x)},${safeNumber(d.map_y)})`,
      };

    case "RobotStaticStatus":
      return {
        robotId: robotIdFromProto(d.robot_id),
        connectionState: safeNumber(d.connection_state),
        fieldState: safeNumber(d.field_state),
        aliveState: safeNumber(d.alive_state),
        robotType: safeNumber(d.robot_type),
        level: safeNumber(d.level),
        maxHealth: safeNumber(d.max_health),
        maxHeat: safeNumber(d.max_heat),
        heatCooldownRate: safeNumber(d.heat_cooldown_rate),
      };

    case "RobotModuleStatus": {
      const fields = [
        "power_manager",
        "rfid",
        "light_strip",
        "small_shooter",
        "big_shooter",
        "uwb",
        "armor",
        "video_transmission",
        "capacitor",
        "main_controller",
        "laser_detection_module",
      ];
      const offline = fields.filter((f) => safeNumber(d[f]) === 0);
      const online = fields.filter((f) => safeNumber(d[f]) === 1);
      return {
        level: offline.length > 0 ? "warning" : "info",
        text: `[模块状态] 在线${online.length} 离线${offline.length}${offline.length > 0 ? " (" + offline.join(",") + ")" : ""}`,
      };
    }

    case "RobotInjuryStat":
      return {
        level: "warning",
        text: `[受伤统计] 总伤害${safeNumber(d.total_damage)} 撞击${safeNumber(d.collision_damage)} 17mm${safeNumber(d.small_projectile_damage)} 42mm${safeNumber(d.large_projectile_damage)} 击杀者#${safeNumber(d.killer_id)}`,
      };

    case "RobotRespawnStatus": {
      const pending = safeBool(d.is_pending_respawn);
      return {
        level: pending ? "warning" : "info",
        text: `[复活状态] ${pending ? "待复活" : "存活"} 进度${safeNumber(d.current_respawn_progress)}/${safeNumber(d.total_respawn_progress)} 免费复活${safeBool(d.can_free_respawn) ? "可" : "否"}`,
      };
    }

    case "GlobalLogisticsStatus":
      return {
        economy: safeNumber(d.remaining_economy),
        techLevel: safeNumber(d.tech_level),
        encryptionLevel: safeNumber(d.encryption_level),
      };

    case "GlobalSpecialMechanism": {
      const ids = Array.isArray(d.mechanism_id) ? (d.mechanism_id as number[]) : [];
      const times = Array.isArray(d.mechanism_time_sec) ? (d.mechanism_time_sec as number[]) : [];
      const parts = ids.map((id, i) => `机制${id}=${times[i] ?? 0}s`);
      return {
        level: "info",
        text: `[特殊机制] ${parts.length > 0 ? parts.join(", ") : "无"}`,
      };
    }

    default:
      return null;
  }
}
