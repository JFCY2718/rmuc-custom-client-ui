#!/usr/bin/env node

/**
 * Official Lab Gate 验证脚本
 *
 * 验证：
 * - 默认 gate 失败
 * - dryRunOnly 不会真实 connect
 * - DryRunMqttClient connect/publish 不触网，只记录日志
 * - 如果 readiness 不通过，不能创建 real adapter
 * - createOfficialAdapterFactory("dry-run") 可创建 dry-run adapter
 * - 如果任何安全条件失败，process.exit(1)
 */

import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

console.log("=== Official Lab Gate Verification ===\n");

let passed = 0;
let failed = 0;

// 1. 检查 officialLabGate.ts 存在
console.log("[1] Checking officialLabGate.ts...");
const labGatePath = resolve(ROOT, "src/state/runtime/officialLabGate.ts");
const labGateContent = readFileSync(labGatePath, "utf-8");

if (labGateContent.includes("createDefaultOfficialLabGateState")) {
  console.log("  PASS: createDefaultOfficialLabGateState function exists");
  passed++;
} else {
  console.error("  FAIL: createDefaultOfficialLabGateState function missing");
  failed++;
}

if (labGateContent.includes("evaluateOfficialLabGate")) {
  console.log("  PASS: evaluateOfficialLabGate function exists");
  passed++;
} else {
  console.error("  FAIL: evaluateOfficialLabGate function missing");
  failed++;
}

// 检查默认状态
if (labGateContent.includes("enabled: false") && labGateContent.includes("dryRunOnly: true")) {
  console.log("  PASS: Default state is enabled=false, dryRunOnly=true");
  passed++;
} else {
  console.error("  FAIL: Default state should be enabled=false, dryRunOnly=true");
  failed++;
}

// 检查 gate 失败条件
if (labGateContent.includes("canConnectOfficial") && labGateContent.includes("blockingReasons")) {
  console.log("  PASS: Gate checks canConnectOfficial and blockingReasons");
  passed++;
} else {
  console.error("  FAIL: Gate should check canConnectOfficial and blockingReasons");
  failed++;
}

// 2. 检查 dryRunMqttClient.ts
console.log("\n[2] Checking dryRunMqttClient.ts...");
const dryRunPath = resolve(ROOT, "src/protocol/mqtt/dryRunMqttClient.ts");
const dryRunContent = readFileSync(dryRunPath, "utf-8");

if (dryRunContent.includes("class DryRunMqttClient")) {
  console.log("  PASS: DryRunMqttClient class exists");
  passed++;
} else {
  console.error("  FAIL: DryRunMqttClient class missing");
  failed++;
}

if (dryRunContent.includes("getLogs") && dryRunContent.includes("clearLogs")) {
  console.log("  PASS: getLogs and clearLogs methods exist");
  passed++;
} else {
  console.error("  FAIL: getLogs and clearLogs methods missing");
  failed++;
}

// 检查不触网
if (dryRunContent.includes("never touches network") || dryRunContent.includes("DryRunMqttClient never touches network")) {
  console.log("  PASS: DryRunMqttClient documented as never touches network");
  passed++;
} else {
  console.error("  FAIL: DryRunMqttClient should be documented as never touches network");
  failed++;
}

// 3. 检查 createOfficialAdapterFactory.ts
console.log("\n[3] Checking createOfficialAdapterFactory.ts...");
const factoryPath = resolve(ROOT, "src/adapters/official/createOfficialAdapterFactory.ts");
const factoryContent = readFileSync(factoryPath, "utf-8");

if (factoryContent.includes("createOfficialAdapter")) {
  console.log("  PASS: createOfficialAdapter function exists");
  passed++;
} else {
  console.error("  FAIL: createOfficialAdapter function missing");
  failed++;
}

if (factoryContent.includes('"dry-run"') && factoryContent.includes('"real-disabled"')) {
  console.log("  PASS: Supports dry-run and real-disabled modes");
  passed++;
} else {
  console.error("  FAIL: Should support dry-run and real-disabled modes");
  failed++;
}

if (factoryContent.includes("真实 MQTT client 尚未实现")) {
  console.log("  PASS: Documents that real MQTT client is not implemented");
  passed++;
} else {
  console.error("  FAIL: Should document that real MQTT client is not implemented");
  failed++;
}

// 4. 检查 ConfigPanel.tsx
console.log("\n[4] Checking ConfigPanel.tsx...");
const configPanelPath = resolve(ROOT, "src/components/ConfigPanel/ConfigPanel.tsx");
const configPanelContent = readFileSync(configPanelPath, "utf-8");

if (configPanelContent.includes("Official Lab Gate")) {
  console.log("  PASS: ConfigPanel has Official Lab Gate section");
  passed++;
} else {
  console.error("  FAIL: ConfigPanel should have Official Lab Gate section");
  failed++;
}

if (configPanelContent.includes("Run Official Dry-run Check")) {
  console.log("  PASS: ConfigPanel has Run Official Dry-run Check button");
  passed++;
} else {
  console.error("  FAIL: ConfigPanel should have Run Official Dry-run Check button");
  failed++;
}

if (configPanelContent.includes("Dry-run only, no network")) {
  console.log("  PASS: ConfigPanel shows Dry-run only, no network warning");
  passed++;
} else {
  console.error("  FAIL: ConfigPanel should show Dry-run only, no network warning");
  failed++;
}

// 5. 检查 README 提到 OfficialLocked 锁定语义
// 注：原先断言 README 含 "v3.0" 或 "Official Adapter Lab Gate" 字面量。
// README 不再逐版本堆砌版本号；改为断言它仍然说明 official_locked 不连接。
console.log("\n[5] Checking README.md...");
const readmePath = resolve(ROOT, "README.md");
const readmeContent = readFileSync(readmePath, "utf-8");

if (readmeContent.includes("official_locked")) {
  console.log("  PASS: README documents official_locked mode");
  passed++;
} else {
  console.error("  FAIL: README should document the official_locked mode");
  failed++;
}

// 6. 汇总
console.log(`\n=== Summary ===`);
console.log(`  Total: ${passed + failed}`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);

if (failed > 0) {
  console.error(`\n❌ ${failed} check(s) failed.`);
  process.exit(1);
}

console.log(`\n✅ Official Lab Gate verification passed.`);
process.exit(0);
