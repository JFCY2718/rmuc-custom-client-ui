#!/usr/bin/env node

/**
 * verify-v5-4-3-hud-mock-state.mjs
 *
 * 验证 v5.4.3 HUD Mock State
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

console.log('🔍 验证 v5.4.3 HUD Mock State...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudMockState.ts')), 'operatorHudMockState.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudMockScenarios.ts')), 'operatorHudMockScenarios.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudAlerts.ts')), 'operatorHudAlerts.ts 存在');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_MOCK_MATCH_STATE.md')), 'OPERATOR_HUD_MOCK_MATCH_STATE.md 存在');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_ALERT_MODEL.md')), 'OPERATOR_HUD_ALERT_MODEL.md 存在');

// 2. 检查安全标志
console.log('\n🔒 检查安全标志...');
const mockState = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudMockState.ts'), 'utf-8');
check(mockState.includes('canConnectOfficial: false'), 'operatorHudMockState 包含 canConnectOfficial: false');
check(mockState.includes('canOpenNetworkSockets: false'), 'operatorHudMockState 包含 canOpenNetworkSockets: false');
check(mockState.includes('canUseInCompetition: false'), 'operatorHudMockState 包含 canUseInCompetition: false');
check(mockState.includes('officialLocked: true'), 'operatorHudMockState 包含 officialLocked: true');
check(mockState.includes('noRealNetwork: true'), 'operatorHudMockState 包含 noRealNetwork: true');

const scenarios = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudMockScenarios.ts'), 'utf-8');
check(scenarios.includes('LAB_DRY_RUN'), 'operatorHudMockScenarios 包含 LAB_DRY_RUN');
check(scenarios.includes('DIAGNOSTICS_REPLAY'), 'operatorHudMockScenarios 包含 DIAGNOSTICS_REPLAY');
check(scenarios.includes('canConnectOfficial: false'), 'operatorHudMockScenarios 包含 canConnectOfficial: false');
check(scenarios.includes('noRealNetwork: true'), 'operatorHudMockScenarios 包含 noRealNetwork: true');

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
  console.log('\n✅ 所有检查通过，v5.4.3 HUD Mock State 完整！');
  process.exit(0);
}
