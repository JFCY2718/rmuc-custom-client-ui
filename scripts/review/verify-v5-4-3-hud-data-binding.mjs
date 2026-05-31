#!/usr/bin/env node

/**
 * verify-v5-4-3-hud-data-binding.mjs
 *
 * 验证 v5.4.3 HUD Data Binding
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

console.log('🔍 验证 v5.4.3 HUD Data Binding...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudDataBinding.ts')), 'operatorHudDataBinding.ts 存在');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_DATA_BINDING_PLAN.md')), 'OPERATOR_HUD_DATA_BINDING_PLAN.md 存在');
check(existsSync(join(ROOT, 'docs/release/V5_4_3_OPERATOR_HUD_DATA_BINDING_MOCK_STATE.md')), 'release 文档存在');
check(existsSync(join(ROOT, 'docs/official/v5/V5_4_3_OPERATOR_HUD_DATA_BINDING_MOCK_STATE.md')), 'official v5 文档存在');

// 2. 检查数据绑定
console.log('\n📄 检查数据绑定...');
const dataBinding = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudDataBinding.ts'), 'utf-8');
check(dataBinding.includes('MOCK'), 'operatorHudDataBinding 包含 MOCK');
check(dataBinding.includes('DRY_RUN'), 'operatorHudDataBinding 包含 DRY_RUN');

// 3. 检查组件
console.log('\n🖥️ 检查组件...');
const preview = readFileSync(join(ROOT, 'src/components/OperatorHudPreview/OperatorHudPreview.tsx'), 'utf-8');
check(preview.includes('Operator HUD'), 'OperatorHudPreview 包含 Operator HUD');
check(preview.includes('Mock') || preview.includes('mock'), 'OperatorHudPreview 包含 Mock');
check(preview.includes('no real network'), 'OperatorHudPreview 包含 no real network');
check(preview.includes('canConnectOfficial=false'), 'OperatorHudPreview 包含 canConnectOfficial=false');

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
  console.log('\n✅ 所有检查通过，v5.4.3 HUD Data Binding 完整！');
  process.exit(0);
}
