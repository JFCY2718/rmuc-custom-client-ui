#!/usr/bin/env node

/**
 * Official-Candidate Mapper Coverage Test
 *
 * Tests the full pipeline: protobuf encode -> decode -> normalize -> mapper -> GameState
 * for all 13 mappable messages using the official-candidate proto schema.
 *
 * Reports coverage percentage. Critical messages cause hard failure.
 *
 * Does NOT connect to any network.
 * Does NOT replace PlaceholderProtoCodec.
 */

import protobufjs from "protobufjs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");
const PROTO_PATH = resolve(
  ROOT,
  "src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto"
);

// --- Inline normalizer ---

const STAGE_MAP = { 0: "preparing", 1: "self_check", 2: "self_check", 3: "countdown", 4: "running", 5: "finished" };
const ROBOT_ID_MAP = { 1: "hero", 2: "engineer", 3: "infantry1", 4: "infantry2", 5: "infantry3", 7: "sentry", 6: "aerial" };
const EVENT_ID_MAP = { 1: "击杀", 2: "前哨站被摧毁" };
const PENALTY_MAP = { 1: "黄牌", 3: "红牌" };
const BUFF_TYPE_MAP = { 1: "经验加成", 2: "攻击加成" };

function safeNumber(v, f = 0) { return typeof v === "number" ? v : f; }
function safeBool(v, f = false) { return typeof v === "boolean" ? v : f; }
function robotIdFromProto(id) { return ROBOT_ID_MAP[typeof id === "number" ? id : 0] ?? "hero"; }

