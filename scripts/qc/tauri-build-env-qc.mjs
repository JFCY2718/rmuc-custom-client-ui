/**
 * tauri-build-env-qc.mjs
 *
 * Tauri 构建环境 QC 脚本。
 * 不依赖第三方库，不运行 tauri build，不连接网络。
 *
 * Rust/Cargo/WebKitGTK 缺失只输出 WARNING，不失败。
 * src-tauri 基础文件缺失才失败。
 */

import { readFileSync, existsSync } from "node:fs";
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

console.log("=== Tauri Build Environment QC ===\n");

// 1. 系统工具检查
console.log("[System Tools]");
const nodeVer = tryExec("node -v");
if (nodeVer) {
  console.log(`  INFO: node = ${nodeVer}`);
  check("node available", true);
} else {
  check("node available", false);
}

const npmVer = tryExec("npm -v");
if (npmVer) {
  console.log(`  INFO: npm = ${npmVer}`);
  check("npm available", true);
} else {
  check("npm available", false);
}

// 2. Rust 工具链
console.log("\n[Rust Toolchain]");
const rustcVer = tryExec("rustc --version");
if (rustcVer) {
  console.log(`  INFO: rustc = ${rustcVer}`);
  check("rustc available", true);
} else {
  warn("rustc", "Rust compiler not installed (required for tauri:dev/tauri:build)");
}

const cargoVer = tryExec("cargo --version");
if (cargoVer) {
  console.log(`  INFO: cargo = ${cargoVer}`);
  check("cargo available", true);
} else {
  warn("cargo", "Cargo not installed (required for tauri:dev/tauri:build)");
}

// 3. 系统依赖
console.log("\n[System Dependencies]");
const pkgConfigVer = tryExec("pkg-config --version");
if (pkgConfigVer) {
  console.log(`  INFO: pkg-config = ${pkgConfigVer}`);
} else {
  warn("pkg-config", "pkg-config not installed");
}

const webkitVer = tryExec("pkg-config --modversion webkit2gtk-4.1");
if (webkitVer) {
  console.log(`  INFO: webkit2gtk-4.1 = ${webkitVer}`);
  check("webkit2gtk-4.1 available", true);
} else {
  warn("webkit2gtk-4.1", "WebKitGTK not installed (required for Tauri on Linux)");
}

const jscoreVer = tryExec("pkg-config --modversion javascriptcoregtk-4.1");
if (jscoreVer) {
  console.log(`  INFO: javascriptcoregtk-4.1 = ${jscoreVer}`);
  check("javascriptcoregtk-4.1 available", true);
} else {
  warn("javascriptcoregtk-4.1", "JavaScriptCoreGTK not installed (required for Tauri on Linux)");
}

// 4. src-tauri 基础文件
console.log("\n[src-tauri Structure]");
check("src-tauri/ exists", existsSync(resolve(root, "src-tauri")));
check("src-tauri/Cargo.toml exists", existsSync(resolve(root, "src-tauri/Cargo.toml")));
check("src-tauri/tauri.conf.json exists", existsSync(resolve(root, "src-tauri/tauri.conf.json")));
check("src-tauri/src/lib.rs or main.rs exists",
  existsSync(resolve(root, "src-tauri/src/lib.rs")) ||
  existsSync(resolve(root, "src-tauri/src/main.rs"))
);
check("src-tauri/capabilities/default.json exists", existsSync(resolve(root, "src-tauri/capabilities/default.json")));

// 5. package.json 脚本
console.log("\n[package.json Scripts]");
const pkgPath = resolve(root, "package.json");
if (existsSync(pkgPath)) {
  const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
  check("tauri:dev script exists", !!pkg.scripts?.["tauri:dev"]);
  check("tauri:build script exists", !!pkg.scripts?.["tauri:build"]);
} else {
  check("package.json exists", false);
}

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL, ${warnings} WARNING ===`);

if (failed > 0) {
  console.log("\nFAILED: Critical files missing.");
  process.exit(1);
} else if (warnings > 0) {
  console.log("\nPASSED with warnings: Tauri build env QC passed (system deps may be missing).");
  process.exit(0);
} else {
  console.log("\nPASSED: Tauri build env QC passed.");
  process.exit(0);
}
