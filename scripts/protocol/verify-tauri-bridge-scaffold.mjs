#!/usr/bin/env node

/**
 * Tauri Bridge Scaffold 验证脚本
 *
 * 验证：
 * - src/platform/tauri/tauriBridgeStatus.ts 存在
 * - src/platform/tauri/tauriBridgeClient.ts 存在
 * - 检查是否存在 src-tauri/
 * - 检查 package.json 中是否安装 @tauri-apps/api
 * - 当前允许 src-tauri 不存在，不失败
 * - 如果 scaffold 文件不存在，失败
 * - 输出 PASS/FAIL
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

console.log("=== Tauri Bridge Scaffold Verification ===\n");

let passed = 0;
let failed = 0;

// 1. 检查 tauriBridgeStatus.ts
console.log("[1] Checking tauriBridgeStatus.ts...");
const statusPath = resolve(ROOT, "src/platform/tauri/tauriBridgeStatus.ts");
if (existsSync(statusPath)) {
  console.log("  PASS: tauriBridgeStatus.ts exists");
  passed++;
} else {
  console.error("  FAIL: tauriBridgeStatus.ts missing");
  failed++;
}

// 2. 检查 tauriBridgeClient.ts
console.log("\n[2] Checking tauriBridgeClient.ts...");
const clientPath = resolve(ROOT, "src/platform/tauri/tauriBridgeClient.ts");
if (existsSync(clientPath)) {
  console.log("  PASS: tauriBridgeClient.ts exists");
  passed++;
} else {
  console.error("  FAIL: tauriBridgeClient.ts missing");
  failed++;
}

// 3. 检查 src-tauri/
console.log("\n[3] Checking src-tauri/...");
const srcTauriPath = resolve(ROOT, "src-tauri");
const hasSrcTauri = existsSync(srcTauriPath);
console.log(`  INFO: hasSrcTauri = ${hasSrcTauri}`);
// 当前允许 src-tauri 不存在，不失败

// 4. 检查 package.json 中是否安装 @tauri-apps/api
console.log("\n[4] Checking package.json for @tauri-apps/api...");
const packagePath = resolve(ROOT, "package.json");
const packageContent = readFileSync(packagePath, "utf-8");
const hasTauriApiDependency = packageContent.includes("@tauri-apps");
console.log(`  INFO: hasTauriApiDependency = ${hasTauriApiDependency}`);
// 当前允许 @tauri-apps/api 不存在，不失败

// 5. 检查 ConfigPanel.tsx
console.log("\n[5] Checking ConfigPanel.tsx...");
const configPanelPath = resolve(ROOT, "src/components/ConfigPanel/ConfigPanel.tsx");
const configPanelContent = readFileSync(configPanelPath, "utf-8");

if (configPanelContent.includes("Tauri Bridge") || configPanelContent.includes("tauriBridgeStatus")) {
  console.log("  PASS: ConfigPanel has Tauri Bridge section");
  passed++;
} else {
  console.error("  FAIL: ConfigPanel should have Tauri Bridge section");
  failed++;
}

// 6. 检查文档
console.log("\n[6] Checking documentation...");
const docPath = resolve(ROOT, "docs/platform/V3_2_TAURI_BRIDGE_FEASIBILITY.md");
if (existsSync(docPath)) {
  console.log("  PASS: V3_2_TAURI_BRIDGE_FEASIBILITY.md exists");
  passed++;
} else {
  console.error("  FAIL: V3_2_TAURI_BRIDGE_FEASIBILITY.md missing");
  failed++;
}

// 7. 输出评估
console.log("\n=== Evaluation ===");
console.log(`  hasSrcTauri: ${hasSrcTauri}`);
console.log(`  hasTauriApiDependency: ${hasTauriApiDependency}`);
console.log(`  scaffoldExists: ${existsSync(statusPath) && existsSync(clientPath)}`);

// 8. 汇总
console.log(`\n=== Summary ===`);
console.log(`  Total: ${passed + failed}`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);

if (failed > 0) {
  console.error(`\n❌ ${failed} check(s) failed.`);
  process.exit(1);
}

console.log(`\n✅ Tauri bridge scaffold verification passed.`);
process.exit(0);
