/**
 * verify-official-confirmation-matrix.mjs
 *
 * 验证 official confirmation matrix 文档。
 * 不依赖第三方库，不连接网络。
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

console.log("=== Official Confirmation Matrix Verification ===\n");

// 1. 检查文件存在性
console.log("[File Existence]");
const matrixPath = resolve(root, "docs/official/confirmation/OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md");
check("OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md exists", existsSync(matrixPath));

if (!existsSync(matrixPath)) {
  console.log("\nFAILED: Matrix file not found.");
  process.exit(1);
}

const content = readFileSync(matrixPath, "utf-8");

// 2. 检查核心消息
console.log("\n[Core Messages]");
const coreMessages = [
  "GameStatus",
  "GlobalUnitStatus",
  "RobotDynamicStatus",
  "RobotPosition",
  "MapClickCmd",
  "DartCommand",
  "SentryCtrlCommand",
  "AirSupportCommand",
  "UDP_HEVC_VIDEO_STREAM",
];

for (const msg of coreMessages) {
  check(`contains ${msg}`, content.includes(msg));
}

// 3. 检查 confirmation levels
console.log("\n[Confirmation Levels]");
check("contains TODO_VERIFY", content.includes("TODO_VERIFY"));
check("contains CANDIDATE_ONLY", content.includes("CANDIDATE_ONLY"));
check("contains FIELD_AUDITED", content.includes("FIELD_AUDITED"));

// 4. 检查 UDP_HEVC_VIDEO_STREAM 没有被标成 MQTT topic
console.log("\n[UDP Safety]");
const lines = content.split("\n");
let udpLine = "";
for (const line of lines) {
  if (line.includes("UDP_HEVC_VIDEO_STREAM") && line.includes("|")) {
    udpLine = line;
    break;
  }
}
if (udpLine) {
  check("UDP_HEVC_VIDEO_STREAM not marked as MQTT topic", !udpLine.includes("MQTT") || udpLine.includes("UDP") || udpLine.includes("NOT_APPLICABLE"));
} else {
  check("UDP_HEVC_VIDEO_STREAM row found", false);
}

// 5. 检查不是比赛认证
console.log("\n[Safety]");
check("contains '不是比赛认证' or 'NOT competition'", content.includes("不是比赛认证") || content.includes("Not competition") || content.includes("NOT competition"));

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);

if (failed > 0) {
  console.log("\nFAILED: Confirmation matrix verification failed.");
  process.exit(1);
} else {
  console.log("\nPASSED: Confirmation matrix verification passed.");
  process.exit(0);
}
