#!/usr/bin/env node

/**
 * Dev Official Binary Flow 集成测试
 *
 * 验证 protobuf encode -> decode -> normalize -> mapper 完整流程。
 * 使用 protobufjs 直接加载 proto 文件，模拟 FakeMqttClient 注入流程。
 *
 * 不连接任何网络。
 */

import protobufjs from "protobufjs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");
const PROTO_PATH = resolve(
  ROOT,
  "src/protocol/protobuf/schema-draft/dev/rmuc_dev_candidate.proto"
);

// Stage 枚举 -> MatchPhase 映射（与 createDevOfficialAdapter 一致）
const STAGE_MAP = {
  0: "preparing",
  1: "self_check",
  2: "self_check",
  3: "countdown",
  4: "running",
  5: "finished",
};

// Robot ID 映射
const ROBOT_ID_MAP = {
  1: "hero",
  2: "engineer",
  3: "infantry1",
  4: "infantry2",
  5: "infantry3",
  7: "sentry",
  6: "aerial",
};

/**
 * 模拟 normalizeDevProtoOutput（与 createDevOfficialAdapter 中的逻辑一致）
 */
function normalizeDevProtoOutput(messageName, decoded) {
  if (typeof decoded !== "object" || decoded === null) return decoded;

  switch (messageName) {
    case "GameStatus":
      return {
        phase: STAGE_MAP[decoded.current_stage] ?? "preparing",
        remainingSeconds: decoded.stage_countdown_sec ?? 0,
        economy: 0,
      };
    case "GlobalUnitStatus":
      return {
        teamSide: "red",
        economy: 0,
        baseHp: decoded.base_health ?? 0,
        baseMaxHp: 1500,
        outpostHp: decoded.outpost_health ?? 0,
        outpostMaxHp: 750,
        aerialStatus: "unavailable",
        remainingFlightSeconds: 0,
        supportCount: 0,
        maxSupportCount: 0,
      };
    case "RobotPosition":
      return {
        robotId: ROBOT_ID_MAP[decoded.robot_id] ?? "hero",
        x: decoded.x ?? 0,
        y: decoded.y ?? 0,
        yaw: decoded.yaw ?? 0,
      };
    case "RobotDynamicStatus":
      return {
        robotId: "hero",
        hp: decoded.current_health ?? 0,
        maxHp: 500,
        heat: decoded.current_heat ?? 0,
        heatLimit: 120,
        energy: decoded.current_chassis_energy ?? 0,
        ammo: decoded.remaining_ammo ?? 0,
        online: true,
      };
    case "Event":
      return {
        level: "info",
        text: `[Proto Event] id=${decoded.event_id} param=${decoded.param ?? ""}`,
      };
    default:
      return decoded;
  }
}

/**
 * 模拟 officialMessageMapper 的 applyGameStatus
 */
function applyGameStatus(current, decoded) {
  if (typeof decoded !== "object" || decoded === null) return current;
  const VALID_PHASES = new Set(["preparing", "self_check", "countdown", "running", "finished"]);
  return {
    ...current,
    match: {
      ...current.match,
      ...(VALID_PHASES.has(decoded.phase) ? { phase: decoded.phase } : {}),
      ...(typeof decoded.remainingSeconds === "number" ? { remainingSeconds: decoded.remainingSeconds } : {}),
      ...(typeof decoded.economy === "number" ? { economy: decoded.economy } : {}),
    },
  };
}

/**
 * 模拟 officialMessageMapper 的 applyGlobalUnitStatus
 */
function applyGlobalUnitStatus(current, decoded) {
  if (typeof decoded !== "object" || decoded === null) return current;
  const economy = typeof decoded.economy === "number" ? decoded.economy : current.global.economy;
  const baseHp = typeof decoded.baseHp === "number" ? decoded.baseHp : current.global.base.hp;
  const outpostHp = typeof decoded.outpostHp === "number" ? decoded.outpostHp : current.global.outpost.hp;
  return {
    ...current,
    match: { ...current.match, economy },
    global: {
      ...current.global,
      base: { ...current.global.base, hp: baseHp },
      outpost: { ...current.global.outpost, hp: outpostHp },
      economy,
    },
  };
}

/**
 * 模拟 officialMessageMapper 的 applyRobotPosition
 */
