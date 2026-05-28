#!/usr/bin/env node

/**
 * Official-Candidate Binary Flow Integration Test
 *
 * Tests the full pipeline: protobuf encode -> decode -> normalize -> mapper -> GameState
 * using the official-candidate proto schema.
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

// --- Inline normalizer (mirrors officialCandidateMessageNormalizer.ts) ---

const STAGE_MAP = { 0: "preparing", 1: "self_check", 2: "self_check", 3: "countdown", 4: "running", 5: "finished" };
const ROBOT_ID_MAP = { 1: "hero", 2: "engineer", 3: "infantry1", 4: "infantry2", 5: "infantry3", 7: "sentry", 6: "aerial" };
const EVENT_ID_MAP = { 1: "击杀", 2: "前哨站被摧毁", 3: "大能量机关激活", 15: "装配结果" };

function safeNumber(v, fallback = 0) { return typeof v === "number" ? v : fallback; }
function robotIdFromProto(id) { return ROBOT_ID_MAP[typeof id === "number" ? id : 0] ?? "hero"; }

function normalize(name, d) {
  switch (name) {
    case "GameStatus":
      return { phase: STAGE_MAP[safeNumber(d.current_stage)] ?? "preparing", remainingSeconds: safeNumber(d.stage_countdown_sec), economy: 0 };
    case "GlobalUnitStatus":
      return {
        teamSide: "red", economy: 0, baseHp: safeNumber(d.base_health), baseMaxHp: 1500,
        baseShieldHp: safeNumber(d.base_shield), outpostHp: safeNumber(d.outpost_health), outpostMaxHp: 750,
        aerialStatus: "unavailable", remainingFlightSeconds: 0, supportCount: 0, maxSupportCount: 0,
        robotHealth: Array.isArray(d.robot_health) ? d.robot_health : [],
        robotBullets: Array.isArray(d.robot_bullets) ? d.robot_bullets : [],
        totalDamageAlly: safeNumber(d.total_damage_ally), totalDamageEnemy: safeNumber(d.total_damage_enemy),
      };
    case "RobotDynamicStatus":
      return { robotId: robotIdFromProto(d.robot_id), hp: safeNumber(d.current_health), maxHp: 500, heat: safeNumber(d.current_heat), heatLimit: 120, energy: safeNumber(d.current_chassis_energy), ammo: safeNumber(d.remaining_ammo), online: true };
    case "RobotPosition":
      return { robotId: robotIdFromProto(d.robot_id), x: safeNumber(d.x), y: safeNumber(d.y), yaw: safeNumber(d.yaw) };
    case "Event": {
      const eventId = safeNumber(d.event_id);
      return { level: "info", text: `[${EVENT_ID_MAP[eventId] ?? `事件#${eventId}`}] ${d.param ?? ""}` };
    }
    default:
      return null;
  }
}

// --- Inline mapper (mirrors officialMessageMapper.ts) ---

function defaultGameState() {
  return {
    match: { phase: "preparing", remainingSeconds: 0, economy: 0 },
    global: {
      teamSide: "red", economy: 0,
      base: { hp: 0, maxHp: 1500, shieldHp: 0, status: "normal" },
      outpost: { hp: 0, maxHp: 750, status: "normal" },
      aerial: { status: "unavailable", available: false, remainingFlightSeconds: 0, supportCount: 0, maxSupportCount: 0 },
      updatedAt: Date.now(),
    },
    robots: {
      hero: { robotId: "hero", hp: 0, maxHp: 500, heat: 0, heatLimit: 120, energy: 0, ammo: 0, online: false, connected: false, x: 0, y: 0, yaw: 0, level: 0 },
    },
    events: [],
    link: { mqttStatus: "idle", lastMessageAt: 0 },
    updatedAt: Date.now(),
  };
}

const VALID_ROBOT_IDS = new Set(["hero", "engineer", "infantry1", "infantry2", "infantry3", "sentry", "aerial"]);
const VALID_PHASES = new Set(["preparing", "self_check", "countdown", "running", "finished"]);

function applyToState(state, name, decoded) {
  switch (name) {
    case "GameStatus": {
      const d = decoded;
      return { ...state, match: { ...state.match, ...(VALID_PHASES.has(d.phase) ? { phase: d.phase } : {}), ...(typeof d.remainingSeconds === "number" ? { remainingSeconds: d.remainingSeconds } : {}) }, updatedAt: Date.now() };
    }
    case "GlobalUnitStatus": {
      const d = decoded;
      return {
        ...state,
        match: { ...state.match, economy: typeof d.economy === "number" ? d.economy : state.match.economy },
        global: {
          ...state.global,
          base: { ...state.global.base, hp: typeof d.baseHp === "number" ? d.baseHp : state.global.base.hp, ...(typeof d.baseShieldHp === "number" ? { shieldHp: d.baseShieldHp } : {}) },
          outpost: { ...state.global.outpost, hp: typeof d.outpostHp === "number" ? d.outpostHp : state.global.outpost.hp },
          updatedAt: Date.now(),
        },
        updatedAt: Date.now(),
      };
    }
    case "RobotDynamicStatus": {
      const d = decoded;
      if (!VALID_ROBOT_IDS.has(d.robotId)) return state;
      const robot = state.robots[d.robotId];
      if (!robot) return state;
      return { ...state, robots: { ...state.robots, [d.robotId]: { ...robot, hp: typeof d.hp === "number" ? d.hp : robot.hp, heat: typeof d.heat === "number" ? d.heat : robot.heat, ammo: typeof d.ammo === "number" ? d.ammo : robot.ammo } }, updatedAt: Date.now() };
    }
    case "RobotPosition": {
      const d = decoded;
      if (!VALID_ROBOT_IDS.has(d.robotId)) return state;
      const robot = state.robots[d.robotId];
      if (!robot) return state;
      return { ...state, robots: { ...state.robots, [d.robotId]: { ...robot, x: typeof d.x === "number" ? d.x : robot.x, y: typeof d.y === "number" ? d.y : robot.y, yaw: typeof d.yaw === "number" ? d.yaw : robot.yaw } }, updatedAt: Date.now() };
    }
    case "Event": {
      const d = decoded;
      if (typeof d.text !== "string") return state;
      const level = d.level === "warning" || d.level === "critical" ? d.level : "info";
      const event = { id: `cand-evt-${Date.now()}-${Math.random().toString(16).slice(2)}`, timestamp: Date.now(), level, text: d.text };
      return { ...state, events: [event, ...state.events].slice(0, 20), updatedAt: Date.now() };
    }
    default:
      return state;
  }
}

// --- Tests ---

const tests = [
  {
    name: "GameStatus",
    payload: { current_round: 1, total_rounds: 3, red_score: 100, blue_score: 50, current_stage: 4, stage_countdown_sec: 300, stage_elapsed_sec: 60, is_paused: false },
    verify: (before, after) => {
      if (after.match.phase !== "running") return `expected phase=running, got ${after.match.phase}`;
      if (after.match.remainingSeconds !== 300) return `expected remainingSeconds=300, got ${after.match.remainingSeconds}`;
      return null;
    },
  },
  {
    name: "GlobalUnitStatus",
    payload: {
      base_health: 1200, base_status: 2, base_shield: 100, outpost_health: 600, outpost_status: 1,
      enemy_base_health: 1500, enemy_base_status: 1, enemy_base_shield: 200, enemy_outpost_health: 700, enemy_outpost_status: 2,
      robot_health: [550, 400, 450, 380, 500, 300, 600], robot_bullets: [200, 150, 180, 160, 190, 100, 0],
      total_damage_ally: 5000, total_damage_enemy: 4000,
    },
    verify: (before, after) => {
      if (after.global.base.hp !== 1200) return `expected baseHp=1200, got ${after.global.base.hp}`;
      if (after.global.outpost.hp !== 600) return `expected outpostHp=600, got ${after.global.outpost.hp}`;
      return null;
    },
  },
  {
    name: "RobotPosition",
    payload: { x: 50, y: 50, z: 0, yaw: 90, robot_id: 1 },
    verify: (before, after) => {
      if (after.robots.hero.x !== 50) return `expected hero.x=50, got ${after.robots.hero.x}`;
      return null;
    },
  },
  {
    name: "RobotDynamicStatus",
    payload: {
      current_health: 550, current_heat: 30, last_projectile_fire_rate: 10,
      current_chassis_energy: 250, current_buffer_energy: 50, current_experience: 1000, experience_for_upgrade: 2000,
      total_projectiles_fired: 100, remaining_ammo: 50, is_out_of_combat: false, out_of_combat_countdown: 0,
      can_remote_heal: true, can_remote_ammo: false,
    },
    verify: (before, after) => {
      if (after.robots.hero.hp !== 550) return `expected hero.hp=550, got ${after.robots.hero.hp}`;
      if (after.robots.hero.ammo !== 50) return `expected hero.ammo=50, got ${after.robots.hero.ammo}`;
      return null;
    },
  },
  {
    name: "Event",
    payload: { event_id: 1, param: "1,101" },
    verify: (before, after) => {
      if (after.events.length !== 1) return `expected 1 event, got ${after.events.length}`;
      if (!after.events[0].text.includes("击杀")) return `expected event text to contain 击杀`;
      return null;
    },
  },
];

async function main() {
  console.log("=== Official-Candidate Binary Flow Integration Test ===\n");

  const root = new protobufjs.Root();
  await root.load(PROTO_PATH, { keepCase: true });
  console.log("[1] Loading proto file...\n  PASS: Proto file loaded\n");

  let allPassed = true;

  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    const fullName = `rmuc.official_candidate.${t.name}`;
    console.log(`[${i + 2}] Testing ${t.name}...`);

    const type = root.lookupType(fullName);
    if (!type) {
      console.error(`  FAIL: ${t.name} — type not found (${fullName})\n`);
      allPassed = false;
      continue;
    }

    try {
      const errMsg = type.verify(t.payload);
      if (errMsg) { console.error(`  FAIL: ${t.name} — verify: ${errMsg}\n`); allPassed = false; continue; }

      const message = type.create(t.payload);
      const encoded = type.encode(message).finish();
      const decoded = type.decode(encoded).toJSON();
      const normalized = normalize(t.name, decoded);
      if (!normalized) { console.error(`  FAIL: ${t.name} — normalizer returned null\n`); allPassed = false; continue; }

      const before = structuredClone(defaultGameState());
      const after = applyToState(before, t.name, normalized);
      const err = t.verify(before, after);
      if (err) { console.error(`  FAIL: ${t.name} — ${err}\n`); allPassed = false; continue; }

      console.log(`  PASS: ${t.name} — encoded ${encoded.length} bytes, decoded, normalized, applied to GameState\n`);
    } catch (err) {
      console.error(`  FAIL: ${t.name} — ${err.message}\n`);
      allPassed = false;
    }
  }

  console.log("=== Result ===");
  if (allPassed) {
    console.log("All binary flow tests passed.");
    process.exit(0);
  } else {
    console.error("Some tests FAILED.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
