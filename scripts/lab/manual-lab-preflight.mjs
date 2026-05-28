/**
 * manual-lab-preflight.mjs
 *
 * 手动实验室预检脚本。
 * 不依赖第三方库，不连接网络，不打开 socket。
 *
 * 检查实验室测试的前置文档和脚本是否存在。
 * 失败只针对文件缺失或安全文档缺失。
 */

import { existsSync, readFileSync } from "node:fs";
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

console.log("=== Manual Lab Preflight ===\n");

// 1. README 警告
console.log("[README Warning]");
const readmePath = resolve(root, "README.md");
if (existsSync(readmePath)) {
  const content = readFileSync(readmePath, "utf-8");
  check("README contains competition warning",
    content.includes("不能用于比赛") ||
    content.includes("不得用于比赛") ||
    content.includes("Not competition-ready")
  );
} else {
  check("README exists", false);
}

// 2. Lab 文档
console.log("\n[Lab Documents]");
check("LAB_TEST_READINESS_CHECKLIST.md exists", existsSync(resolve(root, "docs/qc/LAB_TEST_READINESS_CHECKLIST.md")));
check("MANUAL_LAB_NETWORK_TEST_HARNESS.md exists", existsSync(resolve(root, "docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md")));
check("LAB_TEST_LOG_TEMPLATE.md exists", existsSync(resolve(root, "docs/lab/LAB_TEST_LOG_TEMPLATE.md")));
check("LAB_NETWORK_ROLLBACK_PLAN.md exists", existsSync(resolve(root, "docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md")));

// 3. QC 脚本
console.log("\n[QC Scripts]");
const pkgPath = resolve(root, "package.json");
if (existsSync(pkgPath)) {
  const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
  check("qc:network-gate script exists", !!pkg.scripts?.["qc:network-gate"]);
  check("qc:tauri-env script exists", !!pkg.scripts?.["qc:tauri-env"]);
  check("lab:env-check script exists", !!pkg.scripts?.["lab:env-check"]);
  check("lab:preflight script exists", !!pkg.scripts?.["lab:preflight"]);
} else {
  check("package.json exists", false);
}

// 4. 安全文档检查
console.log("\n[Safety Documents]");
check("TAURI_UBUNTU_22_04_SETUP.md exists", existsSync(resolve(root, "docs/platform/TAURI_UBUNTU_22_04_SETUP.md")));

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL, ${warnings} WARNING ===`);

if (failed > 0) {
  console.log("\nFAILED: Lab preflight check failed.");
  process.exit(1);
} else {
  console.log("\nPASSED: Lab preflight check passed.");
  process.exit(0);
}
