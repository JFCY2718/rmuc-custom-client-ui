/**
 * compare-dev-and-official-candidate-proto.mjs
 *
 * 比较 dev proto 和 official-candidate proto。
 * 不依赖第三方库，不连接网络。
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

console.log("=== Dev vs Official-Candidate Proto Comparison ===\n");

// 1. 读取两个 proto 文件
const devPath = resolve(root, "src/protocol/protobuf/schema-draft/dev/rmuc_dev_candidate.proto");
const offPath = resolve(root, "src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto");

check("dev proto exists", existsSync(devPath));
check("official-candidate proto exists", existsSync(offPath));

if (!existsSync(devPath) || !existsSync(offPath)) {
  console.log("\nFAILED: One or both proto files not found.");
  process.exit(1);
}

const devContent = readFileSync(devPath, "utf-8");
const offContent = readFileSync(offPath, "utf-8");

// 2. 提取消息名
function extractMessages(content) {
  const matches = content.match(/^message (\w+)/gm);
  if (!matches) return [];
  return matches.map(m => m.replace("message ", ""));
}

const devMessages = extractMessages(devContent);
const offMessages = extractMessages(offContent);

console.log(`\n[Message Counts]`);
console.log(`  dev message count: ${devMessages.length}`);
console.log(`  official-candidate message count: ${offMessages.length}`);

// 3. 比较
const devSet = new Set(devMessages);
const offSet = new Set(offMessages);

const shared = devMessages.filter(m => offSet.has(m));
const offOnly = offMessages.filter(m => !devSet.has(m));
const devOnly = devMessages.filter(m => !offSet.has(m));

console.log(`\n[Shared Messages] (${shared.length})`);
for (const msg of shared) {
  console.log(`  ${msg}`);
}

console.log(`\n[Official-Candidate Only] (${offOnly.length})`);
for (const msg of offOnly) {
  console.log(`  ${msg}`);
}

console.log(`\n[Dev Only] (${devOnly.length})`);
for (const msg of devOnly) {
  console.log(`  ${msg}`);
}

// 4. 检查核心消息
console.log("\n[Core Message Check]");
const coreMessages = [
  "GameStatus",
  "GlobalUnitStatus",
  "RobotDynamicStatus",
  "RobotPosition",
  "Event",
  "PenaltyInfo",
  "MapClickCmd",
  "RobotPerformanceSelectionCommand",
  "DartCommand",
  "SentryCtrlCommand",
  "AirSupportCommand",
];

for (const msg of coreMessages) {
  check(`official-candidate contains ${msg}`, offSet.has(msg));
}

// 5. Warnings
if (offMessages.length < devMessages.length) {
  warn("count", `official-candidate (${offMessages.length}) has fewer messages than dev (${devMessages.length})`);
}

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL, ${warnings} WARNING ===`);

if (failed > 0) {
  console.log("\nFAILED: Proto comparison failed.");
  process.exit(1);
} else {
  console.log("\nPASSED: Proto comparison passed.");
  process.exit(0);
}
