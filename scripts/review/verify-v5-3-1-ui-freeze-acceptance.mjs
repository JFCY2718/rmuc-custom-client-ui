#!/usr/bin/env node

/**
 * verify-v5-3-1-ui-freeze-acceptance.mjs
 *
 * 验证 v5.3.1 UI Freeze Acceptance Pack
 *
 * 版本：v5.3.1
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

console.log('🔍 验证 v5.3.1 UI Freeze Acceptance Pack...\n');

// 1. 检查文档存在
console.log('📁 检查文档存在...');
check(existsSync(join(ROOT, 'docs/lab/v5.3.1/UI_FREEZE_ACCEPTANCE_PACK.md')), 'UI_FREEZE_ACCEPTANCE_PACK.md 存在');
check(existsSync(join(ROOT, 'docs/operator/OPERATOR_REVIEW_GUIDE_V5_3_1.md')), 'OPERATOR_REVIEW_GUIDE_V5_3_1.md 存在');
check(existsSync(join(ROOT, 'docs/review/UI_SCREENSHOT_CHECKLIST_V5_3_1.md')), 'UI_SCREENSHOT_CHECKLIST_V5_3_1.md 存在');
check(existsSync(join(ROOT, 'docs/review/NO_REAL_NETWORK_UI_SAFETY_CHECKLIST_V5_3_1.md')), 'NO_REAL_NETWORK_UI_SAFETY_CHECKLIST_V5_3_1.md 存在');
check(existsSync(join(ROOT, 'docs/release/V5_3_1_OPERATOR_REVIEW_UI_FREEZE.md')), 'release 文档存在');
check(existsSync(join(ROOT, 'docs/official/v5/V5_3_1_OPERATOR_REVIEW_UI_FREEZE.md')), 'official v5 文档存在');

// 2. 检查文档内容
console.log('\n📄 检查文档内容...');
const acceptanceDoc = readFileSync(join(ROOT, 'docs/lab/v5.3.1/UI_FREEZE_ACCEPTANCE_PACK.md'), 'utf-8');
const acceptanceDocLower = acceptanceDoc.toLowerCase();
check(acceptanceDocLower.includes('v5.3.1'), '文档包含 v5.3.1');
check(acceptanceDocLower.includes('operator review'), '文档包含 Operator Review');
check(acceptanceDocLower.includes('ui freeze'), '文档包含 UI Freeze');
check(acceptanceDoc.includes('AWAITING_EXPLICIT_AUTHORIZATION'), '文档包含 AWAITING_EXPLICIT_AUTHORIZATION');
check(acceptanceDoc.includes('DRY_RUN_ONLY'), '文档包含 DRY_RUN_ONLY');
check(acceptanceDoc.includes('canConnectOfficial=false'), '文档包含 canConnectOfficial=false');
check(acceptanceDoc.includes('canOpenNetworkSockets=false'), '文档包含 canOpenNetworkSockets=false');
check(acceptanceDoc.includes('canUseInCompetition=false'), '文档包含 canUseInCompetition=false');
check(acceptanceDocLower.includes('publish') && (acceptanceDocLower.includes('forbidden') || acceptanceDocLower.includes('禁止') || acceptanceDocLower.includes('不得')), '文档包含 publish forbidden');
check(acceptanceDocLower.includes('hevc') && (acceptanceDocLower.includes('forbidden') || acceptanceDocLower.includes('禁止') || acceptanceDocLower.includes('不得')), '文档包含 HEVC decode forbidden');
check(acceptanceDocLower.includes('competition') && (acceptanceDocLower.includes('forbidden') || acceptanceDocLower.includes('禁止') || acceptanceDocLower.includes('不得')), '文档包含 Competition use forbidden');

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
  console.log('\n✅ 所有检查通过，v5.3.1 UI Freeze Acceptance Pack 完整！');
  process.exit(0);
}
