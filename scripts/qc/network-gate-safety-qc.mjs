/**
 * network-gate-safety-qc.mjs
 *
 * 网络门禁安全 QC 脚本。
 * 不依赖第三方库，不连接网络。
 *
 * 检查 gated socket 代码的安全边界。
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "../..");

let passed = 0;
let failed = 0;

function check(name, condition) {
  if (condition) {
    console.log(`  PASS: ${name}`);
    passed++;
  } else {
    console.log(`  FAIL: ${name}`);
    failed++;
  }
}

console.log("=== Network Gate Safety QC ===\n");

// 1. 文件存在性
console.log("[File Existence]");
const requiredFiles = [
  "src-tauri/src/lab_env.rs",
  "src-tauri/src/network_guard.rs",
  "src-tauri/src/udp_socket_lab_impl.rs",
  "src-tauri/src/mqtt_tcp_lab_impl.rs",
  "src-tauri/src/lib.rs",
  "src-tauri/capabilities/default.json",
  "src/platform/tauri/tauriBridgeClient.ts",
  "src/platform/tauri/labNetworkTypes.ts",
];

for (const file of requiredFiles) {
  check(`${file} exists`, existsSync(resolve(root, file)));
}

// 2. udp_socket_lab_impl.rs 安全检查
console.log("\n[UDP Socket Lab Impl Safety]");
const udpImplPath = resolve(root, "src-tauri/src/udp_socket_lab_impl.rs");
if (existsSync(udpImplPath)) {
  const content = readFileSync(udpImplPath, "utf-8");
  // 可以包含 UdpSocket::bind，但必须包含 gating 关键字
  check("contains RMUC_ALLOW_LAB_NETWORK", content.includes("RMUC_ALLOW_LAB_NETWORK"));
  check("contains I_UNDERSTAND_THIS_IS_LAB_ONLY or references lab_env", content.includes("lab_env"));
  check("contains dry_run_only", content.includes("dry_run_only"));
  check("contains acknowledged_risk", content.includes("acknowledged_risk"));
} else {
  check("udp_socket_lab_impl.rs exists", false);
}

// 3. mqtt_tcp_lab_impl.rs 安全检查
console.log("\n[MQTT TCP Lab Impl Safety]");
const mqttImplPath = resolve(root, "src-tauri/src/mqtt_tcp_lab_impl.rs");
if (existsSync(mqttImplPath)) {
  const content = readFileSync(mqttImplPath, "utf-8");
  check("contains RMUC_ALLOW_LAB_NETWORK", content.includes("RMUC_ALLOW_LAB_NETWORK"));
  check("contains I_UNDERSTAND_THIS_IS_LAB_ONLY or references lab_env", content.includes("lab_env"));
  check("contains dry_run_only", content.includes("dry_run_only"));
  check("contains acknowledged_risk", content.includes("acknowledged_risk"));
} else {
  check("mqtt_tcp_lab_impl.rs exists", false);
}

// 4. lib.rs + commands.rs 安全检查
console.log("\n[lib.rs + commands.rs Safety]");
const libPath = resolve(root, "src-tauri/src/lib.rs");
const cmdPath = resolve(root, "src-tauri/src/commands.rs");
const allRustContent = (existsSync(libPath) ? readFileSync(libPath, "utf-8") : "") + "\n" + (existsSync(cmdPath) ? readFileSync(cmdPath, "utf-8") : "");
if (existsSync(libPath)) {
  check("no direct UdpSocket::bind in lib.rs", !readFileSync(libPath, "utf-8").includes("UdpSocket::bind"));
  check("no direct TcpStream::connect in lib.rs", !readFileSync(libPath, "utf-8").includes("TcpStream::connect"));
} else {
  check("lib.rs exists", false);
}
if (existsSync(cmdPath)) {
  check("no direct UdpSocket::bind in commands.rs", !readFileSync(cmdPath, "utf-8").includes("UdpSocket::bind"));
  check("no direct TcpStream::connect in commands.rs", !readFileSync(cmdPath, "utf-8").includes("TcpStream::connect"));
} else {
  check("commands.rs exists", false);
}

// 5. ConfigPanel 安全检查
console.log("\n[ConfigPanel Safety]");
const configPanelPath = resolve(root, "src/components/ConfigPanel/ConfigPanel.tsx");
if (existsSync(configPanelPath)) {
  const content = readFileSync(configPanelPath, "utf-8");
  check("no 'Connect Official' button", !content.includes("Connect Official"));
  check("no 'Bind UDP' button", !content.includes("Bind UDP"));
  // 应该只有 evaluation 按钮
  check("has 'Evaluate UDP Bind Gate'", content.includes("Evaluate UDP Bind Gate"));
  check("has 'Evaluate MQTT TCP Connect Gate'", content.includes("Evaluate MQTT TCP Connect Gate"));
} else {
  check("ConfigPanel exists", false);
}

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);

if (failed > 0) {
  console.log("\nFAILED: Network gate safety check failed.");
  process.exit(1);
} else {
  console.log("\nPASSED: Network gate safety check passed.");
  process.exit(0);
}
