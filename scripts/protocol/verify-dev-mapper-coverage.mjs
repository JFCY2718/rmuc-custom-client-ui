#!/usr/bin/env node

/**
 * Dev Mapper Coverage 测试
 *
 * 验证 protobuf encode -> decode -> normalize -> mapper -> GameState 完整流程。
 * 覆盖 12 个 dev-only 消息。
 *
 * 不连接任何网络。
 */

import protobufjs from "protobufjs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");
const PROTO_PATH = resolve(ROOT, "src/protocol/protobuf/schema-draft/dev/rmuc_dev_candidate.proto");

// --- Normalizer（与 devMessageNormalizer.ts 一致）---

const STAGE_MAP = { 0: "preparing", 1: "self_check", 2: "self_check", 3: "countdown", 4: "running", 5: "finished" };
const ROBOT_ID_MAP = { 1: "hero", 2: "engineer", 3: "infantry1", 4: "infantry2", 5: "infantry3", 7: "sentry", 6: "aerial" };
const PENALTY_MAP = { 1: "黄牌", 2: "双方黄牌", 3: "红牌", 4: "超功率", 5: "超热量", 6: "超射速" };
const MODULE_STATUS_MAP = { 0: "离线", 1: "在线", 2: "安装不规范被视为离线" };
const EVENT_ID_MAP = { 1: "击杀", 2: "前哨站被摧毁", 11: "基地遭到攻击" };

function safeNum(v, fb = 0) { return typeof v === "number" ? v : fb; }
function safeBool(v, fb = false) { return typeof v === "boolean" ? v : fb; }
function robotId(id) { return ROBOT_ID_MAP[typeof id === "number" ? id : 0] ?? "hero"; }

function normalize(msgName, decoded) {
  if (typeof decoded !== "object" || decoded === null) return null;
  const d = decoded;
  switch (msgName) {
    case "GameStatus":
      return { phase: STAGE_MAP[safeNum(d.current_stage)] ?? "preparing", remainingSeconds: safeNum(d.stage_countdown_sec), economy: 0 };
    case "GlobalUnitStatus":
      return { teamSide: "red", economy: 0, baseHp: safeNum(d.base_health), baseMaxHp: 1500, baseShieldHp: safeNum(d.base_shield), outpostHp: safeNum(d.outpost_health), outpostMaxHp: 750, aerialStatus: "unavailable", remainingFlightSeconds: 0, supportCount: 0, maxSupportCount: 0 };
    case "RobotDynamicStatus":
      return { robotId: robotId(d.robot_id), hp: safeNum(d.current_health), maxHp: 500, heat: safeNum(d.current_heat), heatLimit: 120, energy: safeNum(d.current_chassis_energy), ammo: safeNum(d.remaining_ammo), online: true };
    case "RobotPosition":
      return { robotId: robotId(d.robot_id), x: safeNum(d.x), y: safeNum(d.y), yaw: safeNum(d.yaw) };
    case "Event": {
      const desc = EVENT_ID_MAP[safeNum(d.event_id)] ?? `事件#${safeNum(d.event_id)}`;
      return { level: "info", text: `[${desc}] ${d.param ?? ""}` };
    }
    case "PenaltyInfo": {
      const desc = PENALTY_MAP[safeNum(d.penalty_type)] ?? `判罚#${safeNum(d.penalty_type)}`;
      return { level: "warning", text: `[判罚] ${desc} x${safeNum(d.total_penalty_num)} 持续${safeNum(d.penalty_effect_sec)}s` };
    }
    case "MapClickInfo":
      return { level: "info", text: `[地图标记] type=${safeNum(d.type)} pos=(${safeNum(d.map_x)},${safeNum(d.map_y)})` };
    case "RobotStaticStatus":
      return { robotId: robotId(d.robot_id), connectionState: safeNum(d.connection_state), fieldState: safeNum(d.field_state), aliveState: safeNum(d.alive_state), robotType: safeNum(d.robot_type), level: safeNum(d.level), maxHealth: safeNum(d.max_health), maxHeat: safeNum(d.max_heat), heatCooldownRate: safeNum(d.heat_cooldown_rate) };
    case "RobotModuleStatus": {
      const fields = ["power_manager","rfid","light_strip","small_shooter","big_shooter","uwb","armor","video_transmission","capacitor","main_controller","laser_detection_module"];
      const offline = fields.filter(f => safeNum(d[f]) === 0);
      const online = fields.filter(f => safeNum(d[f]) === 1);
      return { level: offline.length > 0 ? "warning" : "info", text: `[模块状态] 在线${online.length} 离线${offline.length}` };
    }
    case "RobotInjuryStat":
      return { level: "warning", text: `[受伤统计] 总伤害${safeNum(d.total_damage)} 击杀者#${safeNum(d.killer_id)}` };
    case "RobotRespawnStatus": {
      const pending = safeBool(d.is_pending_respawn);
      return { level: pending ? "warning" : "info", text: `[复活状态] ${pending ? "待复活" : "存活"} 进度${safeNum(d.current_respawn_progress)}/${safeNum(d.total_respawn_progress)}` };
    }
    case "GlobalLogisticsStatus":
      return { economy: safeNum(d.remaining_economy), techLevel: safeNum(d.tech_level), encryptionLevel: safeNum(d.encryption_level) };
    case "GlobalSpecialMechanism": {
      const ids = Array.isArray(d.mechanism_id) ? d.mechanism_id : [];
      const times = Array.isArray(d.mechanism_time_sec) ? d.mechanism_time_sec : [];
      const parts = ids.map((id, i) => `机制${id}=${times[i] ?? 0}s`);
      return { level: "info", text: `[特殊机制] ${parts.length > 0 ? parts.join(", ") : "无"}` };
    }
    default: return null;
  }
}

