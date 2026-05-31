#!/usr/bin/env node

/**
 * verify-v5-4-5-operator-usability-docs.mjs
 *
 * 验证 v5.4.5 Operator Usability Docs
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

console.log('🔍 验证 v5.4.5 Operator Usability Docs...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'docs/operator/HUD_USABILITY_ACCEPTANCE_PACK_V5_4_5.md')), 'HUD_USABILITY_ACCEPTANCE_PACK_V5_4_5.md 存在');
check(existsSync(join(ROOT, 'docs/operator/OPERATOR_5_MINUTE_DEMO_SCRIPT_V5_4_5.md')), 'OPERATOR_5_MINUTE_DEMO_SCRIPT_V5_4_5.md 存在');
check(existsSync(join(ROOT, 'docs/operator/SCENARIO_PLAYBACK_ACCEPTANCE_CHECKLIST_V5_4_5.md')), 'SCENARIO_PLAYBACK_ACCEPTANCE_CHECKLIST_V5_4_5.md 存在');
check(existsSync(join(ROOT, 'docs/operator/PRESET_SELECTION_GUIDE_V5_4_5.md')), 'PRESET_SELECTION_GUIDE_V5_4_5.md 存在');
check(existsSync(join(ROOT, 'docs/operator/ALERT_PRIORITY_REVIEW_CHECKLIST_V5_4_5.md')), 'ALERT_PRIORITY_REVIEW_CHECKLIST_V5_4_5.md 存在');
check(existsSync(join(ROOT, 'docs/operator/HUD_SCREENSHOT_CHECKLIST_V5_4_5.md')), 'HUD_SCREENSHOT_CHECKLIST_V5_4_5.md 存在');
check(existsSync(join(ROOT, 'docs/operator/OPERATOR_FEEDBACK_FORM_V5_4_5.md')), 'OPERATOR_FEEDBACK_FORM_V5_4_5.md 存在');
check(existsSync(join(ROOT, 'docs/release/V5_4_5_OPERATOR_REVIEW_HUD_USABILITY_ACCEPTANCE.md')), 'release 文档存在');
check(existsSync(join(ROOT, 'docs/official/v5/V5_4_5_OPERATOR_REVIEW_HUD_USABILITY_ACCEPTANCE.md')), 'official v5 文档存在');

// 2. 检查文档内容
console.log('\n📄 检查文档内容...');
const acceptanceDoc = readFileSync(join(ROOT, 'docs/operator/HUD_USABILITY_ACCEPTANCE_PACK_V5_4_5.md'), 'utf-8');
const acceptanceDocLower = acceptanceDoc.toLowerCase();
check(acceptanceDocLower.includes('no real network') || acceptanceDocLower.includes('不接真实'), '文档包含 no real network');
check(acceptanceDocLower.includes('mock') || acceptanceDocLower.includes('dry-run'), '文档包含 mock / dry-run');
check(acceptanceDocLower.includes('not competition') || acceptanceDocLower.includes('不比赛可用'), '文档包含 not competition usable');
check(acceptanceDocLower.includes('5-minute demo') || acceptanceDocLower.includes('5 分钟演示'), '文档包含 5-minute demo');
check(acceptanceDocLower.includes('operator feedback') || acceptanceDocLower.includes('操作手反馈'), '文档包含 operator feedback');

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
  console.log('\n✅ 所有检查通过，v5.4.5 Operator Usability Docs 完整！');
  process.exit(0);
}
