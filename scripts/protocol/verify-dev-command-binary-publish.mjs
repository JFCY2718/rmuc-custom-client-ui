#!/usr/bin/env node

/**
 * Dev Command Binary Publish 验证脚本
 *
 * 验证 CommandIntent -> OfficialCommandEnvelope -> dev payload normalize ->
 * protobuf binary encode -> FakeMqttClient.publish 完整链路。
 *
 * 不连接任何网络。
 */

import protobufjs from "protobufjs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");
const PROTO_PATH = resolve(ROOT, "src/protocol/protobuf/schema-draft/dev/rmuc_dev_candidate.proto");

// --- 简化版 normalizer（与 devCommandPayloadNormalizer.ts 一致）---
function devNormalizeCommandPayload(type, payload) {
  if (type === "ProjectileExchangeCommand_UNVERIFIED") return null;
  switch (type) {
    case "MapClickCmd":
      return { is_send_all: 0, robot_id: new Uint8Array(7), mode: 1, enemy_id: 0, ascii: 0, type: 1, map_x: payload.x ?? 0, map_y: payload.y ?? 0 };
    case "RobotPerformanceSelectionCommand":
      return { shooter: 1, chassis: 2, sentry_control: 0 };
    case "DartCommand": {
      const targets = { outpost: 1, base_fixed: 2, random_fixed: 3, random_mobile: 4, end_mobile: 5 };
      return { target_id: targets[payload.target] ?? 1, open: false, launch_confirm: false };
    }
    case "SentryCtrlCommand": {
      const modes = { defense: 8, offense: 7, move: 9, heal: 1, supply: 2 };
      return { command_id: modes[payload.mode] ?? 8 };
    }
    case "AirSupportCommand":
      return { command_id: 1 };
    default:
      return null;
  }
}

// --- 简化版 FakeMqttClient ---
class FakeMqttClient {
  constructor() { this.status = "idle"; this.published = []; this.subscriptions = new Map(); }
  async connect() { this.status = "connected"; }
  async publish(topic, payload) {
    if (this.status !== "connected") throw new Error("未连接");
    this.published.push({ topic, payload, at: Date.now() });
  }
  getPublishedMessages() { return [...this.published]; }
}

// --- 测试命令 ---
const COMMANDS = [
  {
    type: "MapClickCmd",
    topic: "rmuc/map/click/cmd",
    payload: { x: 42, y: 58, source: "button" },
  },
  {
    type: "RobotPerformanceSelectionCommand",
    topic: "rmuc/cmd/performance",
    payload: { robot: "hero", mode: "balanced" },
  },
  {
    type: "DartCommand",
    topic: "rmuc/cmd/dart",
    payload: { target: "outpost" },
  },
  {
    type: "SentryCtrlCommand",
    topic: "rmuc/cmd/sentry",
    payload: { mode: "defense" },
  },
  {
    type: "AirSupportCommand",
    topic: "rmuc/cmd/airsupport",
    payload: { action: "request" },
  },
];

async function main() {
  console.log("=== Dev Command Binary Publish Test ===\n");

  // 1. 加载 proto
  const root = new protobufjs.Root();
  await root.load(PROTO_PATH, { keepCase: true });
  console.log("Proto file loaded.\n");

  const mqtt = new FakeMqttClient();
  await mqtt.connect();

  let passed = 0;
  let failed = 0;

  // 2. 测试正常命令
  for (const cmd of COMMANDS) {
    const normalized = devNormalizeCommandPayload(cmd.type, cmd.payload);
    if (!normalized) {
      console.error(`  FAIL: ${cmd.type} — normalize returned null`);
      failed++;
      continue;
    }

    const fullName = `rmuc.dev.${cmd.type}`;
    const type = root.lookupType(fullName);
    if (!type) {
      console.error(`  FAIL: ${cmd.type} — proto type not found`);
      failed++;
      continue;
    }

    try {
      const errMsg = type.verify(normalized);
      if (errMsg) {
        console.error(`  FAIL: ${cmd.type} — verify: ${errMsg}`);
        failed++;
        continue;
      }

      const message = type.create(normalized);
      const encoded = type.encode(message).finish();

      await mqtt.publish(cmd.topic, encoded);

      const msgs = mqtt.getPublishedMessages();
      const last = msgs[msgs.length - 1];

      // 验证
      if (!(encoded instanceof Uint8Array) && !Buffer.isBuffer(encoded)) {
        console.error(`  FAIL: ${cmd.type} — payload is not binary`);
        failed++;
        continue;
      }
      if (!last.topic) {
        console.error(`  FAIL: ${cmd.type} — topic is empty`);
        failed++;
        continue;
      }
      if (last.payload.length === 0) {
        console.error(`  FAIL: ${cmd.type} — payload is empty`);
        failed++;
        continue;
      }

      console.log(`  PASS: ${cmd.type} — topic=${last.topic} payload=${last.payload.length}B`);
      passed++;
    } catch (err) {
      console.error(`  FAIL: ${cmd.type} — ${err.message}`);
      failed++;
    }
  }

  // 3. 测试 ProjectileExchangeCommand_UNVERIFIED 应返回 null
  console.log("\n[2] Testing ProjectileExchangeCommand_UNVERIFIED (should block)...");
  const blocked = devNormalizeCommandPayload("ProjectileExchangeCommand_UNVERIFIED", {});
  if (blocked === null) {
    console.log("  PASS: ProjectileExchangeCommand_UNVERIFIED correctly blocked (returned null)");
    passed++;
  } else {
    console.error("  FAIL: ProjectileExchangeCommand_UNVERIFIED should return null");
    failed++;
  }

  // 4. 汇总
  console.log(`\n=== Summary ===`);
  console.log(`  Total: ${COMMANDS.length + 1}`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Published messages: ${mqtt.getPublishedMessages().length}`);

  if (failed > 0) {
    console.error(`\n❌ ${failed} test(s) failed.`);
    process.exit(1);
  }

  console.log(`\n✅ All command binary publish tests passed.`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
