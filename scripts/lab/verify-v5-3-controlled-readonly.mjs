#!/usr/bin/env node

/**
 * verify-v5-3-controlled-readonly.mjs
 *
 * 验证 v5.3.0 Controlled Read-Only
 *
 * 版本：v5.3.0
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

const ROOT = process.cwd();

let passed = 0;
let failed = 0;
const errors = [];

function check(condition, message) {
  if (condition) {
    passed++;
    console.log(`✅ ${message}`);
  } else {
    failed++;
    errors.push(message);
    console.log(`❌ ${message}`);
  }
}

console.log('🔍 验证 v5.3.0 Controlled Read-Only...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'src/protocol/official/controlledReadOnlyLab.ts')), 'controlledReadOnlyLab.ts 存在');
check(existsSync(join(ROOT, 'src/protocol/official/controlledReadOnlyDiagnostics.ts')), 'controlledReadOnlyDiagnostics.ts 存在');

// 2. 检查 controlledReadOnlyLab.ts 内容
console.log('\n📄 检查 controlledReadOnlyLab.ts...');
const lab = readFileSync(join(ROOT, 'src/protocol/official/controlledReadOnlyLab.ts'), 'utf-8');
check(lab.includes('version: "v5.3.0"'), 'controlledReadOnlyLab.ts 包含 version: "v5.3.0"');
check(lab.includes('requiresExplicitUserAuthorization: true'), 'controlledReadOnlyLab.ts 包含 requiresExplicitUserAuthorization: true');
check(lab.includes('canConnectOfficial: false'), 'controlledReadOnlyLab.ts 包含 canConnectOfficial: false');
check(lab.includes('canOpenNetworkSockets: false'), 'controlledReadOnlyLab.ts 包含 canOpenNetworkSockets: false');
check(lab.includes('canUseInCompetition: false'), 'controlledReadOnlyLab.ts 包含 canUseInCompetition: false');
check(lab.includes('labVerified: false'), 'controlledReadOnlyLab.ts 包含 labVerified: false');
check(lab.includes('publishAllowed: false'), 'controlledReadOnlyLab.ts 包含 publishAllowed: false');
check(lab.includes('hevcDecodeAllowed: false'), 'controlledReadOnlyLab.ts 包含 hevcDecodeAllowed: false');
check(lab.includes('executedInThisVersion: false'), 'controlledReadOnlyLab.ts 包含 executedInThisVersion: false');
check(lab.includes('GameStatus'), 'controlledReadOnlyLab.ts 包含 GameStatus');
check(lab.includes('3334'), 'controlledReadOnlyLab.ts 包含 3334');

// 3. 检查 controlledReadOnlyDiagnostics.ts 内容
console.log('\n📄 检查 controlledReadOnlyDiagnostics.ts...');
const diag = readFileSync(join(ROOT, 'src/protocol/official/controlledReadOnlyDiagnostics.ts'), 'utf-8');
check(diag.includes('networkActionExecuted: false'), 'controlledReadOnlyDiagnostics.ts 包含 networkActionExecuted: false');
check(diag.includes('published: false'), 'controlledReadOnlyDiagnostics.ts 包含 mqtt published false');
check(diag.includes('bindAttempted: false'), 'controlledReadOnlyDiagnostics.ts 包含 udp bindAttempted false');
check(diag.includes('decodeAttempted: false'), 'controlledReadOnlyDiagnostics.ts 包含 hevc decodeAttempted false');

// 输出结果
console.log('\n' + '='.repeat(50));
console.log(`📊 验证结果: ${passed} 通过, ${failed} 失败`);

if (failed > 0) {
  console.log('\n❌ 失败项:');
  for (const error of errors) {
    console.log(`   - ${error}`);
  }
  process.exit(1);
} else {
  console.log('\n✅ 所有检查通过，v5.3.0 Controlled Read-Only 完整！');
  process.exit(0);
}