function applyRobotPosition(current, decoded) {
  if (typeof decoded !== "object" || decoded === null) return current;
  const robotId = decoded.robotId;
  if (!robotId || !current.robots[robotId]) return current;
  return {
    ...current,
    robots: {
      ...current.robots,
      [robotId]: {
        ...current.robots[robotId],
        ...(typeof decoded.x === "number" ? { x: decoded.x } : {}),
        ...(typeof decoded.y === "number" ? { y: decoded.y } : {}),
        ...(typeof decoded.yaw === "number" ? { yaw: decoded.yaw } : {}),
      },
    },
  };
}

/**
 * 模拟 officialMessageMapper 的 applyRobotDynamicStatus
 */
function applyRobotDynamicStatus(current, decoded) {
  if (typeof decoded !== "object" || decoded === null) return current;
  const robotId = decoded.robotId;
  if (!robotId || !current.robots[robotId]) return current;
  return {
    ...current,
    robots: {
      ...current.robots,
      [robotId]: {
        ...current.robots[robotId],
        ...(typeof decoded.hp === "number" ? { hp: decoded.hp } : {}),
        ...(typeof decoded.heat === "number" ? { heat: decoded.heat } : {}),
        ...(typeof decoded.online === "boolean" ? { online: decoded.online } : {}),
      },
    },
  };
}

/**
 * 模拟 officialMessageMapper 的 applyEvent
 */
function applyEvent(current, decoded) {
  if (typeof decoded !== "object" || decoded === null || typeof decoded.text !== "string") return current;
  const event = {
    id: `test-evt-${Date.now()}`,
    timestamp: Date.now(),
    level: "info",
    text: decoded.text,
  };
  return { ...current, events: [event, ...current.events].slice(0, 20) };
}

// 默认 GameState
function defaultGameState() {
  return {
    match: { phase: "preparing", remainingSeconds: 0, economy: 0, redBaseHp: 0, blueBaseHp: 0, redOutpostHp: 0, blueOutpostHp: 0 },
    global: {
      teamSide: "unknown",
      base: { hp: 1500, maxHp: 1500, shieldHp: 0, status: "unknown" },
      outpost: { hp: 750, maxHp: 750, status: "unknown" },
      aerial: { available: false, remainingFlightSeconds: 0, supportCount: 0, maxSupportCount: 0, status: "unknown" },
      economy: 0, updatedAt: 0,
    },
    robots: {
      hero: { id: "hero", hp: 0, maxHp: 500, heat: 0, x: 0, y: 0, yaw: 0, online: false, energy: 0, ammo: 0, heatLimit: 120, level: 1, chassisPower: 0, chassisEnergy: 0, projectileAllowance: 0, alive: false, connected: false, buffs: [], name: "hero" },
    },
    events: [],
    link: { mqtt: "offline", video: "offline" },
    updatedAt: 0,
  };
}

