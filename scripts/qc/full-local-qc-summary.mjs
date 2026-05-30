/**
 * full-local-qc-summary.mjs
 *
 * 完整本地 QC 汇总脚本。
 * 不依赖第三方库，不运行其他 npm 脚本，不连接网络。
 * 只做文件和配置层面的快速汇总。
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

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

console.log("=== Full Local QC Summary ===\n");

// 1. 关键脚本存在性
console.log("[Critical Scripts in package.json]");
const pkgPath = resolve(root, "package.json");
if (existsSync(pkgPath)) {
  const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
  const requiredScripts = [
    "protocol:check",
    "protocol:assets",
    "protocol:field-audit",
    "protocol:dev-proto",
    "protocol:dev-binary-flow",
    "protocol:dev-mapper",
    "protocol:dev-command",
    "protocol:readiness",
    "protocol:lab-gate",
    "protocol:mqtt-eval",
    "platform:tauri-check",
    "platform:tauri-shell",
    "platform:tauri-network",
    "qc:desktop-runtime",
    "qc:tauri-env",
    "qc:release-sanity",
  ];

  for (const script of requiredScripts) {
    check(`script "${script}" exists`, !!pkg.scripts?.[script]);
  }

  // 检查视频脚本（可能名称不同）
  if (pkg.scripts?.["platform:video-scaffold"]) {
    check('script "platform:video-scaffold" exists', true);
  } else if (pkg.scripts?.["platform:video-pipeline"]) {
    check('script "platform:video-pipeline" exists', true);
  } else {
    warn("video script", "Neither platform:video-scaffold nor platform:video-pipeline found");
  }

  // v3.9 新增脚本
  check('script "lab:env-check" exists', !!pkg.scripts?.["lab:env-check"]);
  check('script "lab:preflight" exists', !!pkg.scripts?.["lab:preflight"]);
  check('script "qc:tauri-install-hint" exists', !!pkg.scripts?.["qc:tauri-install-hint"]);

  // v4.0 新增脚本
  check('script "qc:tauri-runtime" exists', !!pkg.scripts?.["qc:tauri-runtime"]);
  check('script "qc:desktop-rc-gate" exists', !!pkg.scripts?.["qc:desktop-rc-gate"]);

  // v4.1 新增脚本
  check('script "qc:tauri-actual-build" exists', !!pkg.scripts?.["qc:tauri-actual-build"]);

  // v4.2 新增脚本
  check('script "official:matrix" exists', !!pkg.scripts?.["official:matrix"]);
  check('script "official:candidate-proto" exists', !!pkg.scripts?.["official:candidate-proto"]);
  check('script "official:compare-schema" exists', !!pkg.scripts?.["official:compare-schema"]);

  // v4.3 新增脚本
  check('script "official:candidate-codec" exists', !!pkg.scripts?.["official:candidate-codec"]);
  check('script "official:candidate-binary-flow" exists', !!pkg.scripts?.["official:candidate-binary-flow"]);
  check('script "official:candidate-mapper" exists', !!pkg.scripts?.["official:candidate-mapper"]);

  // v4.4 新增脚本
  check('script "official:topic-evidence" exists', !!pkg.scripts?.["official:topic-evidence"]);
  check('script "official:unlock-criteria" exists', !!pkg.scripts?.["official:unlock-criteria"]);
  check('script "official:topic-safety" exists', !!pkg.scripts?.["official:topic-safety"]);

  // v4.5 新增脚本
  check('script "release:artifact-inventory" exists', !!pkg.scripts?.["release:artifact-inventory"]);
  check('script "release:locked-candidate" exists', !!pkg.scripts?.["release:locked-candidate"]);
  check('script "release:locked-summary" exists', !!pkg.scripts?.["release:locked-summary"]);

  // v4.6 新增脚本
  check('script "release:artifact-integrity" exists', !!pkg.scripts?.["release:artifact-integrity"]);
  check('script "release:verify-artifact-integrity" exists', !!pkg.scripts?.["release:verify-artifact-integrity"]);
  check('script "review:demo-candidate" exists', !!pkg.scripts?.["review:demo-candidate"]);
  check('script "review:summary" exists', !!pkg.scripts?.["review:summary"]);

  // v4.7 新增脚本
  check('script "team:handoff" exists', !!pkg.scripts?.["team:handoff"]);
} else {
  check("package.json exists", false);
}

// 2. 关键文档
console.log("\n[Critical Documents]");
check("LAB_TEST_READINESS_CHECKLIST.md exists", existsSync(resolve(root, "docs/qc/LAB_TEST_READINESS_CHECKLIST.md")));
check("DESKTOP_PACKAGING_QC.md exists", existsSync(resolve(root, "docs/qc/DESKTOP_PACKAGING_QC.md")));
check("RELEASE_SANITY_CHECK.md exists", existsSync(resolve(root, "docs/qc/RELEASE_SANITY_CHECK.md")));

// v4.5 release docs
check("DESKTOP_LAB_CANDIDATE_MANIFEST.md exists", existsSync(resolve(root, "docs/release/DESKTOP_LAB_CANDIDATE_MANIFEST.md")));
check("OPERATOR_DRY_RUN_RUNBOOK.md exists", existsSync(resolve(root, "docs/release/OPERATOR_DRY_RUN_RUNBOOK.md")));
check("LOCKED_CANDIDATE_ROLLBACK_AND_RECOVERY.md exists", existsSync(resolve(root, "docs/release/LOCKED_CANDIDATE_ROLLBACK_AND_RECOVERY.md")));

// v4.6 review docs
check("DEMO_REVIEW_SCRIPT.md exists", existsSync(resolve(root, "docs/review/DEMO_REVIEW_SCRIPT.md")));
check("REVIEWER_CHECKLIST.md exists", existsSync(resolve(root, "docs/review/REVIEWER_CHECKLIST.md")));
check("KNOWN_LIMITATIONS_AND_BLOCKERS.md exists", existsSync(resolve(root, "docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md")));

// v4.7 team docs
console.log("\n[v4.7 Team Documents]");
check("TEAM_HANDOFF_GUIDE.md exists", existsSync(resolve(root, "docs/team/TEAM_HANDOFF_GUIDE.md")));
check("LOCAL_SETUP_FOR_TEAMMATES.md exists", existsSync(resolve(root, "docs/team/LOCAL_SETUP_FOR_TEAMMATES.md")));
check("DEMO_FLOW_FOR_REVIEW.md exists", existsSync(resolve(root, "docs/team/DEMO_FLOW_FOR_REVIEW.md")));
check("KNOWN_LIMITATIONS.md exists", existsSync(resolve(root, "docs/team/KNOWN_LIMITATIONS.md")));
check("WHAT_NOT_TO_CHANGE.md exists", existsSync(resolve(root, "docs/team/WHAT_NOT_TO_CHANGE.md")));
check("UI_UX_FREEZE_NOTES.md exists", existsSync(resolve(root, "docs/team/UI_UX_FREEZE_NOTES.md")));

// v3.9 新增文档
console.log("\n[v3.9 Lab Documents]");
check("MANUAL_LAB_NETWORK_TEST_HARNESS.md exists", existsSync(resolve(root, "docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md")));
check("LAB_TEST_LOG_TEMPLATE.md exists", existsSync(resolve(root, "docs/lab/LAB_TEST_LOG_TEMPLATE.md")));
check("LAB_NETWORK_ROLLBACK_PLAN.md exists", existsSync(resolve(root, "docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md")));
check("TAURI_UBUNTU_22_04_SETUP.md exists", existsSync(resolve(root, "docs/platform/TAURI_UBUNTU_22_04_SETUP.md")));
check("V3_9_MANUAL_LAB_HARNESS_TAURI_ENV.md exists", existsSync(resolve(root, "docs/platform/V3_9_MANUAL_LAB_HARNESS_TAURI_ENV.md")));

// 3. 关键组件
console.log("\n[Critical Components]");
check("DiagnosticsPanel.tsx exists", existsSync(resolve(root, "src/components/DiagnosticsPanel/DiagnosticsPanel.tsx")));
check("VideoStreamPanel.tsx exists", existsSync(resolve(root, "src/components/VideoStreamPanel/VideoStreamPanel.tsx")));
check("diagnosticsExport.ts exists", existsSync(resolve(root, "src/state/diagnostics/diagnosticsExport.ts")));
check("diagnosticsSelfTest.ts exists", existsSync(resolve(root, "src/state/diagnostics/diagnosticsSelfTest.ts")));

// 4. QC 脚本
console.log("\n[QC Scripts]");
check("tauri-build-env-qc.mjs exists", existsSync(resolve(root, "scripts/qc/tauri-build-env-qc.mjs")));
check("release-sanity-qc.mjs exists", existsSync(resolve(root, "scripts/qc/release-sanity-qc.mjs")));
check("desktop-runtime-qc.mjs exists", existsSync(resolve(root, "scripts/qc/desktop-runtime-qc.mjs")));

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL, ${warnings} WARNING ===`);

if (failed > 0) {
  console.log("\nFAILED: Some checks did not pass.");
  process.exit(1);
} else {
  console.log("\nPASSED: Full local QC summary passed.");
  process.exit(0);
}
