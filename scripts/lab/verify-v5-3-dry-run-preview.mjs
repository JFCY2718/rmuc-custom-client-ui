#!/usr/bin/env node

/**
 * verify-v5-3-dry-run-preview.mjs
 *
 * 验证 v5.3.0 Dry-Run Preview
 *
 * 版本：v5.3.0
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

console.log('🔍 验证 v5.3.0 Dry-Run Preview...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'src/protocol/official/labDryRunPreview.ts')), 'labDryRunPreview.ts 存在');

// 2. 检查文件内容
console.log('\n📄 检查文件内容...');
const preview = readFileSync(join(ROOT, 'src/protocol/official/labDryRunPreview.ts'), 'utf-8');
check(preview.includes('authorizationLevel: "NO_AUTHORIZATION"'), 'labDryRunPreview.ts 包含 authorizationLevel: "NO_AUTHORIZATION"');
check(preview.includes('mode: "DRY_RUN_ONLY"'), 'labDryRunPreview.ts 包含 mode: "DRY_RUN_ONLY"');
check(preview.includes('networkActionExecuted: false'), 'labDryRunPreview.ts 包含 networkActionExecuted: false');
check(preview.includes('mqttConnected: false') || preview.includes('connected: false'), 'labDryRunPreview.ts 包含 mqtt connected: false');
check(preview.includes('mqttSubscribed: false') || preview.includes('subscribed: false'), 'labDryRunPreview.ts 包含 mqtt subscribed: false');
check(preview.includes('mqttPublished: false') || preview.includes('published: false'), 'labDryRunPreview.ts 包含 mqtt published: false');
check(preview.includes('udpBindAttempted: false') || preview.includes('bindAttempted: false'), 'labDryRunPreview.ts 包含 udp bindAttempted: false');
check(preview.includes('hevcDecodeAttempted: false') || preview.includes('decodeAttempted: false'), 'labDryRunPreview.ts 包含 hevc decodeAttempted: false');
check(preview.includes('canUseInCompetition: false'), 'labDryRunPreview.ts 包含 canUseInCompetition: false');
check(preview.includes('canConnectOfficial: false'), 'labDryRunPreview.ts 包含 canConnectOfficial: false');
check(preview.includes('canOpenNetworkSockets: false'), 'labDryRunPreview.ts 包含 canOpenNetworkSockets: false');
check(preview.includes('officialLocked: true'), 'labDryRunPreview.ts 包含 officialLocked: true');
check(preview.includes('6001'), 'labDryRunPreview.ts 包含 6001');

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
  console.log('\n✅ 所有检查通过，v5.3.0 Dry-Run Preview 完整！');
  process.exit(0);
}
