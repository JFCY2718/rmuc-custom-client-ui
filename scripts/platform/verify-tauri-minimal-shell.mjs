#!/usr/bin/env node

/**
 * Tauri Minimal Shell 验证脚本
 *
 * 验证：
 * - src-tauri/ 存在
 * - Cargo.toml 存在
 * - main.rs 存在
 * - tauri.conf.* 存在
 * - capabilities/default.json 存在
 * - package.json 包含 tauri 脚本
 * - 如果 src-tauri 缺失，失败
 * - 如果 Rust/Cargo 不存在，只 warning，不失败
 * - 输出 PASS/FAIL
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

console.log("=== Tauri Minimal Shell Verification ===\n");

let passed = 0;
let failed = 0;
let warnings = 0;

// 1. 检查 src-tauri/
console.log("[1] Checking src-tauri/...");
const srcTauriPath = resolve(ROOT, "src-tauri");
if (existsSync(srcTauriPath)) {
  console.log("  PASS: src-tauri/ exists");
  passed++;
} else {
  console.error("  FAIL: src-tauri/ missing");
  failed++;
}

// 2. 检查 Cargo.toml
console.log("\n[2] Checking Cargo.toml...");
const cargoTomlPath = resolve(ROOT, "src-tauri/Cargo.toml");
if (existsSync(cargoTomlPath)) {
  console.log("  PASS: Cargo.toml exists");
  passed++;
} else {
  console.error("  FAIL: Cargo.toml missing");
  failed++;
}

// 3. 检查 main.rs
console.log("\n[3] Checking main.rs...");
const mainRsPath = resolve(ROOT, "src-tauri/src/main.rs");
if (existsSync(mainRsPath)) {
  console.log("  PASS: main.rs exists");
  passed++;
} else {
  console.error("  FAIL: main.rs missing");
  failed++;
}

// 4. 检查 lib.rs
console.log("\n[4] Checking lib.rs...");
const libRsPath = resolve(ROOT, "src-tauri/src/lib.rs");
if (existsSync(libRsPath)) {
  console.log("  PASS: lib.rs exists");
  passed++;
} else {
  console.error("  FAIL: lib.rs missing");
  failed++;
}

// 5. 检查 tauri.conf.*
console.log("\n[5] Checking tauri.conf.*...");
const tauriConfPath = resolve(ROOT, "src-tauri/tauri.conf.json");
const tauriConf5Path = resolve(ROOT, "src-tauri/tauri.conf.json5");
if (existsSync(tauriConfPath) || existsSync(tauriConf5Path)) {
  console.log("  PASS: tauri.conf.* exists");
  passed++;
} else {
  console.error("  FAIL: tauri.conf.* missing");
  failed++;
}

// 6. 检查 capabilities
console.log("\n[6] Checking capabilities...");
const capabilitiesPath = resolve(ROOT, "src-tauri/capabilities/default.json");
if (existsSync(capabilitiesPath)) {
  console.log("  PASS: capabilities/default.json exists");
  passed++;
} else {
  console.error("  FAIL: capabilities/default.json missing");
  failed++;
}

// 7. 检查 package.json 脚本
console.log("\n[7] Checking package.json scripts...");
const packagePath = resolve(ROOT, "package.json");
const packageContent = readFileSync(packagePath, "utf-8");

const hasTauriDev = packageContent.includes('"tauri:dev"');
const hasTauriBuild = packageContent.includes('"tauri:build"');

if (hasTauriDev) {
  console.log("  PASS: tauri:dev script exists");
  passed++;
} else {
  console.error("  FAIL: tauri:dev script missing");
  failed++;
}

if (hasTauriBuild) {
  console.log("  PASS: tauri:build script exists");
  passed++;
} else {
  console.error("  FAIL: tauri:build script missing");
  failed++;
}

// 8. 检查 @tauri-apps/api 依赖
console.log("\n[8] Checking @tauri-apps/api dependency...");
const hasTauriApi = packageContent.includes("@tauri-apps/api");
if (hasTauriApi) {
  console.log("  PASS: @tauri-apps/api dependency exists");
  passed++;
} else {
  console.error("  FAIL: @tauri-apps/api dependency missing");
  failed++;
}

// 9. 检查 @tauri-apps/cli 依赖
console.log("\n[9] Checking @tauri-apps/cli dependency...");
const hasTauriCli = packageContent.includes("@tauri-apps/cli");
if (hasTauriCli) {
  console.log("  PASS: @tauri-apps/cli dependency exists");
  passed++;
} else {
  console.error("  FAIL: @tauri-apps/cli dependency missing");
  failed++;
}

// 10. 检查 Rust/Cargo（warning only）
console.log("\n[10] Checking Rust/Cargo...");
try {
  execSync("rustc --version", { stdio: "pipe" });
  console.log("  INFO: Rust is installed");
} catch {
  console.warn("  WARNING: Rust is not installed (required for tauri:dev/tauri:build)");
  warnings++;
}

try {
  execSync("cargo --version", { stdio: "pipe" });
  console.log("  INFO: Cargo is installed");
} catch {
  console.warn("  WARNING: Cargo is not installed (required for tauri:dev/tauri:build)");
  warnings++;
}

// 11. 检查 Rust commands 存在（lib.rs 或 commands.rs）
console.log("\n[11] Checking Rust commands...");
const libRsContent = readFileSync(libRsPath, "utf-8");
const cmdRsPath = resolve(ROOT, "src-tauri/src/commands.rs");
const cmdRsContent = existsSync(cmdRsPath) ? readFileSync(cmdRsPath, "utf-8") : "";
const allRustContent = libRsContent + "\n" + cmdRsContent;
const hasBridgePing = allRustContent.includes("tauri_bridge_ping");
const hasNetworkPlan = allRustContent.includes("get_bridge_network_plan");

if (hasBridgePing) {
  console.log("  PASS: tauri_bridge_ping command exists");
  passed++;
} else {
  console.error("  FAIL: tauri_bridge_ping command missing");
  failed++;
}

if (hasNetworkPlan) {
  console.log("  PASS: get_bridge_network_plan command exists");
  passed++;
} else {
  console.error("  FAIL: get_bridge_network_plan command missing");
  failed++;
}

// 12. 汇总
console.log(`\n=== Summary ===`);
console.log(`  Total: ${passed + failed}`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);
console.log(`  Warnings: ${warnings}`);

if (failed > 0) {
  console.error(`\n❌ ${failed} check(s) failed.`);
  process.exit(1);
}

console.log(`\n✅ Tauri minimal shell verification passed.`);
process.exit(0);
