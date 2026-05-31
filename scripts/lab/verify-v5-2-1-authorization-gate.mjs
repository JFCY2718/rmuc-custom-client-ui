#!/usr/bin/env node

/**
 * verify-v5-2-1-authorization-gate.mjs
 *
 * 验证 v5.2.1 Authorization Gate
 *
 * 版本：v5.2.1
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

console.log('🔍 验证 v5.2.1 Authorization Gate...\n');

// 1. 检查文档存在
console.log('📁 检查文档存在...');
check(existsSync(join(ROOT, 'docs/lab/v5.2.1/MANUAL_LAB_AUTHORIZATION_GATE.md')), 'MANUAL_LAB_AUTHORIZATION_GATE.md 存在');
check(existsSync(join(ROOT, 'docs/lab/authorization/MANUAL_LAB_AUTHORIZATION_CHECKLIST.md')), 'MANUAL_LAB_AUTHORIZATION_CHECKLIST.md 存在');
check(existsSync(join(ROOT, 'docs/lab/session/LAB_SESSION_MANIFEST_TEMPLATE.md')), 'LAB_SESSION_MANIFEST_TEMPLATE.md 存在');
check(existsSync(join(ROOT, 'docs/release/V5_2_1_MANUAL_LAB_AUTHORIZATION_GATE.md')), 'release 文档存在');
check(existsSync(join(ROOT, 'docs/official/v5/V5_2_1_MANUAL_LAB_AUTHORIZATION_GATE.md')), 'official v5 文档存在');

// 2. 检查状态模型存在
console.log('\n📄 检查状态模型...');
check(existsSync(join(ROOT, 'src/protocol/official/manualLabAuthorization.ts')), 'manualLabAuthorization.ts 存在');

// 3. 检查状态模型内容
if (existsSync(join(ROOT, 'src/protocol/official/manualLabAuthorization.ts'))) {
  const authorization = readFileSync(join(ROOT, 'src/protocol/official/manualLabAuthorization.ts'), 'utf-8');
  check(authorization.includes('authorizationLevel: "NO_AUTHORIZATION"'), 'manualLabAuthorization.ts 包含 authorizationLevel: "NO_AUTHORIZATION"');
  check(authorization.includes('requiresExplicitUserAuthorization: true'), 'manualLabAuthorization.ts 包含 requiresExplicitUserAuthorization: true');
  check(authorization.includes('canConnectOfficial: false'), 'manualLabAuthorization.ts 包含 canConnectOfficial: false');
  check(authorization.includes('canOpenNetworkSockets: false'), 'manualLabAuthorization.ts 包含 canOpenNetworkSockets: false');
  check(authorization.includes('canUseInCompetition: false'), 'manualLabAuthorization.ts 包含 canUseInCompetition: false');
  check(authorization.includes('publishAllowed: false'), 'manualLabAuthorization.ts 包含 publishAllowed: false');
  check(authorization.includes('hevcDecodeAllowed: false'), 'manualLabAuthorization.ts 包含 hevcDecodeAllowed: false');
  check(authorization.includes('我确认当前处于授权实验室环境'), 'manualLabAuthorization.ts 包含授权语句');
} else {
  for (let i = 0; i < 8; i++) {
    check(false, `manualLabAuthorization.ts 检查 ${i + 1}`);
  }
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
  console.log('\n✅ 所有检查通过，v5.2.1 Authorization Gate 完整！');
  process.exit(0);
}
