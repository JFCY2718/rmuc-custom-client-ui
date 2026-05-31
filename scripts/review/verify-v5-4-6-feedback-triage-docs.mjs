#!/usr/bin/env node

/**
 * verify-v5-4-6-feedback-triage-docs.mjs
 *
 * 验证 v5.4.6 Feedback Triage Docs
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

console.log('🔍 验证 v5.4.6 Feedback Triage Docs...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'docs/operator/OPERATOR_FEEDBACK_RESULT_V5_4_6.md')), 'OPERATOR_FEEDBACK_RESULT_V5_4_6.md 存在');
check(existsSync(join(ROOT, 'docs/operator/HUD_USABILITY_ISSUE_REGISTER_V5_4_6.md')), 'HUD_USABILITY_ISSUE_REGISTER_V5_4_6.md 存在');
check(existsSync(join(ROOT, 'docs/operator/HUD_USABILITY_FIX_PLAN_V5_4_6.md')), 'HUD_USABILITY_FIX_PLAN_V5_4_6.md 存在');
check(existsSync(join(ROOT, 'docs/operator/PRESET_FEEDBACK_SUMMARY_V5_4_6.md')), 'PRESET_FEEDBACK_SUMMARY_V5_4_6.md 存在');
check(existsSync(join(ROOT, 'docs/operator/ALERT_PRIORITY_FEEDBACK_SUMMARY_V5_4_6.md')), 'ALERT_PRIORITY_FEEDBACK_SUMMARY_V5_4_6.md 存在');
check(existsSync(join(ROOT, 'docs/release/V5_4_6_OPERATOR_FEEDBACK_TRIAGE_HUD_FIX_PLAN.md')), 'release 文档存在');
check(existsSync(join(ROOT, 'docs/official/v5/V5_4_6_OPERATOR_FEEDBACK_TRIAGE_HUD_FIX_PLAN.md')), 'official v5 文档存在');

// 2. 检查文档内容
console.log('\n📄 检查文档内容...');
const feedbackResult = readFileSync(join(ROOT, 'docs/operator/OPERATOR_FEEDBACK_RESULT_V5_4_6.md'), 'utf-8');
check(feedbackResult.includes('WAITING_FOR_OPERATOR_INPUT'), '文档包含 WAITING_FOR_OPERATOR_INPUT');
check(feedbackResult.includes('no real network') || feedbackResult.includes('不接真实'), '文档包含 no real network');
check(feedbackResult.includes('not competition') || feedbackResult.includes('不比赛可用'), '文档包含 not competition usable');
check(feedbackResult.includes('no fake feedback') || feedbackResult.includes('不伪造') || feedbackResult.includes('不伪造反馈'), '文档包含 no fake feedback');
check(feedbackResult.includes('no UI fixes until operator feedback') || feedbackResult.includes('没有人工反馈时不做 UI 修复'), '文档包含 no UI fixes until operator feedback');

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
  console.log('\n✅ 所有检查通过，v5.4.6 Feedback Triage Docs 完整！');
  process.exit(0);
}
