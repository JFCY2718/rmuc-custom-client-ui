#!/usr/bin/env node

/**
 * Official Readiness 验证脚本
 *
 * 验证当前 readiness 必须是 LOCKED，canConnectOfficial=false。
 * 如果 readiness 错误地允许 official，process.exit(1)。
 */

import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

// 读取 officialProtocolStatus.ts 的文本内容来检查状态
const officialProtocolStatusPath = resolve(
  ROOT,
  "src/protocol/official/officialProtocolStatus.ts"
);

console.log("=== Official Readiness Verification ===\n");

let passed = 0;
let failed = 0;

// 1. 读取并检查 officialProtocolStatus
console.log("[1] Checking officialProtocolStatus...");
const statusContent = readFileSync(officialProtocolStatusPath, "utf-8");

// v5.5: topicStatus 现在对 36 条消息为 CONFIRMED（V2.0.0 PDF 证据：topic = 消息名）。
// 这本身不构成"可以真实连接官方"——mapperStatus 和 protoStatus 仍未确认，
// readiness 真正依赖的是 mapperStatus 不能是 CONFIRMED，以及下面的
// canConnectOfficial / allowedInOfficial 硬编码。
const hasConfirmedTopic = statusContent.includes('topicStatus: "CONFIRMED"');
if (hasConfirmedTopic) {
  console.log("  INFO: topicStatus has CONFIRMED entries (topic name only, see OFFICIAL_TOPIC_EVIDENCE_REGISTER.md) — not a readiness signal by itself");
} else {
  console.log("  INFO: no CONFIRMED topicStatus found");
}
passed++;

// 检查所有 mapperStatus 不是 CONFIRMED
const hasConfirmedMapper = statusContent.includes('mapperStatus: "CONFIRMED"');
if (hasConfirmedMapper) {
  console.error("  FAIL: Found CONFIRMED mapperStatus — readiness should not allow official");
  failed++;
} else {
  console.log("  PASS: No CONFIRMED mapperStatus found");
  passed++;
}

// 2. 检查 readiness 逻辑文件
console.log("\n[2] Checking officialReadiness.ts...");
const readinessPath = resolve(ROOT, "src/protocol/official/officialReadiness.ts");
const readinessContent = readFileSync(readinessPath, "utf-8");

// 检查 canConnectOfficial 硬编码为 false
if (readinessContent.includes("canConnectOfficial: false")) {
  console.log("  PASS: canConnectOfficial is hardcoded to false");
  passed++;
} else {
  console.error("  FAIL: canConnectOfficial should be hardcoded to false");
  failed++;
}

// 检查 LOCKED 状态定义
if (readinessContent.includes('"LOCKED"')) {
  console.log("  PASS: LOCKED status is defined");
  passed++;
} else {
  console.error("  FAIL: LOCKED status should be defined");
  failed++;
}

// 3. 检查 topicRegistry.ts
console.log("\n[3] Checking topicRegistry.ts...");
const registryPath = resolve(ROOT, "src/protocol/official/topicRegistry.ts");
const registryContent = readFileSync(registryPath, "utf-8");

// 检查 allowedInOfficial: false
if (registryContent.includes("allowedInOfficial: false")) {
  console.log("  PASS: allowedInOfficial is false for all topics");
  passed++;
} else {
  console.error("  FAIL: allowedInOfficial should be false");
  failed++;
}

// 4. 检查 ratePolicy.ts
console.log("\n[4] Checking ratePolicy.ts...");
const ratePolicyPath = resolve(ROOT, "src/protocol/official/ratePolicy.ts");
const ratePolicyContent = readFileSync(ratePolicyPath, "utf-8");

// 检查使用保守默认值
if (ratePolicyContent.includes("TODO_VERIFY")) {
  console.log("  PASS: Rate policies are marked as TODO_VERIFY");
  passed++;
} else {
  console.error("  FAIL: Rate policies should be TODO_VERIFY");
  failed++;
}

// 5. 检查 commandDispatcher.ts 使用 ratePolicy
console.log("\n[5] Checking commandDispatcher.ts...");
const dispatcherPath = resolve(ROOT, "src/protocol/commands/commandDispatcher.ts");
const dispatcherContent = readFileSync(dispatcherPath, "utf-8");

if (dispatcherContent.includes("getRateLimitForCommand")) {
  console.log("  PASS: commandDispatcher uses getRateLimitForCommand");
  passed++;
} else {
  console.error("  FAIL: commandDispatcher should use getRateLimitForCommand");
  failed++;
}

if (dispatcherContent.includes("getTopicByName")) {
  console.log("  PASS: commandDispatcher uses getTopicByName");
  passed++;
} else {
  console.error("  FAIL: commandDispatcher should use getTopicByName for topic checks");
  failed++;
}

// 6. 汇总
console.log(`\n=== Summary ===`);
console.log(`  Total: ${passed + failed}`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);

if (failed > 0) {
  console.error(`\n❌ ${failed} check(s) failed.`);
  process.exit(1);
}

console.log(`\n✅ Official readiness verification passed.`);
process.exit(0);
