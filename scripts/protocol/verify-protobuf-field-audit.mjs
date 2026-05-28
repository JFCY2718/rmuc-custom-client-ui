#!/usr/bin/env node

/**
 * ProtoBuf 字段审计一致性检查脚本
 *
 * 检查项目：
 * - PROTOBUF_MESSAGE_FIELDS_V1_3_1.md 存在性
 * - PROTO_MESSAGE_AUDIT_WORKSHEET.md 存在性
 * - MAPPER_AUDIT_WORKSHEET.md 存在性
 * - message 小节数量 >= 20
 * - TODO_VERIFY / PARTIAL 警告
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

const FILES = {
  fields: resolve(ROOT, "docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md"),
  protoAudit: resolve(ROOT, "docs/official/worksheets/PROTO_MESSAGE_AUDIT_WORKSHEET.md"),
  mapperAudit: resolve(ROOT, "docs/official/worksheets/MAPPER_AUDIT_WORKSHEET.md"),
};

let exitCode = 0;
const warnings = [];

function checkFileExists(label, filePath) {
  if (existsSync(filePath)) {
    console.log(`  ✓ ${label} 存在`);
    return true;
  } else {
    console.error(`  ✗ ${label} 不存在: ${filePath}`);
    exitCode = 1;
    return false;
  }
}

function countMessageSections(content) {
  const matches = content.match(/^## \d+\.\d+\.\d+\s+/gm);
  return matches ? matches.length : 0;
}

function checkForWarnings(content, filename) {
  const todoMatches = content.match(/TODO_VERIFY/g);
  const partialMatches = content.match(/PARTIAL/g);

  if (todoMatches) {
    warnings.push(`${filename}: 发现 ${todoMatches.length} 处 TODO_VERIFY`);
  }
  if (partialMatches) {
    warnings.push(`${filename}: 发现 ${partialMatches.length} 处 PARTIAL`);
  }
}

console.log("=== ProtoBuf 字段审计一致性检查 ===\n");

// 1. 检查文件存在性
console.log("[1] 检查文件存在性");
const fieldsExist = checkFileExists("PROTOBUF_MESSAGE_FIELDS_V1_3_1.md", FILES.fields);
checkFileExists("PROTO_MESSAGE_AUDIT_WORKSHEET.md", FILES.protoAudit);
checkFileExists("MAPPER_AUDIT_WORKSHEET.md", FILES.mapperAudit);

// 2. 统计 message 小节数量
console.log("\n[2] 统计 message 小节数量");
if (fieldsExist) {
  const content = readFileSync(FILES.fields, "utf-8");
  const messageCount = countMessageSections(content);
  console.log(`  message 小节数量: ${messageCount}`);

  if (messageCount < 20) {
    console.error(`  ✗ message 小节数量不足 20，当前为 ${messageCount}`);
    exitCode = 1;
  } else {
    console.log(`  ✓ message 小节数量 >= 20`);
  }

  checkForWarnings(content, "PROTOBUF_MESSAGE_FIELDS_V1_3_1.md");
}

// 3. 检查其他文件中的警告标记
console.log("\n[3] 检查警告标记");
if (existsSync(FILES.protoAudit)) {
  checkForWarnings(readFileSync(FILES.protoAudit, "utf-8"), "PROTO_MESSAGE_AUDIT_WORKSHEET.md");
}
if (existsSync(FILES.mapperAudit)) {
  checkForWarnings(readFileSync(FILES.mapperAudit, "utf-8"), "MAPPER_AUDIT_WORKSHEET.md");
}

// 4. 输出结果
console.log("\n=== 结果 ===");
if (warnings.length > 0) {
  console.warn("\n⚠️ 警告:");
  for (const w of warnings) {
    console.warn(`  - ${w}`);
  }
}

if (exitCode === 0) {
  console.log("\n✅ ProtoBuf 字段审计一致性检查通过");
} else {
  console.error("\n❌ ProtoBuf 字段审计一致性检查失败");
}

process.exit(exitCode);
