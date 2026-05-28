/**
 * desktop-rc-gate-qc.mjs
 *
 * Desktop Release Candidate Gate QC 脚本。
 * 不依赖第三方库，不连接网络。
 *
 * 检查 Desktop RC 的安全前置条件。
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

console.log("=== Desktop Release Candidate Gate QC ===\n");

// 1. OfficialReadiness 仍 LOCKED
console.log("[OfficialReadiness Status]");
const readinessPath = resolve(root, "src/protocol/official/officialReadiness.ts");
if (existsSync(readinessPath)) {
  const content = readFileSync(readinessPath, "utf-8");
  check("canConnectOfficial is hardcoded to false", content.includes("canConnectOfficial") && content.includes("false"));
  check("LOCKED status defined", content.includes("LOCKED"));
} else {
  check("officialReadiness.ts exists", false);
}

// 2. OfficialLabGate 默认 disabled / dryRunOnly
console.log("\n[OfficialLabGate Status]");
const labGatePath = resolve(root, "src/state/runtime/officialLabGate.ts");
if (existsSync(labGatePath)) {
  const content = readFileSync(labGatePath, "utf-8");
  check("default enabled=false", content.includes("enabled: false") || content.includes("enabled:false"));
  check("default dryRunOnly=true", content.includes("dryRunOnly: true") || content.includes("dryRunOnly:true"));
} else {
  check("officialLabGate.ts exists", false);
}

// 3. README 包含比赛警告
console.log("\n[Competition Warning]");
const readmePath = resolve(root, "README.md");
if (existsSync(readmePath)) {
  const content = readFileSync(readmePath, "utf-8");
  check("README contains competition warning",
    content.includes("不能用于比赛") ||
    content.includes("不得用于比赛") ||
    content.includes("Not competition-ready")
  );
} else {
  check("README exists for warning check", false);
}

// 4. 关键文档存在性
console.log("\n[Critical Documents]");
check("LAB_TEST_READINESS_CHECKLIST.md exists", existsSync(resolve(root, "docs/qc/LAB_TEST_READINESS_CHECKLIST.md")));
check("MANUAL_LAB_NETWORK_TEST_HARNESS.md exists", existsSync(resolve(root, "docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md")));
check("LAB_NETWORK_ROLLBACK_PLAN.md exists", existsSync(resolve(root, "docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md")));

// 5. 关键组件存在性
console.log("\n[Critical Components]");
check("DiagnosticsPanel.tsx exists", existsSync(resolve(root, "src/components/DiagnosticsPanel/DiagnosticsPanel.tsx")));
check("VideoStreamPanel.tsx exists", existsSync(resolve(root, "src/components/VideoStreamPanel/VideoStreamPanel.tsx")));
check("capabilities/default.json exists", existsSync(resolve(root, "src-tauri/capabilities/default.json")));

// 6. QC 脚本存在性
console.log("\n[QC Scripts]");
check("network-gate-safety-qc.mjs exists", existsSync(resolve(root, "scripts/qc/network-gate-safety-qc.mjs")));
check("tauri-runtime-validation-qc.mjs exists", existsSync(resolve(root, "scripts/qc/tauri-runtime-validation-qc.mjs")));

// 7. ConfigPanel 不包含真实连接按钮
console.log("\n[ConfigPanel Safety]");
const configPanelPath = resolve(root, "src/components/ConfigPanel/ConfigPanel.tsx");
if (existsSync(configPanelPath)) {
  const content = readFileSync(configPanelPath, "utf-8");
  check("no 'Connect Official' button", !content.includes("Connect Official"));
  check("no 'Bind UDP' button", !content.includes("Bind UDP"));
  check("no 'Start Real MQTT' button", !content.includes("Start Real MQTT"));
  check("no 'Start Real UDP' button", !content.includes("Start Real UDP"));
} else {
  check("ConfigPanel exists for safety check", false);
}

// 8. topics.ts 安全检查
console.log("\n[topics.ts Safety]");
const topicsPath = resolve(root, "src/protocol/topics.ts");
if (existsSync(topicsPath)) {
  const content = readFileSync(topicsPath, "utf-8");
  check("topics.ts does not contain CONFIRMED", !content.includes("CONFIRMED"));
} else {
  console.log("  INFO: topics.ts not found (may be expected)");
}

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);

if (failed > 0) {
  console.log("\nFAILED: Desktop RC Gate check failed.");
  process.exit(1);
} else {
  console.log("\nPASSED: Desktop RC Gate check passed.");
  process.exit(0);
}
