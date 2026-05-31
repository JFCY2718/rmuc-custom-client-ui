#!/usr/bin/env node

/**
 * verify-v5-4-2-operator-hud-preview.mjs
 *
 * 验证 v5.4.2 Operator HUD Layout Preview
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

console.log('🔍 验证 v5.4.2 Operator HUD Layout Preview...\n');

// 1. 检查文档存在
console.log('📁 检查文档存在...');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_LAYOUT_PREVIEW_PLAN.md')), 'OPERATOR_HUD_LAYOUT_PREVIEW_PLAN.md 存在');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_LAYOUT_PRESET_SCHEMA.md')), 'OPERATOR_HUD_LAYOUT_PRESET_SCHEMA.md 存在');
check(existsSync(join(ROOT, 'docs/ui/OPERATOR_HUD_FRAME_SCENE_MODEL.md')), 'OPERATOR_HUD_FRAME_SCENE_MODEL.md 存在');
check(existsSync(join(ROOT, 'docs/ui/DIAGNOSTICS_REPLAY_PREVIEW_PLAN.md')), 'DIAGNOSTICS_REPLAY_PREVIEW_PLAN.md 存在');

// 2. 检查源码存在
console.log('\n📄 检查源码存在...');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudLayout.ts')), 'operatorHudLayout.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudPresets.ts')), 'operatorHudPresets.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudScenes.ts')), 'operatorHudScenes.ts 存在');
check(existsSync(join(ROOT, 'src/ui/operatorHud/operatorHudDiagnosticsReplay.ts')), 'operatorHudDiagnosticsReplay.ts 存在');
check(existsSync(join(ROOT, 'src/components/OperatorHudPreview/OperatorHudPreview.tsx')), 'OperatorHudPreview.tsx 存在');

// 3. 检查安全标志
console.log('\n🔒 检查安全标志...');
const layout = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudLayout.ts'), 'utf-8');
check(layout.includes('noRealNetwork: true'), 'operatorHudLayout 包含 noRealNetwork: true');
check(layout.includes('canConnectOfficial: false'), 'operatorHudLayout 包含 canConnectOfficial: false');
check(layout.includes('canOpenNetworkSockets: false'), 'operatorHudLayout 包含 canOpenNetworkSockets: false');
check(layout.includes('canUseInCompetition: false'), 'operatorHudLayout 包含 canUseInCompetition: false');
check(layout.includes('officialLocked: true'), 'operatorHudLayout 包含 officialLocked: true');

const scenes = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudScenes.ts'), 'utf-8');
check(scenes.includes('canConnectOfficial: false'), 'operatorHudScenes 包含 canConnectOfficial: false');
check(scenes.includes('noRealNetwork: true'), 'operatorHudScenes 包含 noRealNetwork: true');

const presets = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudPresets.ts'), 'utf-8');
check(presets.includes('canConnectOfficial: false'), 'operatorHudPresets 包含 canConnectOfficial: false');
check(presets.includes('noRealNetwork: true'), 'operatorHudPresets 包含 noRealNetwork: true');

const replay = readFileSync(join(ROOT, 'src/ui/operatorHud/operatorHudDiagnosticsReplay.ts'), 'utf-8');
check(replay.includes('canConnectOfficial: false'), 'operatorHudDiagnosticsReplay 包含 canConnectOfficial: false');
check(replay.includes('noRealNetwork: true'), 'operatorHudDiagnosticsReplay 包含 noRealNetwork: true');

const preview = readFileSync(join(ROOT, 'src/components/OperatorHudPreview/OperatorHudPreview.tsx'), 'utf-8');
check(preview.includes('canConnectOfficial=false'), 'OperatorHudPreview 包含 canConnectOfficial=false');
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
  console.log('\n✅ 所有检查通过，v5.4.2 Operator HUD Preview 完整！');
  process.exit(0);
}
