#!/usr/bin/env node

/**
 * verify-v5-4-4-scenario-playback.mjs
 *
 * 验证 v5.4.4 Scenario Playback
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

console.log('🔍 验证 v5.4.4 Scenario Playback...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudScenarioPlayback.ts')), 'operatorHudScenarioPlayback.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudTimeline.ts')), 'operatorHudTimeline.ts 存在');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_SCENARIO_PLAYBACK_PLAN.md')), 'OPERATOR_HUD_SCENARIO_PLAYBACK_PLAN.md 存在');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_TIMELINE_MODEL.md')), 'OPERATOR_HUD_TIMELINE_MODEL.md 存在');
check(existsSync(join(ROOT, 'docs/release/V5_4_4_OPERATOR_HUD_SCENARIO_PLAYBACK_PRESET_POLISH.md')), 'release 文档存在');
check(existsSync(join(ROOT, 'docs/official/v5/V5_4_4_OPERATOR_HUD_SCENARIO_PLAYBACK_PRESET_POLISH.md')), 'official v5 文档存在');

// 2. 检查内容
console.log('\n📄 检查内容...');
const playback = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudScenarioPlayback.ts'), 'utf-8');
check(playback.includes('PLAYING'), 'operatorHudScenarioPlayback 包含 PLAYING');
check(playback.includes('PAUSED'), 'operatorHudScenarioPlayback 包含 PAUSED');
check(playback.includes('resetScenarioPlayback'), 'operatorHudScenarioPlayback 包含 resetScenarioPlayback');

const timeline = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudTimeline.ts'), 'utf-8');
check(timeline.includes('radar warning') || timeline.includes('雷达预警'), 'operatorHudTimeline 包含 radar warning');
check(timeline.includes('low hp') || timeline.includes('血量低') || timeline.includes('血量极低'), 'operatorHudTimeline 包含 low hp');

// 3. 检查组件
console.log('\n🖥️ 检查组件...');
const preview = readFileSync(join(ROOT, 'src/components/OperatorHudPreview/OperatorHudPreview.tsx'), 'utf-8');
check(preview.includes('Scenario Playback'), 'OperatorHudPreview 包含 Scenario Playback');
check(preview.includes('Timeline Preview') || preview.includes('Timeline'), 'OperatorHudPreview 包含 Timeline Preview');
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
  console.log('\n✅ 所有检查通过，v5.4.4 Scenario Playback 完整！');
  process.exit(0);
}
