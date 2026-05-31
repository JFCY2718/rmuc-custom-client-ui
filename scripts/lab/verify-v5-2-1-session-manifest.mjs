#!/usr/bin/env node

/**
 * verify-v5-2-1-session-manifest.mjs
 *
 * 验证 v5.2.1 Session Manifest
 *
 * 版本：v5.2.1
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

console.log('🔍 验证 v5.2.1 Session Manifest...\n');

// 1. 检查文档存在
console.log('📁 检查文档存在...');
check(existsSync(join(ROOT, 'docs/lab/session/LAB_SESSION_MANIFEST_TEMPLATE.md')), 'LAB_SESSION_MANIFEST_TEMPLATE.md 存在');

// 2. 检查模板内容
if (existsSync(join(ROOT, 'docs/lab/session/LAB_SESSION_MANIFEST_TEMPLATE.md'))) {
  const template = readFileSync(join(ROOT, 'docs/lab/session/LAB_SESSION_MANIFEST_TEMPLATE.md'), 'utf-8');
  check(template.includes('sessionId'), '模板包含 sessionId');
  check(template.includes('authorizationLevel'), '模板包含 authorizationLevel');
  check(template.includes('target broker'), '模板包含 target broker');
  check(template.includes('UDP port'), '模板包含 UDP port');
  check(template.includes('Allowed') || template.includes('allowed') || template.includes('允许'), '模板包含 allowed actions');
  check(template.includes('Forbidden') || template.includes('forbidden') || template.includes('禁止'), '模板包含 forbidden actions');
  check(template.includes('diagnostics') || template.includes('export'), '模板包含 diagnostics export path');
  check(template.includes('rollback') || template.includes('Rollback'), '模板包含 rollback plan');
  check(template.includes('result') || template.includes('Result'), '模板包含 result summary');
} else {
  for (let i = 0; i < 9; i++) {
    check(false, `模板内容检查 ${i + 1}`);
  }
}

// 3. 检查 diagnostics schema
console.log('\n📄 检查 diagnostics schema...');
const diagnosticsPath = join(ROOT, 'docs/lab/diagnostics/LAB_DIAGNOSTICS_EXPORT_SCHEMA_V5_2.md');
if (existsSync(diagnosticsPath)) {
  const diagnostics = readFileSync(diagnosticsPath, 'utf-8');
  check(diagnostics.includes('ManualLabDiagnosticsExport') || diagnostics.includes('interface'), 'diagnostics schema 存在');
} else {
  check(false, 'diagnostics schema 存在');
}

// 4. 检查 manualLabDiagnostics.ts
console.log('\n📄 检查 manualLabDiagnostics.ts...');
const diagnosticsTsPath = join(ROOT, 'src/protocol/official/manualLabDiagnostics.ts');
if (existsSync(diagnosticsTsPath)) {
  const diagnosticsTs = readFileSync(diagnosticsTsPath, 'utf-8');
  check(diagnosticsTs.includes('authorizationLevel'), 'manualLabDiagnostics.ts 包含 authorizationLevel');
  check(diagnosticsTs.includes('networkActionExecuted: false'), 'manualLabDiagnostics.ts 保持 networkActionExecuted false');
  check(diagnosticsTs.includes('connected: false'), 'manualLabDiagnostics.ts 保持 mqtt.connected false');
  check(diagnosticsTs.includes('bindAttempted: false'), 'manualLabDiagnostics.ts 保持 udp.bindAttempted false');
  check(diagnosticsTs.includes('decodeAttempted: false'), 'manualLabDiagnostics.ts 保持 hevc.decodeAttempted false');
} else {
  for (let i = 0; i < 5; i++) {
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
  console.log('\n✅ 所有检查通过，v5.2.1 Session Manifest 完整！');
  process.exit(0);
}
