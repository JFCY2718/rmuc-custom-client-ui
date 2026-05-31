#!/usr/bin/env node

/**
 * verify-v5-4-4-alert-priority-preset-review.mjs
 *
 * 验证 v5.4.4 Alert Priority + Preset Review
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

console.log('🔍 验证 v5.4.4 Alert Priority + Preset Review...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudAlertPriority.ts')), 'operatorHudAlertPriority.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudPresetReview.ts')), 'operatorHudPresetReview.ts 存在');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_ALERT_PRIORITY_RULES.md')), 'OPERATOR_HUD_ALERT_PRIORITY_RULES.md 存在');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_PRESET_REVIEW_GUIDE.md')), 'OPERATOR_HUD_PRESET_REVIEW_GUIDE.md 存在');

// 2. 检查 alert priority 内容
console.log('\n📄 检查 Alert Priority...');
const alertPriority = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudAlertPriority.ts'), 'utf-8');
check(alertPriority.includes('CRITICAL'), 'operatorHudAlertPriority 包含 CRITICAL');
check(alertPriority.includes('HIGH'), 'operatorHudAlertPriority 包含 HIGH');
check(alertPriority.includes('getTopPriorityAlert'), 'operatorHudAlertPriority 包含 getTopPriorityAlert');

// 3. 检查 preset review 内容
console.log('\n📄 检查 Preset Review...');
const presetReview = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudPresetReview.ts'), 'utf-8');
check(presetReview.includes('default'), 'operatorHudPresetReview 包含 default preset');
check(presetReview.includes('video-first'), 'operatorHudPresetReview 包含 video-first preset');
check(presetReview.includes('radar-first'), 'operatorHudPresetReview 包含 radar-first preset');
check(presetReview.includes('sentinel-focus'), 'operatorHudPresetReview 包含 sentinel-focus preset');
check(presetReview.includes('lab-dry-run'), 'operatorHudPresetReview 包含 lab-dry-run preset');
check(presetReview.includes('diagnostics-replay'), 'operatorHudPresetReview 包含 diagnostics-replay preset');

// 4. 检查组件
console.log('\n🖥️ 检查组件...');
const preview = readFileSync(join(ROOT, 'src/components/OperatorHudPreview/OperatorHudPreview.tsx'), 'utf-8');
check(preview.includes('Alert Priority'), 'OperatorHudPreview 包含 Alert Priority');
check(preview.includes('Preset Review'), 'OperatorHudPreview 包含 Preset Review');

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
  console.log('\n✅ 所有检查通过，v5.4.4 Alert Priority + Preset Review 完整！');
  process.exit(0);
}
