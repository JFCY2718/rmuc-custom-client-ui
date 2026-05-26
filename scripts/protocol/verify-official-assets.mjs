/**
 * 官方协议资料完整性检查脚本
 *
 * 检查：
 * 1. docs/official/ 目录结构
 * 2. 工作表文件存在性
 * 3. 资料清单完整性
 * 4. officialProtocolStatus.ts 与工作表一致性
 */

import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..", "..");

let errors = 0;
let warnings = 0;

function check(required, description) {
  if (required) {
    console.log(`  PASS: ${description}`);
  } else {
    console.error(`  FAIL: ${description}`);
    errors++;
  }
}

function warn(condition, description) {
  if (condition) {
    console.log(`  PASS: ${description}`);
  } else {
    console.warn(`  WARN: ${description}`);
    warnings++;
  }
}

// 1. 目录结构
console.log("\n=== 目录结构 ===");
const dirs = [
  "docs/official",
  "docs/official/assets",
  "docs/official/worksheets",
  "docs/official/extracted",
];
for (const dir of dirs) {
  check(existsSync(join(rootDir, dir)), `${dir} 目录存在`);
}

// 2. 工作表文件
console.log("\n=== 工作表文件 ===");
const worksheets = [
  "docs/official/README.md",
  "docs/official/assets/OFFICIAL_ASSET_INVENTORY.md",
  "docs/official/worksheets/TOPIC_AUDIT_WORKSHEET.md",
  "docs/official/worksheets/PROTO_MESSAGE_AUDIT_WORKSHEET.md",
  "docs/official/worksheets/MAPPER_AUDIT_WORKSHEET.md",
];
for (const file of worksheets) {
  check(existsSync(join(rootDir, file)), `${file} 存在`);
}

// 3. 资料清单条目
console.log("\n=== 资料清单 ===");
const inventoryPath = join(rootDir, "docs/official/assets/OFFICIAL_ASSET_INVENTORY.md");
if (existsSync(inventoryPath)) {
  const content = readFileSync(inventoryPath, "utf-8");
  const entryCount = (content.match(/^\| \d+ /gm) || []).length;
  check(entryCount >= 4, `资料清单至少 4 条目（当前 ${entryCount} 条）`);
} else {
  console.error("  FAIL: 资料清单文件不存在，跳过条目检查");
  errors++;
}

// 4. Topic 审计工作表条目
console.log("\n=== Topic 审计工作表 ===");
const topicWsPath = join(rootDir, "docs/official/worksheets/TOPIC_AUDIT_WORKSHEET.md");
if (existsSync(topicWsPath)) {
  const content = readFileSync(topicWsPath, "utf-8");
  const entryCount = (content.match(/^\| \d+ /gm) || []).length;
  check(entryCount >= 13, `Topic 工作表至少 13 条消息（当前 ${entryCount} 条）`);
} else {
  console.error("  FAIL: Topic 审计工作表不存在，跳过条目检查");
  errors++;
}

// 5. Proto Message 审计工作表条目
console.log("\n=== Proto Message 审计工作表 ===");
const protoWsPath = join(rootDir, "docs/official/worksheets/PROTO_MESSAGE_AUDIT_WORKSHEET.md");
if (existsSync(protoWsPath)) {
  const content = readFileSync(protoWsPath, "utf-8");
  const entryCount = (content.match(/^\| \d+ /gm) || []).length;
  check(entryCount >= 14, `Proto 工作表至少 14 条消息（当前 ${entryCount} 条）`);
} else {
  console.error("  FAIL: Proto Message 审计工作表不存在，跳过条目检查");
  errors++;
}

// 6. officialProtocolStatus.ts 条目数
console.log("\n=== 协议状态数据 ===");
const statusPath = join(rootDir, "src/protocol/official/officialProtocolStatus.ts");
if (existsSync(statusPath)) {
  const content = readFileSync(statusPath, "utf-8");
  const entryCount = (content.match(/^\s+name:/gm) || []).length;
  check(entryCount >= 14, `officialProtocolStatus 至少 14 条目（当前 ${entryCount} 条）`);
} else {
  console.error("  FAIL: officialProtocolStatus.ts 不存在");
  errors++;
}

// 7. Grounding doc
console.log("\n=== Grounding 文档 ===");
const groundingPath = join(rootDir, "docs/protocol/OFFICIAL_PROTOCOL_GROUNDING.md");
check(existsSync(groundingPath), "OFFICIAL_PROTOCOL_GROUNDING.md 存在");

// Summary
console.log("\n=== Summary ===");
console.log(`Errors: ${errors}`);
console.log(`Warnings: ${warnings}`);

if (errors > 0) {
  console.error("\nFAILED: 官方协议资料完整性检查未通过");
  process.exit(1);
} else {
  console.log("\nPASSED: 官方协议资料完整性检查通过");
}