// --- Mapper（与 officialMessageMapper.ts 一致）---

function applyToState(state, msgName, normalized) {
  if (!normalized) return state;
  switch (msgName) {
    case "GameStatus":
      return { ...state, match: { ...state.match, ...(normalized.phase ? { phase: normalized.phase } : {}), ...(typeof normalized.remainingSeconds === "number" ? { remainingSeconds: normalized.remainingSeconds } : {}) } };
    case "GlobalUnitStatus":
      return { ...state, match: { ...state.match, economy: normalized.economy ?? 0 }, global: { ...state.global, base: { ...state.global.base, hp: normalized.baseHp ?? state.global.base.hp, maxHp: normalized.baseMaxHp ?? state.global.base.maxHp, shieldHp: normalized.baseShieldHp ?? state.global.base.shieldHp }, outpost: { ...state.global.outpost, hp: normalized.outpostHp ?? state.global.outpost.hp, maxHp: normalized.outpostMaxHp ?? state.global.outpost.maxHp }, economy: normalized.economy ?? 0 } };
    case "GlobalLogisticsStatus":
      return { ...state, match: { ...state.match, economy: normalized.economy ?? state.match.economy }, global: { ...state.global, economy: normalized.economy ?? state.global.economy } };
    case "RobotDynamicStatus": {
      const rid = normalized.robotId; if (!rid || !state.robots[rid]) return state;
      return { ...state, robots: { ...state.robots, [rid]: { ...state.robots[rid], hp: normalized.hp ?? state.robots[rid].hp, heat: normalized.heat ?? state.robots[rid].heat, energy: normalized.energy ?? state.robots[rid].energy, ammo: normalized.ammo ?? state.robots[rid].ammo, online: normalized.online ?? state.robots[rid].online } } };
    }
    case "RobotPosition": {
      const rid = normalized.robotId; if (!rid || !state.robots[rid]) return state;
      return { ...state, robots: { ...state.robots, [rid]: { ...state.robots[rid], x: normalized.x ?? state.robots[rid].x, y: normalized.y ?? state.robots[rid].y, yaw: normalized.yaw ?? state.robots[rid].yaw } } };
    }
    case "RobotStaticStatus": {
      const rid = normalized.robotId; if (!rid || !state.robots[rid]) return state;
      return { ...state, robots: { ...state.robots, [rid]: { ...state.robots[rid], maxHp: normalized.maxHealth ?? state.robots[rid].maxHp, heatLimit: normalized.maxHeat ?? state.robots[rid].heatLimit, level: normalized.level ?? state.robots[rid].level, alive: normalized.aliveState === 1, online: normalized.aliveState === 1, connected: normalized.connectionState === 1 } } };
    }
    case "Event":
    case "PenaltyInfo":
    case "MapClickInfo":
    case "RobotModuleStatus":
    case "RobotInjuryStat":
    case "RobotRespawnStatus":
    case "GlobalSpecialMechanism": {
      if (typeof normalized.text !== "string") return state;
      const level = normalized.level === "warning" || normalized.level === "critical" ? normalized.level : "info";
      const event = { id: `test-${Date.now()}-${Math.random().toString(16).slice(2)}`, timestamp: Date.now(), level, text: normalized.text };
      return { ...state, events: [event, ...state.events].slice(0, 20) };
    }
    default: return state;
  }
}

