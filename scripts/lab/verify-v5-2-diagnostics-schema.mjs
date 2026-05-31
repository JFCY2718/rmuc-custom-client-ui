#!/usr/bin/env node

/**
 * verify-v5-2-diagnostics-schema.mjs
 *
 * 验证 v5.2 Diagnostics Schema
 *
 * 版本：v5.2.0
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

console.log('🔍 验证 v5.2 Diagnostics Schema...\n');

// 1. 检查文档存在
console.log('📁 检查文档存在...');
check(existsSync(join(ROOT, 'docs/lab/diagnostics/LAB_DIAGNOSTICS_EXPORT_SCHEMA_V5_2.md')), 'LAB_DIAGNOSTICS_EXPORT_SCHEMA_V5_2.md 存在');

// 2. 检查状态模型存在
console.log('\n📄 检查状态模型...');
check(existsSync(join(ROOT, 'src/protocol/official/manualLabDiagnostics.ts')), 'manualLabDiagnostics.ts 存在');

// 3. 检查状态模型内容
if (existsSync(join(ROOT, 'src/protocol/official/manualLabDiagnostics.ts'))) {
  const diagnostics = readFileSync(join(ROOT, 'src/protocol/official/manualLabDiagnostics.ts'), 'utf-8');
  check(diagnostics.includes('networkActionExecuted: false'), 'manualLabDiagnostics.ts 包含 networkActionExecuted: false');
  check(diagnostics.includes('connected: false'), 'manualLabDiagnostics.ts 包含 mqtt.connected false');
  check(diagnostics.includes('subscribed: false'), 'manualLabDiagnostics.ts 包含 mqtt.subscribed false');
  check(diagnostics.includes('published: false'), 'manualLabDiagnostics.ts 包含 mqtt.published false');
  check(diagnostics.includes('bindAttempted: false'), 'manualLabDiagnostics.ts 包含 udp.bindAttempted false');
  check(diagnostics.includes('decodeAttempted: false'), 'manualLabDiagnostics.ts 包含 hevc.decodeAttempted false');
  check(diagnostics.includes('canConnectOfficial: false'), 'manualLabDiagnostics.ts 包含 canConnectOfficial false');
  check(diagnostics.includes('canOpenNetworkSockets: false'), 'manualLabDiagnostics.ts 包含 canOpenNetworkSockets false');
  check(diagnostics.includes('canUseInCompetition: false'), 'manualLabDiagnostics.ts 包含 canUseInCompetition false');
  check(diagnostics.includes('officialLocked: true'), 'manualLabDiagnostics.ts 包含 officialLocked true');
} else {
  for (let i = 0; i < 10; i++) {
    check(false, `manualLabDiagnostics.ts 检查 ${i + 1}`);
  }
}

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
  console.log('\n✅ 所有检查通过，v5.2 Diagnostics Schema 完整！');
  process.exit(0);
}