async function main() {
  console.log("=== Dev Official Binary Flow Integration Test ===\n");

  // 1. 加载 proto
  console.log("[1] Loading proto file...");
  const root = new protobufjs.Root();
  await root.load(PROTO_PATH, { keepCase: true });
  console.log("  PASS: Proto file loaded\n");

  let allPassed = true;
  let state = defaultGameState();

  // 测试用例：消息名 -> { payload, 验证函数 }
  const tests = [
    {
      name: "GameStatus",
      topic: "rmuc/game/status",
      payload: {
        current_round: 1, total_rounds: 3, red_score: 100, blue_score: 50,
        current_stage: 4, stage_countdown_sec: 180, stage_elapsed_sec: 60, is_paused: false,
      },
      verify: (before, after) => {
        if (after.match.phase !== "running") return `phase expected "running", got "${after.match.phase}"`;
        if (after.match.remainingSeconds !== 180) return `remainingSeconds expected 180, got ${after.match.remainingSeconds}`;
        return null;
      },
    },
    {
      name: "GlobalUnitStatus",
      topic: "rmuc/global/status",
      payload: {
        base_health: 1200, base_status: 2, base_shield: 100,
        outpost_health: 600, outpost_status: 1,
        enemy_base_health: 1500, enemy_base_status: 1, enemy_base_shield: 200,
        enemy_outpost_health: 700, enemy_outpost_status: 2,
        robot_health: [550, 400, 450, 380, 500, 300, 600],
        robot_bullets: [200, 150, 180, 160, 190, 100, 0],
        total_damage_ally: 5000, total_damage_enemy: 4000,
      },
      verify: (before, after) => {
        if (after.global.economy !== 0) return `global.economy expected 0, got ${after.global.economy}`;
        if (after.global.base.hp !== 1200) return `base.hp expected 1200, got ${after.global.base.hp}`;
        if (after.global.outpost.hp !== 600) return `outpost.hp expected 600, got ${after.global.outpost.hp}`;
        return null;
      },
    },
    {
      name: "RobotPosition",
      topic: "rmuc/robot/position",
      payload: { x: 25.5, y: 30.3, z: 0, yaw: 45.0, robot_id: 1 },
      verify: (before, after) => {
        const hero = after.robots.hero;
        if (!hero) return "hero robot not found";
        if (Math.abs(hero.x - 25.5) > 0.1) return `hero.x expected ~25.5, got ${hero.x}`;
        if (Math.abs(hero.y - 30.3) > 0.1) return `hero.y expected ~30.3, got ${hero.y}`;
        if (Math.abs(hero.yaw - 45.0) > 0.1) return `hero.yaw expected ~45, got ${hero.yaw}`;
        return null;
      },
    },
    {
      name: "RobotDynamicStatus",
      topic: "rmuc/robot/dynamic",
      payload: {
        current_health: 450, current_heat: 42.5, last_projectile_fire_rate: 8,
        current_chassis_energy: 200, current_buffer_energy: 30,
        current_experience: 500, experience_for_upgrade: 1000,
        total_projectiles_fired: 50, remaining_ammo: 300,
        is_out_of_combat: false, out_of_combat_countdown: 0,
        can_remote_heal: true, can_remote_ammo: false,
      },
      verify: (before, after) => {
        const hero = after.robots.hero;
        if (!hero) return "hero robot not found";
        if (hero.hp !== 450) return `hero.hp expected 450, got ${hero.hp}`;
        if (Math.abs(hero.heat - 42.5) > 0.1) return `hero.heat expected ~42.5, got ${hero.heat}`;
        return null;
      },
    },
    {
      name: "Event",
      topic: "rmuc/event",
      payload: { event_id: 1, param: "1,101" },
      verify: (before, after) => {
        if (after.events.length <= before.events.length) return `events count did not increase (before=${before.events.length}, after=${after.events.length})`;
        const latest = after.events[0];
        if (!latest.text.includes("Proto Event")) return `event text missing "Proto Event": "${latest.text}"`;
        return null;
      },
    },
  ];

  for (const test of tests) {
    console.log(`[2] Testing ${test.name}...`);
    const fullName = `rmuc.dev.${test.name}`;
    const type = root.lookupType(fullName);

    if (!type) {
      console.error(`  FAIL: ${test.name} — type not found`);
      allPassed = false;
      continue;
    }

    try {
      // Encode
      const errMsg = type.verify(test.payload);
      if (errMsg) {
        console.error(`  FAIL: ${test.name} — verify error: ${errMsg}`);
        allPassed = false;
        continue;
      }
      const message = type.create(test.payload);
      const encoded = type.encode(message).finish();

      // Decode
      const decoded = type.decode(encoded).toJSON();

      // Normalize (模拟 adapter 中的 normalizeDevProtoOutput)
      const normalized = normalizeDevProtoOutput(test.name, decoded);

      // Apply mapper
      const beforeState = structuredClone(state);
      switch (test.name) {
        case "GameStatus":
          state = applyGameStatus(state, normalized);
          break;
        case "GlobalUnitStatus":
          state = applyGlobalUnitStatus(state, normalized);
          break;
        case "RobotPosition":
          state = applyRobotPosition(state, normalized);
          break;
        case "RobotDynamicStatus":
          state = applyRobotDynamicStatus(state, normalized);
          break;
        case "Event":
          state = applyEvent(state, normalized);
          break;
      }

      // Verify
      const error = test.verify(beforeState, state);
      if (error) {
        console.error(`  FAIL: ${test.name} — ${error}`);
        allPassed = false;
      } else {
        console.log(`  PASS: ${test.name} — encoded ${encoded.length} bytes, decoded, normalized, applied to GameState`);
      }
    } catch (err) {
      console.error(`  FAIL: ${test.name} — ${err.message}`);
      allPassed = false;
    }
  }

  // 最终状态摘要
  console.log("\n[3] Final GameState snapshot:");
  console.log(`  match.phase: ${state.match.phase}`);
  console.log(`  match.remainingSeconds: ${state.match.remainingSeconds}`);
  console.log(`  global.base.hp: ${state.global.base.hp}`);
  console.log(`  global.outpost.hp: ${state.global.outpost.hp}`);
  console.log(`  hero.hp: ${state.robots.hero.hp}`);
  console.log(`  hero.x: ${state.robots.hero.x}`);
  console.log(`  events: ${state.events.length}`);

  console.log("\n=== Result ===");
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
