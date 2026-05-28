/**
 * tauri-actual-build-qc.mjs
 *
 * Tauri 实际构建验证 QC 脚本。
 * 不依赖第三方库，不执行 sudo，不连接网络。
 *
 * 检查 Tauri 实际构建的前置条件。
 * Rust/Cargo/WebKitGTK 缺失只 WARNING，不 FAIL。
 */

import { existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "../..");

let passed = 0;
let failed = 0;
let warnings = 0;

function check(name, condition) {
  if (condition) {
    console.log(`  PASS: ${name}`);
    passed++;
  } else {
    console.log(`  FAIL: ${name}`);
    failed++;
  }
}

function warn(name, message) {
  console.log(`  WARNING: ${name} — ${message}`);
  warnings++;
}

function tryExec(cmd) {
  try {
    return execSync(cmd, { encoding: "utf-8", timeout: 5000 }).trim();
  } catch {
    return null;
  }
}

console.log("=== Tauri Actual Build QC ===\n");

// 1. Rust / Cargo
console.log("[Rust Toolchain]");
const rustcVersion = tryExec("rustc --version");
if (rustcVersion) {
  console.log(`  INFO: rustc = ${rustcVersion}`);
  check("rustc available", true);
} else {
  warn("rustc", "Rust compiler not installed");
}

const cargoVersion = tryExec("cargo --version");
if (cargoVersion) {
  console.log(`  INFO: cargo = ${cargoVersion}`);
  check("cargo available", true);
} else {
  warn("cargo", "Cargo not installed");
}

// 2. 系统依赖
console.log("\n[System Dependencies]");
const pkgConfigVersion = tryExec("pkg-config --version");
if (pkgConfigVersion) {
  check("pkg-config available", true);
} else {
  warn("pkg-config", "pkg-config not installed");
}

const webkitVersion = tryExec("pkg-config --modversion webkit2gtk-4.1");
if (webkitVersion) {
  console.log(`  INFO: webkit2gtk-4.1 = ${webkitVersion}`);
  check("webkit2gtk-4.1 available", true);
} else {
  warn("webkit2gtk-4.1", "WebKitGTK not installed");
}

const jscVersion = tryExec("pkg-config --modversion javascriptcoregtk-4.1");
if (jscVersion) {
  console.log(`  INFO: javascriptcoregtk-4.1 = ${jscVersion}`);
  check("javascriptcoregtk-4.1 available", true);
} else {
  warn("javascriptcoregtk-4.1", "JavaScriptCoreGTK not installed");
}

// 3. Tauri 构建产物
console.log("\n[Build Artifacts]");
const targetExists = existsSync(resolve(root, "src-tauri/target"));
if (targetExists) {
  check("src-tauri/target exists", true);
} else {
  warn("src-tauri/target", "No build target directory (cargo build not yet run)");
}

check("src-tauri/Cargo.lock exists", existsSync(resolve(root, "src-tauri/Cargo.lock")));

// 4. package.json 脚本
console.log("\n[package.json Scripts]");
const { readFileSync } = await import("node:fs");
const pkgPath = resolve(root, "package.json");
if (existsSync(pkgPath)) {
  const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
  check("tauri:build script exists", !!pkg.scripts?.["tauri:build"]);
  check("tauri:dev script exists", !!pkg.scripts?.["tauri:dev"]);
} else {
  check("package.json exists", false);
}

// 5. Tauri 配置
console.log("\n[Tauri Configuration]");
const confPath = resolve(root, "src-tauri/tauri.conf.json");
if (existsSync(confPath)) {
  const conf = JSON.parse(readFileSync(confPath, "utf-8"));
  check("tauri.conf.json has productName", !!conf.productName);
  check("tauri.conf.json has build.frontendDist", !!conf.build?.frontendDist);
} else {
  check("tauri.conf.json exists", false);
}

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL, ${warnings} WARNING ===`);

if (failed > 0) {
  console.log("\nFAILED: Tauri actual build QC failed.");
  process.exit(1);
} else if (warnings > 0) {
  console.log("\nPASSED with warnings: Tauri actual build QC passed (system deps may be missing).");
  process.exit(0);
} else {
  console.log("\nPASSED: Tauri actual build QC passed.");
  process.exit(0);
}
