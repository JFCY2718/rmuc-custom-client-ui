/**
 * desktop-runtime-qc.mjs
 *
 * 桌面运行时 QC 脚本。
 * 不依赖第三方库，检查 Tauri 桌面运行时环境和安全边界。
 *
 * 输出 PASS/FAIL/WARNING 汇总。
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

console.log("=== Desktop Runtime QC ===\n");

// 1. 文件存在检查
console.log("[File Existence]");
const requiredFiles = [
  "src-tauri/",
  "src-tauri/src/lib.rs",
  "src-tauri/src/network_guard.rs",
  "src-tauri/src/udp_video_lab.rs",
  "src-tauri/src/mqtt_tcp_lab.rs",
  "src-tauri/capabilities/default.json",
  "src/platform/tauri/tauriBridgeClient.ts",
  "src/state/video/videoStreamState.ts",
  "src/state/diagnostics/useDiagnosticsStore.ts",
];

for (const file of requiredFiles) {
  check(`${file} exists`, existsSync(resolve(root, file)));
}

// 2. package.json 脚本检查
console.log("\n[package.json Scripts]");
const pkgPath = resolve(root, "package.json");
if (existsSync(pkgPath)) {
  const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
  check("tauri:dev script exists", !!pkg.scripts?.["tauri:dev"]);
  check("tauri:build script exists", !!pkg.scripts?.["tauri:build"]);
} else {
  check("package.json exists", false);
}

// 3. DiagnosticsPanel 集成检查
console.log("\n[DiagnosticsPanel Integration]");
const configPanelPath = resolve(root, "src/components/ConfigPanel/ConfigPanel.tsx");
if (existsSync(configPanelPath)) {
  const content = readFileSync(configPanelPath, "utf-8");
  check("ConfigPanel imports DiagnosticsPanel", content.includes("DiagnosticsPanel"));
  check("ConfigPanel renders DiagnosticsPanel", content.includes("<DiagnosticsPanel"));
} else {
  check("ConfigPanel exists", false);
}

// 4. Rust/Cargo 可用性检查
console.log("\n[Rust/Cargo Availability]");
try {
  const rustcVersion = execSync("rustc --version", { encoding: "utf-8", timeout: 5000 }).trim();
  console.log(`  INFO: rustc = ${rustcVersion}`);
} catch {
  warn("rustc", "Rust compiler not installed (required for tauri:dev/tauri:build)");
}

try {
  const cargoVersion = execSync("cargo --version", { encoding: "utf-8", timeout: 5000 }).trim();
  console.log(`  INFO: cargo = ${cargoVersion}`);
} catch {
  warn("cargo", "Cargo not installed (required for tauri:dev/tauri:build)");
}

// 5. 安全边界检查
// 检查实际代码使用，排除注释中的提及
console.log("\n[Safety Checks]");

function hasRealUsage(content, pattern) {
  // 移除注释后检查是否存在实际使用
  const lines = content.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    // 跳过注释行
    if (trimmed.startsWith("//") || trimmed.startsWith("///") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      continue;
    }
    if (trimmed.includes(pattern)) {
      return true;
    }
  }
  return false;
}

const libRsPath = resolve(root, "src-tauri/src/lib.rs");
if (existsSync(libRsPath)) {
  const libContent = readFileSync(libRsPath, "utf-8");
  check(
    "lib.rs does not contain real UdpSocket::bind usage",
    !hasRealUsage(libContent, "UdpSocket::bind")
  );
  check(
    "lib.rs does not contain real recv_from usage",
    !hasRealUsage(libContent, "recv_from")
  );
} else {
  check("lib.rs exists for safety check", false);
}

const cmdRsPath = resolve(root, "src-tauri/src/commands.rs");
if (existsSync(cmdRsPath)) {
  const cmdContent = readFileSync(cmdRsPath, "utf-8");
  check(
    "commands.rs does not contain real UdpSocket::bind usage",
    !hasRealUsage(cmdContent, "UdpSocket::bind")
  );
  check(
    "commands.rs does not contain real TcpStream::connect usage",
    !hasRealUsage(cmdContent, "TcpStream::connect")
  );
}

// mqtt_tcp_lab.rs 和 udp_video_lab.rs 仍不允许真实 socket 调用
const mqttLabPath = resolve(root, "src-tauri/src/mqtt_tcp_lab.rs");
if (existsSync(mqttLabPath)) {
  const mqttContent = readFileSync(mqttLabPath, "utf-8");
  check(
    "mqtt_tcp_lab.rs does not contain real TcpStream::connect usage",
    !hasRealUsage(mqttContent, "TcpStream::connect")
  );
} else {
  check("mqtt_tcp_lab.rs exists for safety check", false);
}

const udpLabPath = resolve(root, "src-tauri/src/udp_video_lab.rs");
if (existsSync(udpLabPath)) {
  const udpContent = readFileSync(udpLabPath, "utf-8");
  check(
    "udp_video_lab.rs does not contain real UdpSocket::bind usage",
    !hasRealUsage(udpContent, "UdpSocket::bind")
  );
} else {
  check("udp_video_lab.rs exists for safety check", false);
}

// v3.8: udp_socket_lab_impl.rs 和 mqtt_tcp_lab_impl.rs 是 gated 的，允许存在 socket 代码
// 但 lib.rs 中不得直接调用
console.log("\n[v3.8 Gated Scaffold Info]");
const udpImplPath = resolve(root, "src-tauri/src/udp_socket_lab_impl.rs");
if (existsSync(udpImplPath)) {
  console.log("  INFO: udp_socket_lab_impl.rs exists (gated, allowed)");
}
const mqttImplPath = resolve(root, "src-tauri/src/mqtt_tcp_lab_impl.rs");
if (existsSync(mqttImplPath)) {
  console.log("  INFO: mqtt_tcp_lab_impl.rs exists (gated, allowed)");
}

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL, ${warnings} WARNING ===`);

if (failed > 0) {
  console.log("\nFAILED: Some checks did not pass.");
  process.exit(1);
} else {
  console.log("\nPASSED: Desktop runtime QC passed.");
  process.exit(0);
}
