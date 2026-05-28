#!/usr/bin/env node

/**
 * Dev ProtoBuf Codec smoke test
 *
 * Loads rmuc_dev_candidate.proto via protobufjs, encodes/decodes
 * a minimal payload for each required message, and reports PASS/FAIL.
 *
 * Does NOT connect to any network.
 */

import protobufjs from "protobufjs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");
const PROTO_PATH = resolve(
  ROOT,
  "src/protocol/protobuf/schema-draft/dev/rmuc_dev_candidate.proto"
);

const TEST_MESSAGES = [
  {
    name: "GameStatus",
    payload: {
      current_round: 1,
      total_rounds: 3,
      red_score: 100,
      blue_score: 50,
      current_stage: 4,
      stage_countdown_sec: 120,
      stage_elapsed_sec: 60,
      is_paused: false,
    },
  },
  {
    name: "GlobalUnitStatus",
    payload: {
      base_health: 3000,
      base_status: 2,
      base_shield: 500,
      outpost_health: 1000,
      outpost_status: 1,
      enemy_base_health: 3000,
      enemy_base_status: 1,
      enemy_base_shield: 500,
      enemy_outpost_health: 800,
      enemy_outpost_status: 2,
      robot_health: [2000, 1500, 1800, 1600, 1000],
      robot_bullets: [500, 300, 400, 350, 200],
      total_damage_ally: 5000,
      total_damage_enemy: 4000,
    },
  },
  {
    name: "RobotDynamicStatus",
    payload: {
      current_health: 2000,
      current_heat: 30.5,
      last_projectile_fire_rate: 10.0,
      current_chassis_energy: 100,
      current_buffer_energy: 50,
      current_experience: 1000,
      experience_for_upgrade: 2000,
      total_projectiles_fired: 100,
      remaining_ammo: 400,
      is_out_of_combat: false,
      out_of_combat_countdown: 0,
      can_remote_heal: true,
      can_remote_ammo: false,
    },
  },
  {
    name: "RobotPosition",
    payload: { x: 10.5, y: 20.3, z: 0.0, yaw: 90.0, robot_id: 1 },
  },
  {
    name: "Event",
    payload: { event_id: 1, param: "1,101" },
  },
  {
    name: "MapClickCmd",
    payload: {
      is_send_all: 1,
      robot_id: new Uint8Array([1, 2, 3, 4, 5, 6, 7]),
      mode: 1,
      enemy_id: 0,
      ascii: 0,
      type: 1,
      map_x: 100.0,
      map_y: 200.0,
    },
  },
  {
    name: "DartCommand",
    payload: { target_id: 1, open: true, launch_confirm: false },
  },
  {
    name: "SentryCtrlCommand",
    payload: { command_id: 7 },
  },
  {
    name: "AirSupportCommand",
    payload: { command_id: 1 },
  },
];

async function main() {
  console.log("=== Dev ProtoBuf Codec Smoke Test ===\n");
  console.log(`Proto file: ${PROTO_PATH}\n`);

  const root = new protobufjs.Root();
  await root.load(PROTO_PATH, { keepCase: true });
  console.log("Proto file loaded successfully.\n");

  let allPassed = true;

  for (const { name, payload } of TEST_MESSAGES) {
    const fullName = `rmuc.dev.${name}`;
    const type = root.lookupType(fullName);

    if (!type) {
      console.error(`FAIL: ${name} — type not found (${fullName})`);
      allPassed = false;
      continue;
    }

    try {
      // Verify
      const errMsg = type.verify(payload);
      if (errMsg) {
        console.error(`FAIL: ${name} — verify error: ${errMsg}`);
        allPassed = false;
        continue;
      }

      // Encode
      const message = type.create(payload);
      const encoded = type.encode(message).finish();

      // Decode
      const decoded = type.decode(encoded);
      const decodedObj = decoded.toJSON();

      // Check key fields
      if (name === "GameStatus" && decodedObj.current_round !== 1) {
        console.error(`FAIL: ${name} — decoded currentRound mismatch`);
        allPassed = false;
        continue;
      }

      console.log(
        `PASS: ${name} — encoded ${encoded.length} bytes, decoded OK`
      );
    } catch (err) {
      console.error(`FAIL: ${name} — ${err.message}`);
      allPassed = false;
    }
  }

  console.log("\n=== Result ===");
  if (allPassed) {
    console.log("All messages passed encode/decode smoke test.");
    process.exit(0);
  } else {
    console.error("Some messages FAILED.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
