/**
 * Official-candidate message normalizer
 *
 * ⚠️ OFFICIAL-CANDIDATE ONLY：将 official-candidate protobufjs decode 后的
 * snake_case 对象转换为 officialMessageMapper 期望的 normalized 格式。
 *
 * 与 devMessageNormalizer 结构相同，但处理 official-candidate proto 的类型差异。
 * 不是官方字段映射，仅代表本地开发验证所需的最小转换逻辑。
 */

import type { ProtoMessageName } from "../protobuf/protoCodec";

const STAGE_MAP: Record<number, string> = {
  0: "preparing",
  1: "self_check",
  2: "self_check",
  3: "countdown",
  4: "running",
  5: "finished",
};

const ROBOT_ID_MAP: Record<number, string> = {
  1: "hero",
  2: "engineer",
  3: "infantry1",
  4: "infantry2",
  5: "infantry3",
  7: "sentry",
  6: "aerial",
};

const PENALTY_MAP: Record<number, string> = {
  1: "黄牌",
  2: "双方黄牌",
  3: "红牌",
  4: "超功率",
  5: "超热量",
  6: "超射速",
};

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

const BUFF_TYPE_MAP: Record<number, string> = {
  1: "经验加成",
  2: "攻击加成",
  3: "防御加成",
  4: "移速加成",
  5: "冷却缩减",
  6: "能量回复",
  7: "弹药补给",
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

export function officialCandidateNormalizeMessage(
  messageName: ProtoMessageName,
  decoded: unknown
): unknown {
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

    // --- Official-candidate only messages ---

    case "Buff": {
      const buffType = safeNumber(d.buff_type);
      const desc = BUFF_TYPE_MAP[buffType] ?? `Buff#${buffType}`;
      return {
        level: "info",
        text: `[Buff] 机器人#${safeNumber(d.robot_id)} ${desc} 等级${safeNumber(d.buff_level)} 剩余${safeNumber(d.buff_left_time)}s`,
      };
    }

    case "RadarInfoToClient": {
      const infos = Array.isArray(d.robot_info) ? (d.robot_info as Record<string, unknown>[]) : [];
      return {
        level: "info",
        text: `[雷达] ${infos.length} 个目标${infos.length > 0 ? " " + infos.map((r, i) => `#${i + 1}(${safeNumber(r.target_pos_x)},${safeNumber(r.target_pos_y)})`).join(" ") : ""}`,
      };
    }

    case "SentryStatusSync":
      return {
        level: "info",
        text: `[哨兵状态] 姿态#${safeNumber(d.posture_id)} ${safeBool(d.is_weakened) ? "已削弱" : "正常"}`,
      };

    case "DartSelectTargetStatusSync":
      return {
        level: "info",
        text: `[飞镖选目标] 目标#${safeNumber(d.target_id)} ${safeNumber(d.open) === 1 ? "开启" : "关闭"}`,
      };

    case "SentryCtrlResult":
      return {
        level: safeNumber(d.result_code) === 0 ? "info" : "warning",
        text: `[哨兵控制结果] 命令#${safeNumber(d.command_id)} ${safeNumber(d.result_code) === 0 ? "成功" : `失败(${safeNumber(d.result_code)})`}`,
      };

    case "AirSupportStatusSync":
      return {
        level: "info",
        text: `[空中支援] 状态${safeNumber(d.airsupport_status)} 剩余${safeNumber(d.left_time)}s 费用${safeNumber(d.cost_coins)} 被瞄准${safeBool(d.is_being_targeted) ? "是" : "否"}`,
      };

    // --- v5.1.0 新增 Client-to-Server messages ---

    case "KeyboardMouseControl":
      return {
        level: "info",
        text: `[键鼠输入] 鼠标(${safeNumber(d.mouse_x)},${safeNumber(d.mouse_y)}) 键盘${safeNumber(d.keyboard_value)}`,
      };

    case "CustomControl":
      return {
        level: "info",
        text: `[自定义控制] ${Array.isArray(d.data) ? d.data.length : 0} bytes`,
      };

    case "CustomByteBlock":
      return {
        level: "info",
        text: `[自定义数据块] ${Array.isArray(d.data) ? d.data.length : 0} bytes`,
      };

    case "AssemblyCommand":
      return {
        level: "info",
        text: `[合成命令] 操作${safeNumber(d.operation)}`,
      };

    case "TechCoreMotionStateSync":
      return {
        level: "info",
        text: `[技能核心] ID#${safeNumber(d.tech_core_id)} 状态${safeNumber(d.motion_state)}`,
      };

    case "CommonCommand":
      return {
        level: "info",
        text: `[通用命令] 类型${safeNumber(d.cmd_type)}`,
      };

    case "HeroDeployModeEventCommand":
      return {
        level: "info",
        text: `[英雄部署] 模式${safeNumber(d.mode)}`,
      };

    case "DeployModeStatusSync":
      return {
        level: "info",
        text: `[部署模式] ${safeNumber(d.deploy_mode)}`,
      };

    case "RuneActivateCommand":
      return {
        level: "info",
        text: `[符文激活] ${safeNumber(d.activate)}`,
      };

    case "RuneStatusSync":
      return {
        level: "info",
        text: `[符文状态] ${safeNumber(d.rune_status)}`,
      };

    default:
      return null;
  }
}