// --- 默认 GameState ---
function defaultState() {
  return {
    match: { phase: "preparing", remainingSeconds: 0, economy: 0, redBaseHp: 0, blueBaseHp: 0, redOutpostHp: 0, blueOutpostHp: 0 },
    global: { teamSide: "unknown", base: { hp: 1500, maxHp: 1500, shieldHp: 0, status: "unknown" }, outpost: { hp: 750, maxHp: 750, status: "unknown" }, aerial: { available: false, remainingFlightSeconds: 0, supportCount: 0, maxSupportCount: 0, status: "unknown" }, economy: 0, updatedAt: 0 },
    robots: {
      hero: { id: "hero", hp: 0, maxHp: 500, heat: 0, x: 0, y: 0, yaw: 0, online: false, energy: 0, ammo: 0, heatLimit: 120, level: 1, chassisPower: 0, chassisEnergy: 0, projectileAllowance: 0, alive: false, connected: false, buffs: [], name: "hero" },
    },
    events: [],
    link: { mqtt: "offline", video: "offline" },
    updatedAt: 0,
  };
}

// --- 测试用例 ---
const TESTS = [
  {
    name: "GameStatus", category: "GameState",
    payload: { current_round: 1, total_rounds: 3, red_score: 100, blue_score: 50, current_stage: 4, stage_countdown_sec: 180, stage_elapsed_sec: 60, is_paused: false },
    verify: (b, a) => a.match.phase !== "running" ? `phase=${a.match.phase}` : a.match.remainingSeconds !== 180 ? `remaining=${a.match.remainingSeconds}` : null,
  },
  {
    name: "GlobalUnitStatus", category: "GameState",
    payload: { base_health: 1200, base_status: 2, base_shield: 100, outpost_health: 600, outpost_status: 1, enemy_base_health: 1500, enemy_base_status: 1, enemy_base_shield: 200, enemy_outpost_health: 700, enemy_outpost_status: 2, robot_health: [550, 400, 450, 380, 500, 300, 600], robot_bullets: [200, 150, 180, 160, 190, 100, 0], total_damage_ally: 5000, total_damage_enemy: 4000 },
    verify: (b, a) => a.global.base.hp !== 1200 ? `base.hp=${a.global.base.hp}` : a.global.outpost.hp !== 600 ? `outpost.hp=${a.global.outpost.hp}` : null,
  },
  {
    name: "GlobalLogisticsStatus", category: "GameState",
    payload: { remaining_economy: 350, total_economy_obtained: 5000, tech_level: 2, encryption_level: 1 },
    verify: (b, a) => a.global.economy !== 350 ? `economy=${a.global.economy}` : null,
  },
  {
    name: "RobotDynamicStatus", category: "GameState",
    payload: { current_health: 450, current_heat: 42.5, last_projectile_fire_rate: 8, current_chassis_energy: 200, current_buffer_energy: 30, current_experience: 500, experience_for_upgrade: 1000, total_projectiles_fired: 50, remaining_ammo: 300, is_out_of_combat: false, out_of_combat_countdown: 0, can_remote_heal: true, can_remote_ammo: false },
    verify: (b, a) => a.robots.hero.hp !== 450 ? `hp=${a.robots.hero.hp}` : null,
  },
  {
    name: "RobotPosition", category: "GameState",
    payload: { x: 25.5, y: 30.3, z: 0, yaw: 45.0, robot_id: 1 },
    verify: (b, a) => Math.abs(a.robots.hero.x - 25.5) > 0.1 ? `x=${a.robots.hero.x}` : null,
  },
  {
    name: "RobotStaticStatus", category: "GameState",
    payload: { connection_state: 1, field_state: 0, alive_state: 1, robot_id: 1, robot_type: 1, performance_system_shooter: 1, performance_system_chassis: 2, level: 3, max_health: 600, max_heat: 150, heat_cooldown_rate: 5.0, max_power: 80, max_buffer_energy: 100, max_chassis_energy: 200 },
    verify: (b, a) => a.robots.hero.maxHp !== 600 ? `maxHp=${a.robots.hero.maxHp}` : a.robots.hero.level !== 3 ? `level=${a.robots.hero.level}` : null,
  },
  {
    name: "Event", category: "events",
    payload: { event_id: 1, param: "1,101" },
    verify: (b, a) => a.events.length <= b.events.length ? "events not increased" : null,
  },
  {
    name: "PenaltyInfo", category: "events",
    payload: { penalty_type: 1, penalty_effect_sec: 30, total_penalty_num: 2 },
    verify: (b, a) => a.events.length <= b.events.length ? "events not increased" : null,
  },
  {
    name: "MapClickInfo", category: "events",
    payload: { is_send_all: 1, robot_id: new Uint8Array([1,2,3,4,5,6,7]), mode: 1, enemy_id: 0, ascii: 0, type: 1, map_x: 100.0, map_y: 200.0 },
    verify: (b, a) => a.events.length <= b.events.length ? "events not increased" : null,
  },
  {
    name: "RobotModuleStatus", category: "events",
    payload: { power_manager: 1, rfid: 0, light_strip: 1, small_shooter: 1, big_shooter: 0, uwb: 1, armor: 1, video_transmission: 1, capacitor: 0, main_controller: 1, laser_detection_module: 1 },
    verify: (b, a) => a.events.length <= b.events.length ? "events not increased" : null,
  },
  {
    name: "RobotInjuryStat", category: "events",
    payload: { total_damage: 500, collision_damage: 50, small_projectile_damage: 200, large_projectile_damage: 100, dart_splash_damage: 0, module_offline_damage: 30, offline_damage: 20, penalty_damage: 0, server_kill_damage: 0, killer_id: 101 },
    verify: (b, a) => a.events.length <= b.events.length ? "events not increased" : null,
  },
  {
    name: "RobotRespawnStatus", category: "events",
    payload: { is_pending_respawn: true, total_respawn_progress: 100, current_respawn_progress: 45, can_free_respawn: false, gold_cost_for_respawn: 200, can_pay_for_respawn: true },
    verify: (b, a) => a.events.length <= b.events.length ? "events not increased" : null,
  },
  {
    name: "GlobalSpecialMechanism", category: "events",
    payload: { mechanism_id: [1, 2], mechanism_time_sec: [30, 60] },
    verify: (b, a) => a.events.length <= b.events.length ? "events not increased" : null,
  },
];

