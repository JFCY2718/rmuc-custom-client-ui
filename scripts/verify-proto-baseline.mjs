/**
 * ProtoBuf 基线检查脚本
 *
 * 检查官方 .proto 文件目录状态。
 * 不依赖第三方库，不校验 proto 语法。
 */

import { readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const officialDir = join(__dirname, "..", "src", "protocol", "protobuf", "official");

if (!existsSync(officialDir)) {
  console.error(`ERROR: Official .proto directory not found: ${officialDir}`);
  process.exit(1);
}

const files = readdirSync(officialDir).filter((f) => f.endsWith(".proto"));

if (files.length === 0) {
  console.warn(
    "WARNING: No official .proto files found. Protocol codec remains placeholder."
  );
  console.warn(`  Expected location: ${officialDir}`);
  console.warn(
    "  Please obtain .proto files from RoboMaster 2026 Communication Protocol V1.3.1."
  );
} else {
  console.log(`Found ${files.length} official .proto file(s):`);
  for (const file of files) {
    console.log(`  - ${file}`);
  }
}

console.log("\nProtoBuf baseline check complete.");
