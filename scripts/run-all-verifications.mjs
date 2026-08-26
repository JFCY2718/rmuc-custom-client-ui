#!/usr/bin/env node

/**
 * run-all-verifications.mjs
 *
 * 依次运行 scripts/ 下所有 verify-*.mjs 校验脚本，汇总结果。
 *
 * 这些校验脚本原先每个都在 package.json 里占一个按版本命名的 npm script
 * （official:v5-1-entry-gate、review:v5-4-6-... 之类），随版本累积到几十条。
 * 现在统一由本脚本发现并执行，单个脚本仍可用 `node scripts/<路径>` 直接跑。
 *
 * 不联网，不依赖第三方库。
 */

import { readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, relative, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptsDir, "..");

/** 递归收集所有 verify-*.mjs */
function collect(dir) {
  const found = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      found.push(...collect(full));
    } else if (entry.startsWith("verify-") && entry.endsWith(".mjs")) {
      found.push(full);
    }
  }
  return found;
}

const targets = collect(scriptsDir).sort();

if (targets.length === 0) {
  console.error("未找到任何 verify-*.mjs 脚本");
  process.exit(1);
}

console.log(`=== 运行 ${targets.length} 个校验脚本 ===\n`);

const failures = [];

for (const target of targets) {
  const rel = relative(root, target).replace(/\\/g, "/");
  const result = spawnSync(process.execPath, [target], {
    cwd: root,
    stdio: "inherit",
  });

  if (result.status !== 0) {
    failures.push({ script: rel, status: result.status });
    console.log(`\n--- FAIL ${rel} (exit ${result.status}) ---\n`);
  }
}

console.log("\n" + "=".repeat(60));
console.log(`总计 ${targets.length} 个，失败 ${failures.length} 个`);

if (failures.length > 0) {
  console.log("\n失败清单：");
  for (const failure of failures) {
    console.log(`  - ${failure.script} (exit ${failure.status})`);
  }
  process.exit(1);
}

console.log("全部通过");
