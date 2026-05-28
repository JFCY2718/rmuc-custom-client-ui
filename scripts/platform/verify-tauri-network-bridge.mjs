#!/usr/bin/env node

/**
 * Tauri Network Bridge 验证脚本
 *
 * 验证：
 * - src-tauri/src/lib.rs 包含所有 dry-run commands
 * - tauriBridgeClient.ts 包含对应方法
 * - networkBridgeTypes.ts 存在
 * - capabilities/default.json 存在
 * - 不要求 Rust 编译成功
 * - 输出 PASS/FAIL
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

console.log("=== Tauri Network Bridge Verification ===\n");

let passed = 0;
let failed = 0;

// 1. 检查 lib.rs 和 commands.rs 中的 commands
console.log("[1] Checking src-tauri/src/lib.rs and commands.rs...");
const libRsPath = resolve(ROOT, "src-tauri/src/lib.rs");
const libRsContent = readFileSync(libRsPath, "utf-8");
const cmdRsPath = resolve(ROOT, "src-tauri/src/commands.rs");
const cmdRsContent = existsSync(cmdRsPath) ? readFileSync(cmdRsPath, "utf-8") : "";
const allRustContent = libRsContent + "\n" + cmdRsContent;

const requiredCommands = [
  "get_network_bridge_status",
  "dry_run_mqtt_tcp_plan",
  "dry_run_udp_video_plan",
  "dry_run_hevc_decode_plan",
  "dry_run_bridge_event_plan",
];

for (const cmd of requiredCommands) {
  if (allRustContent.includes(cmd)) {
    console.log(`  PASS: ${cmd} exists`);
    passed++;
  } else {
    console.error(`  FAIL: ${cmd} missing`);
    failed++;
  }
}

// 2. 检查 tauriBridgeClient.ts 中的方法
console.log("\n[2] Checking tauriBridgeClient.ts...");
const clientPath = resolve(ROOT, "src/platform/tauri/tauriBridgeClient.ts");
const clientContent = readFileSync(clientPath, "utf-8");

const requiredMethods = [
  "getNetworkBridgeStatus",
  "dryRunMqttTcpPlan",
  "dryRunUdpVideoPlan",
  "dryRunHevcDecodePlan",
  "dryRunBridgeEventPlan",
];

for (const method of requiredMethods) {
  if (clientContent.includes(method)) {
    console.log(`  PASS: ${method} exists`);
    passed++;
  } else {
    console.error(`  FAIL: ${method} missing`);
    failed++;
  }
}

// 3. 检查 networkBridgeTypes.ts
console.log("\n[3] Checking networkBridgeTypes.ts...");
const typesPath = resolve(ROOT, "src/platform/tauri/networkBridgeTypes.ts");
if (existsSync(typesPath)) {
  console.log("  PASS: networkBridgeTypes.ts exists");
  passed++;
} else {
  console.error("  FAIL: networkBridgeTypes.ts missing");
  failed++;
}

// 4. 检查 capabilities/default.json
console.log("\n[4] Checking capabilities/default.json...");
const capabilitiesPath = resolve(ROOT, "src-tauri/capabilities/default.json");
if (existsSync(capabilitiesPath)) {
  console.log("  PASS: capabilities/default.json exists");
  passed++;
} else {
  console.error("  FAIL: capabilities/default.json missing");
  failed++;
}

// 5. 检查 dry_run 标记（lib.rs 或 commands.rs）
console.log("\n[5] Checking dry_run markers in Rust source...");
if (allRustContent.includes("dry_run_only: true")) {
  console.log("  PASS: dry_run_only: true exists");
  passed++;
} else {
  console.error("  FAIL: dry_run_only: true missing");
  failed++;
}

if (allRustContent.includes("no_network: true")) {
  console.log("  PASS: no_network: true exists");
  passed++;
} else {
  console.error("  FAIL: no_network: true missing");
  failed++;
}

// 6. 检查端口号（lib.rs 或 commands.rs）
console.log("\n[6] Checking planned ports in Rust source...");
if (allRustContent.includes("planned_port: 3333")) {
  console.log("  PASS: MQTT TCP port 3333 planned");
  passed++;
} else {
  console.error("  FAIL: MQTT TCP port 3333 not planned");
  failed++;
}

if (allRustContent.includes("planned_port: 3334")) {
  console.log("  PASS: UDP video port 3334 planned");
  passed++;
} else {
  console.error("  FAIL: UDP video port 3334 not planned");
  failed++;
}

// 7. 汇总
console.log(`\n=== Summary ===`);
console.log(`  Total: ${passed + failed}`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);

if (failed > 0) {
  console.error(`\n❌ ${failed} check(s) failed.`);
  process.exit(1);
}

console.log(`\n✅ Tauri network bridge verification passed.`);
process.exit(0);
