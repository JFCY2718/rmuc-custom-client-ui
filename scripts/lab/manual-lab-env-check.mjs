/**
 * manual-lab-env-check.mjs
 *
 * 手动实验室环境检查脚本。
 * 不依赖第三方库，不连接网络，不打开 socket。
 *
 * 检查 RMUC_ALLOW_LAB_NETWORK 环境变量。
 * 即使 token 有效，也不得执行真实网络。
 * token 无效时 exit code 0，只输出 "manual lab network disabled"。
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "../..");

const ENV_KEY = "RMUC_ALLOW_LAB_NETWORK";
const VALID_TOKEN = "I_UNDERSTAND_THIS_IS_LAB_ONLY";

console.log("=== Manual Lab Environment Check ===\n");

// 1. 检查环境变量
const tokenPresent = ENV_KEY in process.env;
const tokenValue = process.env[ENV_KEY] || "";
const tokenValid = tokenValue === VALID_TOKEN;

console.log(`[Environment Token]`);
console.log(`  Token present: ${tokenPresent}`);
console.log(`  Token valid: ${tokenValid}`);

if (tokenPresent && !tokenValid) {
  console.log(`  WARNING: Token present but value is incorrect`);
}

// 2. 检查 git 信息
console.log(`\n[Git Info]`);
try {
  const commit = execSync("git rev-parse --short HEAD", { encoding: "utf-8", timeout: 5000, cwd: root }).trim();
  console.log(`  Commit: ${commit}`);
} catch {
  console.log(`  Commit: unknown (git not available)`);
}

try {
  const tag = execSync("git describe --tags --exact-match 2>/dev/null || echo 'no tag'", { encoding: "utf-8", timeout: 5000, cwd: root }).trim();
  console.log(`  Tag: ${tag}`);
} catch {
  console.log(`  Tag: unknown`);
}

// 3. 检查 package.json
console.log(`\n[Package Scripts]`);
const pkgPath = resolve(root, "package.json");
if (existsSync(pkgPath)) {
  const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
  const hasNetworkGate = !!pkg.scripts?.["qc:network-gate"];
  console.log(`  qc:network-gate exists: ${hasNetworkGate}`);
} else {
  console.log(`  WARNING: package.json not found`);
}

// 4. 输出结果
console.log(`\n=== Result ===`);
if (!tokenPresent || !tokenValid) {
  console.log("Manual lab network disabled.");
  console.log("To enable, set:");
  console.log(`  export ${ENV_KEY}=${VALID_TOKEN}`);
  process.exit(0);
} else {
  console.log("Manual lab network token is VALID.");
  console.log("WARNING: This does NOT execute any real network operations.");
  console.log("Real network tests require additional manual steps.");
  process.exit(0);
}
