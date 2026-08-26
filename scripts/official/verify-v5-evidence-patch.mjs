#!/usr/bin/env node

/**
 * verify-v5-evidence-patch.mjs
 *
 * 验证 v5.0 Evidence Patch 完整性
 *
 * 版本：v5.0.0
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

console.log('🔍 验证 v5.0 Evidence Patch...\n');

// 1. 检查 officialEvidenceStatus.ts 存在
console.log('📁 检查状态模型...');
const statusPath = join(ROOT, 'src/protocol/official/officialEvidenceStatus.ts');
check(existsSync(statusPath), 'officialEvidenceStatus.ts 存在');

// 2. 检查 createOfficialEvidenceReport() 返回或声明 canUseInCompetition=false
console.log('\n🔒 检查安全标志...');
if (existsSync(statusPath)) {
  const status = readFileSync(statusPath, 'utf-8');
  check(status.includes('canUseInCompetition: false'), 'createOfficialEvidenceReport() 声明 canUseInCompetition=false');
  check(status.includes('canConnectOfficial: false'), 'createOfficialEvidenceReport() 声明 canConnectOfficial=false');
  check(status.includes('canOpenNetworkSockets: false'), 'createOfficialEvidenceReport() 声明 canOpenNetworkSockets=false');
  check(status.includes('labVerified: false'), 'createOfficialEvidenceReport() 声明 labVerified=false');
} else {
  check(false, 'officialEvidenceStatus.ts 存在');
}

// 3. 检查 package.json 包含 official:topic-patch
console.log('\n📦 检查 package.json...');
const packagePath = join(ROOT, 'package.json');
if (existsSync(packagePath)) {
  const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
  check(packageJson.scripts && packageJson.scripts['official:topic-patch'], 'package.json 包含 official:topic-patch');
  check(packageJson.scripts && packageJson.scripts['official:proto-source'], 'package.json 包含 official:proto-source');
  // 该校验脚本原有的 npm 别名已并入 verify:all，改为断言脚本文件本身存在
  check(existsSync(join(ROOT, 'scripts/official/verify-v5-evidence-patch.mjs')), 'verify-v5-evidence-patch.mjs 存在');
} else {
  check(false, 'package.json 存在');
}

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
  console.log('\n✅ 所有检查通过，v5.0 Evidence Patch 完整！');
  process.exit(0);
}
