/**
 * release-sanity-qc.mjs
 *
 * 发布前 sanity check 脚本。
 * 不依赖第三方库，不连接网络。
 *
 * 检查关键文件存在性和安全边界。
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

console.log("=== Release Sanity QC ===\n");

// 1. 关键文档存在性
console.log("[Critical Documents]");
check("README.md exists", existsSync(resolve(root, "README.md")));
check("PROTOCOL_GAP_REGISTER.md exists", existsSync(resolve(root, "docs/PROTOCOL_GAP_REGISTER.md")));
check("OFFICIAL_ASSET_INVENTORY.md exists", existsSync(resolve(root, "docs/official/assets/OFFICIAL_ASSET_INVENTORY.md")));
check("V3_6 doc exists", existsSync(resolve(root, "docs/platform/V3_6_DESKTOP_RUNTIME_GUARD_DIAGNOSTICS.md")));

// v4.5 release docs
check("DESKTOP_LAB_CANDIDATE_MANIFEST.md exists", existsSync(resolve(root, "docs/release/DESKTOP_LAB_CANDIDATE_MANIFEST.md")));
check("V4_5_LOCKED_DESKTOP_LAB_CANDIDATE.md exists", existsSync(resolve(root, "docs/release/V4_5_LOCKED_DESKTOP_LAB_CANDIDATE.md")));
check("V4_6_DEMO_REVIEW_CANDIDATE.md exists", existsSync(resolve(root, "docs/release/V4_6_DEMO_REVIEW_CANDIDATE.md")));
check("DEMO_REVIEW_SCRIPT.md exists", existsSync(resolve(root, "docs/review/DEMO_REVIEW_SCRIPT.md")));

// 2. README 包含比赛警告
console.log("\n[Competition Warning]");
const readmePath = resolve(root, "README.md");
if (existsSync(readmePath)) {
  const readmeContent = readFileSync(readmePath, "utf-8");
  check("README contains competition warning",
    readmeContent.includes("不能用于比赛") ||
    readmeContent.includes("不得用于比赛") ||
    readmeContent.includes("Not competition-ready")
  );
} else {
  check("README exists for warning check", false);
}

// 3. 关键组件存在性
console.log("\n[Critical Components]");
check("officialReadiness.ts exists", existsSync(resolve(root, "src/protocol/official/officialReadiness.ts")));
check("officialLabGate.ts exists", existsSync(resolve(root, "src/state/runtime/officialLabGate.ts")));
check("useDiagnosticsStore.ts exists", existsSync(resolve(root, "src/state/diagnostics/useDiagnosticsStore.ts")));
check("DiagnosticsPanel.tsx exists", existsSync(resolve(root, "src/components/DiagnosticsPanel/DiagnosticsPanel.tsx")));
check("VideoStreamPanel.tsx exists", existsSync(resolve(root, "src/components/VideoStreamPanel/VideoStreamPanel.tsx")));

// 4. topics.ts 安全检查（浅检查）
console.log("\n[topics.ts Safety]");
const topicsPath = resolve(root, "src/protocol/topics.ts");
if (existsSync(topicsPath)) {
  const topicsContent = readFileSync(topicsPath, "utf-8");
  check("topics.ts does not contain CONFIRMED status",
    !topicsContent.includes("CONFIRMED")
  );
} else {
  console.log("  INFO: topics.ts not found (may be expected)");
}

// 5. v3.9 Manual lab documents
console.log("\n[Manual Lab Documents]");
check("MANUAL_LAB_NETWORK_TEST_HARNESS.md exists", existsSync(resolve(root, "docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md")));
check("LAB_NETWORK_ROLLBACK_PLAN.md exists", existsSync(resolve(root, "docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md")));

// 6. v4.0 Desktop RC documents
console.log("\n[v4.0 Desktop RC Documents]");
check("V4_0_TAURI_RUNTIME_DESKTOP_RC.md exists", existsSync(resolve(root, "docs/platform/V4_0_TAURI_RUNTIME_DESKTOP_RC.md")));

// 7. v4.1 Tauri activation documents
console.log("\n[v4.1 Tauri Activation Documents]");
check("V4_1_TAURI_RUNTIME_ACTIVATION.md exists", existsSync(resolve(root, "docs/platform/V4_1_TAURI_RUNTIME_ACTIVATION.md")));

// 8. v4.2 Official protocol confirmation documents
console.log("\n[v4.2 Official Protocol Confirmation Documents]");
check("OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md exists", existsSync(resolve(root, "docs/official/confirmation/OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md")));
check("rmuc_official_candidate.proto exists", existsSync(resolve(root, "src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto")));

// 9. v4.7 Team handoff documents
console.log("\n[v4.7 Team Handoff Documents]");
check("TEAM_HANDOFF_GUIDE.md exists", existsSync(resolve(root, "docs/team/TEAM_HANDOFF_GUIDE.md")));
check("LOCAL_SETUP_FOR_TEAMMATES.md exists", existsSync(resolve(root, "docs/team/LOCAL_SETUP_FOR_TEAMMATES.md")));
check("DEMO_FLOW_FOR_REVIEW.md exists", existsSync(resolve(root, "docs/team/DEMO_FLOW_FOR_REVIEW.md")));
check("WHAT_NOT_TO_CHANGE.md exists", existsSync(resolve(root, "docs/team/WHAT_NOT_TO_CHANGE.md")));

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);

if (failed > 0) {
  console.log("\nFAILED: Release sanity check failed.");
  process.exit(1);
} else {
  console.log("\nPASSED: Release sanity check passed.");
  process.exit(0);
}