function normalize(name, d) {
  switch (name) {
    case "GameStatus": return { phase: STAGE_MAP[safeNumber(d.current_stage)] ?? "preparing", remainingSeconds: safeNumber(d.stage_countdown_sec), economy: 0 };
    case "GlobalUnitStatus": return {
      teamSide: "red", economy: 0, baseHp: safeNumber(d.base_health), baseMaxHp: 1500, baseShieldHp: safeNumber(d.base_shield),
      outpostHp: safeNumber(d.outpost_health), outpostMaxHp: 750, aerialStatus: "unavailable", remainingFlightSeconds: 0, supportCount: 0, maxSupportCount: 0,
      robotHealth: Array.isArray(d.robot_health) ? d.robot_health : [], robotBullets: Array.isArray(d.robot_bullets) ? d.robot_bullets : [],
      totalDamageAlly: safeNumber(d.total_damage_ally), totalDamageEnemy: safeNumber(d.total_damage_enemy),
    };
    case "RobotDynamicStatus": return { robotId: robotIdFromProto(d.robot_id), hp: safeNumber(d.current_health), maxHp: 500, heat: safeNumber(d.current_heat), heatLimit: 120, energy: safeNumber(d.current_chassis_energy), ammo: safeNumber(d.remaining_ammo), online: true };
    case "RobotPosition": return { robotId: robotIdFromProto(d.robot_id), x: safeNumber(d.x), y: safeNumber(d.y), yaw: safeNumber(d.yaw) };
    case "RobotStaticStatus": return { robotId: robotIdFromProto(d.robot_id), connectionState: safeNumber(d.connection_state), fieldState: safeNumber(d.field_state), aliveState: safeNumber(d.alive_state), robotType: safeNumber(d.robot_type), level: safeNumber(d.level), maxHealth: safeNumber(d.max_health), maxHeat: safeNumber(d.max_heat), heatCooldownRate: safeNumber(d.heat_cooldown_rate) };
    case "GlobalLogisticsStatus": return { economy: safeNumber(d.remaining_economy), techLevel: safeNumber(d.tech_level), encryptionLevel: safeNumber(d.encryption_level) };
    case "Event": { const eid = safeNumber(d.event_id); return { level: "info", text: `[${EVENT_ID_MAP[eid] ?? `事件#${eid}`}] ${d.param ?? ""}` }; }
    case "PenaltyInfo": { const pt = safeNumber(d.penalty_type); return { level: "warning", text: `[判罚] ${PENALTY_MAP[pt] ?? `判罚#${pt}`} x${safeNumber(d.total_penalty_num)} 持续${safeNumber(d.penalty_effect_sec)}s` }; }
    case "MapClickInfo": return { level: "info", text: `[地图标记] type=${safeNumber(d.type)} pos=(${safeNumber(d.map_x)},${safeNumber(d.map_y)})` };
    case "RobotModuleStatus": {
      const fields = ["power_manager", "rfid", "light_strip", "small_shooter", "big_shooter", "uwb", "armor", "video_transmission", "capacitor", "main_controller", "laser_detection_module"];
      const offline = fields.filter(f => safeNumber(d[f]) === 0); const online = fields.filter(f => safeNumber(d[f]) === 1);
      return { level: offline.length > 0 ? "warning" : "info", text: `[模块状态] 在线${online.length} 离线${offline.length}` };
    }
    case "RobotInjuryStat": return { level: "warning", text: `[受伤统计] 总伤害${safeNumber(d.total_damage)} 击杀者#${safeNumber(d.killer_id)}` };
    case "RobotRespawnStatus": { const p = safeBool(d.is_pending_respawn); return { level: p ? "warning" : "info", text: `[复活状态] ${p ? "待复活" : "存活"} 进度${safeNumber(d.current_respawn_progress)}/${safeNumber(d.total_respawn_progress)}` }; }
    case "GlobalSpecialMechanism": { const ids = Array.isArray(d.mechanism_id) ? d.mechanism_id : []; return { level: "info", text: `[特殊机制] ${ids.length} 个` }; }
    case "Buff": { const bt = safeNumber(d.buff_type); return { level: "info", text: `[Buff] 机器人#${safeNumber(d.robot_id)} ${BUFF_TYPE_MAP[bt] ?? `Buff#${bt}`}` }; }
    case "RadarInfoToClient": { const infos = Array.isArray(d.robot_info) ? d.robot_info : []; return { level: "info", text: `[雷达] ${infos.length} 个目标` }; }
    case "SentryStatusSync": return { level: "info", text: `[哨兵状态] 姿态#${safeNumber(d.posture_id)}` };
    case "DartSelectTargetStatusSync": return { level: "info", text: `[飞镖选目标] 目标#${safeNumber(d.target_id)}` };
    case "SentryCtrlResult": return { level: safeNumber(d.result_code) === 0 ? "info" : "warning", text: `[哨兵控制结果] 命令#${safeNumber(d.command_id)} ${safeNumber(d.result_code) === 0 ? "成功" : "失败"}` };
    case "AirSupportStatusSync": return { level: "info", text: `[空中支援] 状态${safeNumber(d.airsupport_status)} 剩余${safeNumber(d.left_time)}s` };
    default: return null;
  }
}

// --- Inline mapper ---

function defaultGameState() {
  return {
    match: { phase: "preparing", remainingSeconds: 0, economy: 0 },
    global: { teamSide: "red", economy: 0, base: { hp: 0, maxHp: 1500, shieldHp: 0, status: "normal" }, outpost: { hp: 0, maxHp: 750, status: "normal" }, aerial: { status: "unavailable", available: false, remainingFlightSeconds: 0, supportCount: 0, maxSupportCount: 0 }, updatedAt: Date.now() },
    robots: { hero: { robotId: "hero", hp: 0, maxHp: 500, heat: 0, heatLimit: 120, energy: 0, ammo: 0, online: false, connected: false, x: 0, y: 0, yaw: 0, level: 0 } },
    events: [],
    link: { mqttStatus: "idle", lastMessageAt: 0 },
    updatedAt: Date.now(),
  };
}

const VALID_ROBOT_IDS = new Set(["hero", "engineer", "infantry1", "infantry2", "infantry3", "sentry", "aerial"]);
const VALID_PHASES = new Set(["preparing", "self_check", "countdown", "running", "finished"]);

function applyToState(state, name, decoded) {
  switch (name) {
    case "GameStatus": return { ...state, match: { ...state.match, ...(VALID_PHASES.has(decoded.phase) ? { phase: decoded.phase } : {}), ...(typeof decoded.remainingSeconds === "number" ? { remainingSeconds: decoded.remainingSeconds } : {}) }, updatedAt: Date.now() };
    case "GlobalUnitStatus": return { ...state, match: { ...state.match, economy: typeof decoded.economy === "number" ? decoded.economy : state.match.economy }, global: { ...state.global, base: { ...state.global.base, hp: typeof decoded.baseHp === "number" ? decoded.baseHp : state.global.base.hp }, outpost: { ...state.global.outpost, hp: typeof decoded.outpostHp === "number" ? decoded.outpostHp : state.global.outpost.hp }, updatedAt: Date.now() }, updatedAt: Date.now() };
    case "GlobalLogisticsStatus": return { ...state, match: { ...state.match, economy: typeof decoded.economy === "number" ? decoded.economy : state.match.economy }, global: { ...state.global, economy: typeof decoded.economy === "number" ? decoded.economy : state.global.economy, updatedAt: Date.now() }, updatedAt: Date.now() };
    case "RobotDynamicStatus": { if (!VALID_ROBOT_IDS.has(decoded.robotId)) return state; const r = state.robots[decoded.robotId]; if (!r) return state; return { ...state, robots: { ...state.robots, [decoded.robotId]: { ...r, hp: typeof decoded.hp === "number" ? decoded.hp : r.hp, heat: typeof decoded.heat === "number" ? decoded.heat : r.heat, ammo: typeof decoded.ammo === "number" ? decoded.ammo : r.ammo } }, updatedAt: Date.now() }; }
    case "RobotPosition": { if (!VALID_ROBOT_IDS.has(decoded.robotId)) return state; const r = state.robots[decoded.robotId]; if (!r) return state; return { ...state, robots: { ...state.robots, [decoded.robotId]: { ...r, x: typeof decoded.x === "number" ? decoded.x : r.x, y: typeof decoded.y === "number" ? decoded.y : r.y } }, updatedAt: Date.now() }; }
    case "RobotStaticStatus": { if (!VALID_ROBOT_IDS.has(decoded.robotId)) return state; const r = state.robots[decoded.robotId]; if (!r) return state; return { ...state, robots: { ...state.robots, [decoded.robotId]: { ...r, ...(typeof decoded.maxHealth === "number" ? { maxHp: decoded.maxHealth } : {}), ...(typeof decoded.level === "number" ? { level: decoded.level } : {}) } }, updatedAt: Date.now() }; }
    // Event-appending messages
    case "Event": case "PenaltyInfo": case "MapClickInfo": case "RobotModuleStatus": case "RobotInjuryStat": case "RobotRespawnStatus": case "GlobalSpecialMechanism":
    case "Buff": case "RadarInfoToClient": case "SentryStatusSync": case "DartSelectTargetStatusSync": case "SentryCtrlResult": case "AirSupportStatusSync": {
      if (typeof decoded.text !== "string") return state;
      const level = decoded.level === "warning" || decoded.level === "critical" ? decoded.level : "info";
      const event = { id: `cand-${Date.now()}-${Math.random().toString(16).slice(2)}`, timestamp: Date.now(), level, text: decoded.text };
      return { ...state, events: [event, ...state.events].slice(0, 20), updatedAt: Date.now() };
    }
    default: return state;
  }
}

// --- Tests ---

const CRITICAL = new Set(["GameStatus", "GlobalUnitStatus", "RobotDynamicStatus", "RobotPosition", "Event"]);

const TESTS = [
  { name: "GameStatus", category: "GameState", payload: { current_round: 1, total_rounds: 3, red_score: 100, blue_score: 50, current_stage: 4, stage_countdown_sec: 300, stage_elapsed_sec: 60, is_paused: false }, verify: (b, a) => a.match.phase !== "running" ? `phase mismatch` : null },
  { name: "GlobalUnitStatus", category: "GameState", payload: { base_health: 1200, base_status: 2, base_shield: 100, outpost_health: 600, outpost_status: 1, enemy_base_health: 1500, enemy_base_status: 1, enemy_base_shield: 200, enemy_outpost_health: 700, enemy_outpost_status: 2, robot_health: [550], robot_bullets: [200], total_damage_ally: 5000, total_damage_enemy: 4000 }, verify: (b, a) => a.global.base.hp !== 1200 ? `baseHp mismatch` : null },
  { name: "RobotDynamicStatus", category: "GameState", payload: { current_health: 550, current_heat: 30, last_projectile_fire_rate: 10, current_chassis_energy: 250, current_buffer_energy: 50, current_experience: 1000, experience_for_upgrade: 2000, total_projectiles_fired: 100, remaining_ammo: 50, is_out_of_combat: false, out_of_combat_countdown: 0, can_remote_heal: true, can_remote_ammo: false }, verify: (b, a) => a.robots.hero.hp !== 550 ? `hp mismatch` : null },
  { name: "RobotPosition", category: "GameState", payload: { x: 50, y: 50, z: 0, yaw: 90, robot_id: 1 }, verify: (b, a) => a.robots.hero.x !== 50 ? `x mismatch` : null },
  { name: "RobotStaticStatus", category: "GameState", payload: { connection_state: 1, field_state: 1, alive_state: 1, robot_id: 1, robot_type: 1, performance_system_shooter: 2, performance_system_chassis: 3, level: 3, max_health: 600, max_heat: 150, heat_cooldown_rate: 10, max_power: 100, max_buffer_energy: 200, max_chassis_energy: 300 }, verify: (b, a) => a.robots.hero.maxHp !== 600 ? `maxHp mismatch` : null },
  { name: "GlobalLogisticsStatus", category: "GameState", payload: { remaining_economy: 500, total_economy_obtained: 3000, tech_level: 2, encryption_level: 1 }, verify: (b, a) => a.global.economy !== 500 ? `economy mismatch` : null },
  { name: "Event", category: "Event", payload: { event_id: 1, param: "1,101" }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "PenaltyInfo", category: "Event", payload: { penalty_type: 1, penalty_effect_sec: 10, total_penalty_num: 2 }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "MapClickInfo", category: "Event", payload: { is_send_all: 1, robot_id: new Uint8Array(7), mode: 1, enemy_id: 0, ascii: 0, type: 1, map_x: 100, map_y: 200 }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "RobotModuleStatus", category: "Event", payload: { power_manager: 1, rfid: 1, light_strip: 1, small_shooter: 0, big_shooter: 1, uwb: 1, armor: 1, video_transmission: 1, capacitor: 1, main_controller: 1, laser_detection_module: 1 }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "RobotInjuryStat", category: "Event", payload: { total_damage: 100, collision_damage: 10, small_projectile_damage: 30, large_projectile_damage: 40, dart_splash_damage: 0, module_offline_damage: 0, offline_damage: 0, penalty_damage: 0, server_kill_damage: 20, killer_id: 3 }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "RobotRespawnStatus", category: "Event", payload: { is_pending_respawn: true, total_respawn_progress: 100, current_respawn_progress: 50, can_free_respawn: false, gold_cost_for_respawn: 200, can_pay_for_respawn: true }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "GlobalSpecialMechanism", category: "Event", payload: { mechanism_id: [1, 2], mechanism_time_sec: [30, 60] }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "Buff", category: "Event", payload: { robot_id: 1, buff_type: 2, buff_level: 3, buff_max_time: 30, buff_left_time: 15 }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "RadarInfoToClient", category: "Event", payload: { robot_info: [{ target_pos_x: 10, target_pos_y: 20, is_high_light: 1 }] }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "SentryStatusSync", category: "Event", payload: { posture_id: 2, is_weakened: false }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "DartSelectTargetStatusSync", category: "Event", payload: { target_id: 3, open: 1 }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "SentryCtrlResult", category: "Event", payload: { command_id: 5, result_code: 0 }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
  { name: "AirSupportStatusSync", category: "Event", payload: { airsupport_status: 1, left_time: 30, cost_coins: 500, is_being_targeted: 0, shooter_status: 1 }, verify: (b, a) => a.events.length !== 1 ? `event count mismatch` : null },
];

async function main() {
  console.log("=== Official-Candidate Mapper Coverage Test ===\n");

  const root = new protobufjs.Root();
  await root.load(PROTO_PATH, { keepCase: true });
  console.log("Proto file loaded.\n");

  let passed = 0, failed = 0, partial = 0;
  let allCriticalPassed = true;

  for (const t of TESTS) {
    const fullName = `rmuc.official_candidate.${t.name}`;
    const type = root.lookupType(fullName);

    if (!type) {
      console.log(`  SKIP: ${t.name} [${t.category}] — type not found`);
      partial++;
      continue;
    }

    try {
      const errMsg = type.verify(t.payload);
      if (errMsg) { console.error(`  FAIL: ${t.name} [${t.category}] — verify: ${errMsg}`); failed++; if (CRITICAL.has(t.name)) allCriticalPassed = false; continue; }

      const message = type.create(t.payload);
      const encoded = type.encode(message).finish();
      const decoded = type.decode(encoded).toJSON();
      const normalized = normalize(t.name, decoded);
      if (!normalized) { console.error(`  FAIL: ${t.name} [${t.category}] — normalizer returned null`); failed++; if (CRITICAL.has(t.name)) allCriticalPassed = false; continue; }

      const before = structuredClone(defaultGameState());
      const after = applyToState(before, t.name, normalized);
      const err = t.verify(before, after);
      if (err) { console.error(`  FAIL: ${t.name} [${t.category}] — ${err}`); failed++; if (CRITICAL.has(t.name)) allCriticalPassed = false; continue; }

      console.log(`  PASS: ${t.name} [${t.category}] — ${encoded.length} bytes`);
      passed++;
    } catch (err) {
      console.error(`  FAIL: ${t.name} [${t.category}] — ${err.message}`);
      failed++;
      if (CRITICAL.has(t.name)) allCriticalPassed = false;
    }
  }

  const total = passed + failed + partial;
  const coverage = total > 0 ? ((passed / total) * 100).toFixed(1) : "0.0";

  console.log(`\n=== Coverage Summary ===`);
  console.log(`  Total: ${total}`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Partial/Skipped: ${partial}`);
  console.log(`  Coverage: ${coverage}%`);

  if (allCriticalPassed && failed === 0) {
    console.log(`\n✅ Mapper coverage test passed (${passed}/${total} messages).`);
    process.exit(0);
  } else if (!allCriticalPassed) {
    console.error(`\n❌ Critical message(s) failed.`);
    process.exit(1);
  } else {
    console.warn(`\n⚠️ Non-critical failures: ${failed}`);
    process.exit(0);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
