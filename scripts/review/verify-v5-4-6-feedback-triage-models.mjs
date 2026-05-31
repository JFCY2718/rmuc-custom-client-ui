#!/usr/bin/env node

/**
 * verify-v5-4-6-feedback-triage-models.mjs
 *
 * 验证 v5.4.6 Feedback Triage Models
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

console.log('🔍 验证 v5.4.6 Feedback Triage Models...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudFeedbackTriage.ts')), 'operatorHudFeedbackTriage.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudIssueRegister.ts')), 'operatorHudIssueRegister.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudFixPlan.ts')), 'operatorHudFixPlan.ts 存在');

// 2. 检查 feedback triage 内容
console.log('\n📄 检查 Feedback Triage...');
const feedbackTriage = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudFeedbackTriage.ts'), 'utf-8');
check(feedbackTriage.includes('WAITING_FOR_OPERATOR_INPUT'), 'operatorHudFeedbackTriage 包含 WAITING_FOR_OPERATOR_INPUT');

// 3. 检查 issue register 内容
console.log('\n📄 检查 Issue Register...');
const issueRegister = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudIssueRegister.ts'), 'utf-8');
check(issueRegister.includes('createEmptyOperatorHudIssueRegister'), 'operatorHudIssueRegister 包含 createEmptyOperatorHudIssueRegister');

// 4. 检查 fix plan 内容
console.log('\n📄 检查 Fix Plan...');
const fixPlan = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudFixPlan.ts'), 'utf-8');
check(fixPlan.includes('createEmptyOperatorHudFixPlan'), 'operatorHudFixPlan 包含 createEmptyOperatorHudFixPlan');
check(fixPlan.includes('WAITING_FOR_OPERATOR_FEEDBACK'), 'operatorHudFixPlan 包含 WAITING_FOR_OPERATOR_FEEDBACK');

// 5. 检查组件
console.log('\n🖥️ 检查组件...');
const preview = readFileSync(join(ROOT, 'src/components/OperatorHudPreview/OperatorHudPreview.tsx'), 'utf-8');
check(preview.includes('Operator Feedback Triage'), 'OperatorHudPreview 包含 Operator Feedback Triage');
check(preview.includes('feedbackTriageReport') || preview.includes('WAITING_FOR_OPERATOR_INPUT'), 'OperatorHudPreview 包含 feedback triage');
check(preview.includes('no real network'), 'OperatorHudPreview 包含 no real network');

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
  console.log('\n✅ 所有检查通过，v5.4.6 Feedback Triage Models 完整！');
  process.exit(0);
}
