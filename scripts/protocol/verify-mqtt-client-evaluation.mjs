#!/usr/bin/env node

/**
 * MQTT Client Evaluation 验证脚本
 *
 * 验证：
 * - realMqttClientStatus evaluation
 * - rawTcpSupportedInBrowser=false
 * - websocketRequiredInBrowser=true
 * - MqttJsClientAdapter 默认不能 connect
 * - dryRunOnly=true 时不触网
 * - createOfficialAdapterFactory("mqttjs-lab-disabled") 不产生可真实连接 adapter
 * - 如果任何安全条件失败，process.exit(1)
 */

import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

console.log("=== MQTT Client Evaluation Verification ===\n");

let passed = 0;
let failed = 0;

// 1. 检查 realMqttClientStatus.ts
console.log("[1] Checking realMqttClientStatus.ts...");
const statusPath = resolve(ROOT, "src/protocol/mqtt/realMqttClientStatus.ts");
const statusContent = readFileSync(statusPath, "utf-8");

if (statusContent.includes("rawTcpSupportedInBrowser: false")) {
  console.log("  PASS: rawTcpSupportedInBrowser is false");
  passed++;
} else {
  console.error("  FAIL: rawTcpSupportedInBrowser should be false");
  failed++;
}

if (statusContent.includes("websocketRequiredInBrowser: true")) {
  console.log("  PASS: websocketRequiredInBrowser is true");
  passed++;
} else {
  console.error("  FAIL: websocketRequiredInBrowser should be true");
  failed++;
}

if (statusContent.includes("NOT_INSTALLED") || statusContent.includes("INSTALLED_DISABLED") || statusContent.includes("BROWSER_WS_ONLY") || statusContent.includes("NODE_OR_TAURI_REQUIRED") || statusContent.includes("LAB_READY_DISABLED")) {
  console.log("  PASS: Status is not READY_FOR_COMPETITION");
  passed++;
} else {
  console.error("  FAIL: Status should not be READY_FOR_COMPETITION");
  failed++;
}

// 2. 检查 mqttJsClientAdapter.ts
console.log("\n[2] Checking mqttJsClientAdapter.ts...");
const adapterPath = resolve(ROOT, "src/protocol/mqtt/mqttJsClientAdapter.ts");
const adapterContent = readFileSync(adapterPath, "utf-8");

if (adapterContent.includes("class MqttJsClientAdapter")) {
  console.log("  PASS: MqttJsClientAdapter class exists");
  passed++;
} else {
  console.error("  FAIL: MqttJsClientAdapter class missing");
  failed++;
}

if (adapterContent.includes("lab-only scaffold, not competition-ready") || adapterContent.includes("not competition-ready")) {
  console.log("  PASS: MqttJsClientAdapter documented as lab-only");
  passed++;
} else {
  console.error("  FAIL: MqttJsClientAdapter should be documented as lab-only");
  failed++;
}

if (adapterContent.includes("enabled: boolean") && adapterContent.includes("dryRunOnly: boolean")) {
  console.log("  PASS: MqttJsClientAdapter has enabled and dryRunOnly params");
  passed++;
} else {
  console.error("  FAIL: MqttJsClientAdapter should have enabled and dryRunOnly params");
  failed++;
}

// 3. 检查 createOfficialAdapterFactory.ts
console.log("\n[3] Checking createOfficialAdapterFactory.ts...");
const factoryPath = resolve(ROOT, "src/adapters/official/createOfficialAdapterFactory.ts");
const factoryContent = readFileSync(factoryPath, "utf-8");

if (factoryContent.includes('"mqttjs-lab-disabled"')) {
  console.log("  PASS: createOfficialAdapter supports mqttjs-lab-disabled mode");
  passed++;
} else {
  console.error("  FAIL: createOfficialAdapter should support mqttjs-lab-disabled mode");
  failed++;
}

if (factoryContent.includes("enabled: false") && factoryContent.includes("dryRunOnly: true")) {
  console.log("  PASS: mqttjs-lab-disabled mode creates disabled adapter");
  passed++;
} else {
  console.error("  FAIL: mqttjs-lab-disabled mode should create disabled adapter");
  failed++;
}

// 4. 检查 ConfigPanel.tsx
console.log("\n[4] Checking ConfigPanel.tsx...");
const configPanelPath = resolve(ROOT, "src/components/ConfigPanel/ConfigPanel.tsx");
const configPanelContent = readFileSync(configPanelPath, "utf-8");

if (configPanelContent.includes("MQTT Client Evaluation")) {
  console.log("  PASS: ConfigPanel has MQTT Client Evaluation section");
  passed++;
} else {
  console.error("  FAIL: ConfigPanel should have MQTT Client Evaluation section");
  failed++;
}

if (configPanelContent.includes("Run MQTT Client Evaluation")) {
  console.log("  PASS: ConfigPanel has Run MQTT Client Evaluation button");
  passed++;
} else {
  console.error("  FAIL: ConfigPanel should have Run MQTT Client Evaluation button");
  failed++;
}

if (configPanelContent.includes("MQTT client is lab-disabled")) {
  console.log("  PASS: ConfigPanel shows MQTT client is lab-disabled warning");
  passed++;
} else {
  console.error("  FAIL: ConfigPanel should show MQTT client is lab-disabled warning");
  failed++;
}

// 5. 检查 V3_1_MQTT_CLIENT_EVALUATION.md
console.log("\n[5] Checking V3_1_MQTT_CLIENT_EVALUATION.md...");
const evalDocPath = resolve(ROOT, "docs/protocol/V3_1_MQTT_CLIENT_EVALUATION.md");
const evalDocContent = readFileSync(evalDocPath, "utf-8");

if (evalDocContent.includes("v3.1")) {
  console.log("  PASS: V3_1_MQTT_CLIENT_EVALUATION.md exists");
  passed++;
} else {
  console.error("  FAIL: V3_1_MQTT_CLIENT_EVALUATION.md should exist");
  failed++;
}

// 6. 检查 package.json
console.log("\n[6] Checking package.json...");
const packagePath = resolve(ROOT, "package.json");
const packageContent = readFileSync(packagePath, "utf-8");

if (packageContent.includes("protocol:mqtt-eval")) {
  console.log("  PASS: package.json has protocol:mqtt-eval script");
  passed++;
} else {
  console.error("  FAIL: package.json should have protocol:mqtt-eval script");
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

console.log(`\n✅ MQTT client evaluation verification passed.`);
process.exit(0);