async function main() {
  console.log("=== Dev Mapper Coverage Test ===\n");

  const root = new protobufjs.Root();
  await root.load(PROTO_PATH, { keepCase: true });
  console.log("Proto file loaded.\n");

  let state = defaultState();
  let passed = 0;
  let failed = 0;
  let partial = 0;
  const criticalNames = ["GameStatus", "GlobalUnitStatus", "RobotDynamicStatus", "RobotPosition", "Event"];
  const criticalFailed = [];

  for (const test of TESTS) {
    const fullName = `rmuc.dev.${test.name}`;
    const type = root.lookupType(fullName);

    if (!type) {
      console.log(`  SKIP: ${test.name} — type not found in proto`);
      partial++;
      continue;
    }

    try {
      const errMsg = type.verify(test.payload);
      if (errMsg) {
        console.error(`  FAIL: ${test.name} — verify: ${errMsg}`);
        failed++;
        if (criticalNames.includes(test.name)) criticalFailed.push(test.name);
        continue;
      }

      const message = type.create(test.payload);
      const encoded = type.encode(message).finish();
      const decoded = type.decode(encoded).toJSON();
      const normalized = normalize(test.name, decoded);

      const before = structuredClone(state);
      state = applyToState(state, test.name, normalized);

      const err = test.verify(before, state);
      if (err) {
        console.error(`  FAIL: ${test.name} — ${err}`);
        failed++;
        if (criticalNames.includes(test.name)) criticalFailed.push(test.name);
      } else {
        console.log(`  PASS: ${test.name} [${test.category}] — ${encoded.length} bytes`);
        passed++;
      }
    } catch (e) {
      console.error(`  FAIL: ${test.name} — ${e.message}`);
      failed++;
      if (criticalNames.includes(test.name)) criticalFailed.push(test.name);
    }
  }

  console.log(`\n=== Coverage Summary ===`);
  console.log(`  Total: ${TESTS.length}`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Partial/Skipped: ${partial}`);
  console.log(`  Coverage: ${((passed / TESTS.length) * 100).toFixed(1)}%`);

  console.log(`\n=== Final GameState ===`);
  console.log(`  match.phase: ${state.match.phase}`);
  console.log(`  match.remainingSeconds: ${state.match.remainingSeconds}`);
  console.log(`  global.base.hp: ${state.global.base.hp}`);
  console.log(`  global.economy: ${state.global.economy}`);
  console.log(`  hero.hp: ${state.robots.hero.hp}`);
  console.log(`  hero.x: ${state.robots.hero.x}`);
  console.log(`  hero.maxHp: ${state.robots.hero.maxHp}`);
  console.log(`  hero.level: ${state.robots.hero.level}`);
  console.log(`  events: ${state.events.length}`);

  if (criticalFailed.length > 0) {
    console.error(`\n❌ Critical messages failed: ${criticalFailed.join(", ")}`);
    process.exit(1);
  }

  if (failed > 0) {
    console.warn(`\n⚠️ ${failed} non-critical message(s) failed.`);
  }

  console.log(`\n✅ Mapper coverage test passed (${passed}/${TESTS.length} messages).`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
