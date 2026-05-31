#!/usr/bin/env node

/**
 * verify-v5-4-5-usability-review-models.mjs
 *
 * 验证 v5.4.5 Usability Review Models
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

console.log('🔍 验证 v5.4.5 Usability Review Models...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudUsabilityReview.ts')), 'operatorHudUsabilityReview.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudAcceptanceCriteria.ts')), 'operatorHudAcceptanceCriteria.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudFeedbackForm.ts')), 'operatorHudFeedbackForm.ts 存在');

// 2. 检查 usability review 内容
console.log('\n📄 检查 Usability Review...');
const usabilityReview = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudUsabilityReview.ts'), 'utf-8');
check(usabilityReview.includes('LAYOUT_CLARITY'), 'operatorHudUsabilityReview 包含 LAYOUT_CLARITY');
check(usabilityReview.includes('ALERT_VISIBILITY'), 'operatorHudUsabilityReview 包含 ALERT_VISIBILITY');

// 3. 检查 acceptance criteria 内容
console.log('\n📄 检查 Acceptance Criteria...');
const acceptanceCriteria = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudAcceptanceCriteria.ts'), 'utf-8');
check(acceptanceCriteria.includes('no real network visible') || acceptanceCriteria.includes('No Real Network Visible'), 'operatorHudAcceptanceCriteria 包含 no real network visible');
check(acceptanceCriteria.includes('playback controls only affect mock state') || acceptanceCriteria.includes('Playback Controls Only Affect Mock State'), 'operatorHudAcceptanceCriteria 包含 playback controls only affect mock state');

// 4. 检查 feedback form 内容
console.log('\n📄 检查 Feedback Form...');
const feedbackForm = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudFeedbackForm.ts'), 'utf-8');
check(feedbackForm.includes('哪个 preset') || feedbackForm.includes('Which preset'), 'operatorHudFeedbackForm 包含 preset 问题');

// 5. 检查组件
console.log('\n🖥️ 检查组件...');
const preview = readFileSync(join(ROOT, 'src/components/OperatorHudPreview/OperatorHudPreview.tsx'), 'utf-8');
check(preview.includes('Operator Review'), 'OperatorHudPreview 包含 Operator Review');
check(preview.includes('Usability Acceptance'), 'OperatorHudPreview 包含 Usability Acceptance');
check(preview.includes('Feedback Form'), 'OperatorHudPreview 包含 Feedback Form');
check(preview.includes('Screenshot Checklist'), 'OperatorHudPreview 包含 Screenshot Checklist');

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
  console.log('\n✅ 所有检查通过，v5.4.5 Usability Review Models 完整！');
  process.exit(0);
}
