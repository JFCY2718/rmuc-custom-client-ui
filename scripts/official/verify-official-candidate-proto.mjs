/**
 * verify-official-candidate-proto.mjs
 *
 * 验证 official-candidate proto schema。
 * 不依赖第三方库，不连接网络。
 * 使用纯文本检查。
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

console.log("=== Official Candidate Proto Verification ===\n");

// 1. 检查文件存在性
console.log("[File Existence]");
const protoPath = resolve(root, "src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto");
check("rmuc_official_candidate.proto exists", existsSync(protoPath));

if (!existsSync(protoPath)) {
  console.log("\nFAILED: Proto file not found.");
  process.exit(1);
}

const content = readFileSync(protoPath, "utf-8");

// 2. 检查语法和包名
console.log("\n[Syntax and Package]");
check('syntax = "proto3"', content.includes('syntax = "proto3"'));
check("package rmuc.official_candidate", content.includes("package rmuc.official_candidate"));

// 3. 检查安全声明
console.log("\n[Safety Declarations]");
check("contains 'NOT an official .proto'", content.includes("NOT an official .proto"));
check("contains 'Do NOT use for competition'", content.includes("Do NOT use for competition"));
check("contains 'Do NOT move to'", content.includes("Do NOT move to"));

// 4. 检查核心消息
console.log("\n[Core Messages]");
const coreMessages = [
  "message GameStatus",
  "message GlobalUnitStatus",
  "message RobotDynamicStatus",
  "message RobotPosition",
  "message Event",
  "message PenaltyInfo",
  "message MapClickCmd",
  "message RobotPerformanceSelectionCommand",
  "message DartCommand",
  "message SentryCtrlCommand",
  "message AirSupportCommand",
];

for (const msg of coreMessages) {
  check(`contains ${msg}`, content.includes(msg));
}

// 5. 统计消息数量
console.log("\n[Message Count]");
const messageMatches = content.match(/^message \w+/gm);
const messageCount = messageMatches ? messageMatches.length : 0;
console.log(`  INFO: message count = ${messageCount}`);
check("message count >= 20", messageCount >= 20);

// 6. 检查 candidate-only 注释
console.log("\n[Candidate-Only Annotations]");
check("contains 'candidate-only field number'", content.includes("candidate-only field number"));

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);

if (failed > 0) {
  console.log("\nFAILED: Official candidate proto verification failed.");
  process.exit(1);
} else {
  console.log("\nPASSED: Official candidate proto verification passed.");
  process.exit(0);
}
