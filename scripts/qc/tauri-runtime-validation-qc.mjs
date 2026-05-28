/**
 * tauri-runtime-validation-qc.mjs
 *
 * Tauri 运行时验证 QC 脚本。
 * 不依赖第三方库，不连接网络，不执行 sudo apt。
 *
 * 检查 Tauri 桌面运行环境是否就绪。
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

console.log("=== Tauri Runtime Validation QC ===\n");

// 1. Tauri 基础文件
console.log("[Tauri Project Structure]");
check("src-tauri/Cargo.toml exists", existsSync(resolve(root, "src-tauri/Cargo.toml")));
check("src-tauri/tauri.conf.json exists", existsSync(resolve(root, "src-tauri/tauri.conf.json")));
check("src-tauri/src/main.rs exists", existsSync(resolve(root, "src-tauri/src/main.rs")));
check("src-tauri/src/lib.rs exists", existsSync(resolve(root, "src-tauri/src/lib.rs")));
check("src-tauri/capabilities/default.json exists", existsSync(resolve(root, "src-tauri/capabilities/default.json")));

// 2. package.json 脚本
console.log("\n[package.json Scripts]");
const pkgPath = resolve(root, "package.json");
if (existsSync(pkgPath)) {
  const { readFileSync } = await import("node:fs");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
  check("tauri:dev script exists", !!pkg.scripts?.["tauri:dev"]);
  check("tauri:build script exists", !!pkg.scripts?.["tauri:build"]);
  check("@tauri-apps/api in dependencies", !!pkg.dependencies?.["@tauri-apps/api"]);
  check("@tauri-apps/cli in devDependencies", !!pkg.devDependencies?.["@tauri-apps/cli"]);
} else {
  check("package.json exists", false);
}

// 3. Rust / Cargo
console.log("\n[Rust Toolchain]");
const rustcVersion = tryExec("rustc --version");
if (rustcVersion) {
  console.log(`  INFO: rustc = ${rustcVersion}`);
  check("rustc available", true);
} else {
  warn("rustc", "Rust compiler not installed (required for tauri:dev/tauri:build)");
}

const cargoVersion = tryExec("cargo --version");
if (cargoVersion) {
  console.log(`  INFO: cargo = ${cargoVersion}`);
  check("cargo available", true);
} else {
  warn("cargo", "Cargo not installed (required for tauri:dev/tauri:build)");
}

// 4. 系统依赖
console.log("\n[System Dependencies]");
const pkgConfigVersion = tryExec("pkg-config --version");
if (pkgConfigVersion) {
  console.log(`  INFO: pkg-config = ${pkgConfigVersion}`);
  check("pkg-config available", true);
} else {
  warn("pkg-config", "pkg-config not installed");
}

const webkitVersion = tryExec("pkg-config --modversion webkit2gtk-4.1");
if (webkitVersion) {
  console.log(`  INFO: webkit2gtk-4.1 = ${webkitVersion}`);
  check("webkit2gtk-4.1 available", true);
} else {
  warn("webkit2gtk-4.1", "WebKitGTK not installed (required for Tauri on Linux)");
}

const jscVersion = tryExec("pkg-config --modversion javascriptcoregtk-4.1");
if (jscVersion) {
  console.log(`  INFO: javascriptcoregtk-4.1 = ${jscVersion}`);
  check("javascriptcoregtk-4.1 available", true);
} else {
  warn("javascriptcoregtk-4.1", "JavaScriptCoreGTK not installed (required for Tauri on Linux)");
}

// 5. Rust 代码静态检查
console.log("\n[Rust Code Static Checks]");
const libPath = resolve(root, "src-tauri/src/lib.rs");
if (existsSync(libPath)) {
  const { readFileSync } = await import("node:fs");
  const libContent = readFileSync(libPath, "utf-8");
  check("lib.rs has generate_handler!", libContent.includes("generate_handler!"));
  check("lib.rs has tauri::Builder", libContent.includes("tauri::Builder"));
  check("lib.rs no direct UdpSocket::bind", !libContent.includes("UdpSocket::bind"));
  check("lib.rs no direct TcpStream::connect", !libContent.includes("TcpStream::connect"));
} else {
  check("lib.rs exists for static check", false);
}

// 5b. commands.rs 静态检查
const cmdPath = resolve(root, "src-tauri/src/commands.rs");
if (existsSync(cmdPath)) {
  const { readFileSync } = await import("node:fs");
  const cmdContent = readFileSync(cmdPath, "utf-8");
  check("commands.rs has tauri::command annotations", cmdContent.includes("#[tauri::command]"));
  check("commands.rs no direct UdpSocket::bind", !cmdContent.includes("UdpSocket::bind"));
  check("commands.rs no direct TcpStream::connect", !cmdContent.includes("TcpStream::connect"));
} else {
  check("commands.rs exists for static check", false);
}

// 6. Cargo.toml 依赖检查
console.log("\n[Cargo.toml Dependencies]");
const cargoPath = resolve(root, "src-tauri/Cargo.toml");
if (existsSync(cargoPath)) {
  const { readFileSync } = await import("node:fs");
  const cargoContent = readFileSync(cargoPath, "utf-8");
  check("Cargo.toml has tauri dependency", cargoContent.includes('tauri'));
  check("Cargo.toml has tauri-plugin-shell", cargoContent.includes('tauri-plugin-shell'));
  check("Cargo.toml has serde", cargoContent.includes('serde'));
} else {
  check("Cargo.toml exists for dependency check", false);
}

// 7. Tauri 配置检查
console.log("\n[Tauri Configuration]");
const confPath = resolve(root, "src-tauri/tauri.conf.json");
if (existsSync(confPath)) {
  const { readFileSync } = await import("node:fs");
  const conf = JSON.parse(readFileSync(confPath, "utf-8"));
  check("tauri.conf.json has productName", !!conf.productName);
  check("tauri.conf.json has identifier", !!conf.identifier);
  check("tauri.conf.json has build.frontendDist", !!conf.build?.frontendDist);
  check("tauri.conf.json has build.beforeBuildCommand", !!conf.build?.beforeBuildCommand);
} else {
  check("tauri.conf.json exists for config check", false);
}

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL, ${warnings} WARNING ===`);

if (failed > 0) {
  console.log("\nFAILED: Tauri runtime validation failed.");
  process.exit(1);
} else if (warnings > 0) {
  console.log("\nPASSED with warnings: Tauri runtime validation passed (system deps may be missing).");
  process.exit(0);
} else {
  console.log("\nPASSED: Tauri runtime validation passed.");
  process.exit(0);
}
