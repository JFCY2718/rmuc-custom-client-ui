#!/usr/bin/env node

/**
 * verify-v5-4-controlled-real.mjs
 *
 * 验证 v5.4.0 Controlled Real Read-Only Lab Execution
 *
 * 版本：v5.4.0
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

console.log('🔍 验证 v5.4.0 Controlled Real Read-Only Lab Execution...\n');

// 1. 检查文件存在
console.log('📁 检查文件存在...');
check(existsSync(join(ROOT, 'src/protocol/official/labAuthorizationVerifier.ts')), 'labAuthorizationVerifier.ts 存在');
check(existsSync(join(ROOT, 'src/protocol/official/controlledRealExecution.ts')), 'controlledRealExecution.ts 存在');
check(existsSync(join(ROOT, 'src/protocol/official/controlledRealDiagnostics.ts')), 'controlledRealDiagnostics.ts 存在');
check(existsSync(join(ROOT, 'docs/lab/v5.4/CONTROLLED_REAL_EXECUTION_GUIDE.md')), 'CONTROLLED_REAL_EXECUTION_GUIDE.md 存在');
check(existsSync(join(ROOT, 'docs/lab/v5.4/LAB_TOKEN_SETUP_GUIDE.md')), 'LAB_TOKEN_SETUP_GUIDE.md 存在');
check(existsSync(join(ROOT, 'docs/lab/v5.4/MANUAL_EXECUTION_CHECKLIST.md')), 'MANUAL_EXECUTION_CHECKLIST.md 存在');
check(existsSync(join(ROOT, 'docs/lab/v5.4/CONTROLLED_REAL_SAFETY_RULES.md')), 'CONTROLLED_REAL_SAFETY_RULES.md 存在');
check(existsSync(join(ROOT, 'docs/release/V5_4_CONTROLLED_REAL_READ_ONLY_LAB_EXECUTION.md')), 'release 文档存在');
check(existsSync(join(ROOT, 'docs/official/v5/V5_4_CONTROLLED_REAL_READ_ONLY_LAB_EXECUTION.md')), 'official v5 文档存在');

// 2. 检查源码内容
console.log('\n📄 检查源码内容...');
const verifier = readFileSync(join(ROOT, 'src/protocol/official/labAuthorizationVerifier.ts'), 'utf-8');
check(verifier.includes('version: "v5.4.0"'), 'labAuthorizationVerifier 包含 version: "v5.4.0"');
check(verifier.includes('authorizationValid'), 'labAuthorizationVerifier 包含 authorizationValid');
check(verifier.includes('canConnectOfficial: false'), 'labAuthorizationVerifier 包含 canConnectOfficial: false');
check(verifier.includes('canOpenNetworkSockets: false'), 'labAuthorizationVerifier 包含 canOpenNetworkSockets: false');
check(verifier.includes('canUseInCompetition: false'), 'labAuthorizationVerifier 包含 canUseInCompetition: false');

const execution = readFileSync(join(ROOT, 'src/protocol/official/controlledRealExecution.ts'), 'utf-8');
check(execution.includes('version: "v5.4.0"'), 'controlledRealExecution 包含 version: "v5.4.0"');
check(execution.includes('requiresManualTrigger: true'), 'controlledRealExecution 包含 requiresManualTrigger: true');
check(execution.includes('GameStatus'), 'controlledRealExecution 包含 GameStatus');
check(execution.includes('3334'), 'controlledRealExecution 包含 3334');
check(execution.includes('publishAllowed: false'), 'controlledRealExecution 包含 publishAllowed: false');
check(execution.includes('hevcDecodeAllowed: false'), 'controlledRealExecution 包含 hevcDecodeAllowed: false');

const diagnostics = readFileSync(join(ROOT, 'src/protocol/official/controlledRealDiagnostics.ts'), 'utf-8');
check(diagnostics.includes('version: "v5.4.0"'), 'controlledRealDiagnostics 包含 version: "v5.4.0"');
check(diagnostics.includes('canConnectOfficial: false'), 'controlledRealDiagnostics 包含 canConnectOfficial: false');
check(diagnostics.includes('published: false'), 'controlledRealDiagnostics 包含 published: false');
check(diagnostics.includes('decodeAttempted: false'), 'controlledRealDiagnostics 包含 decodeAttempted: false');

// 3. 检查文档内容
console.log('\n📄 检查文档内容...');
const guide = readFileSync(join(ROOT, 'docs/lab/v5.4/CONTROLLED_REAL_EXECUTION_GUIDE.md'), 'utf-8');
const guideLower = guide.toLowerCase();
check(guideLower.includes('v5.4'), '执行指南包含 v5.4');
check(guideLower.includes('manual') || guideLower.includes('手动'), '执行指南包含 manual/手动');
check(guideLower.includes('mqtt'), '执行指南包含 MQTT');
check(guideLower.includes('udp'), '执行指南包含 UDP');
check(guideLower.includes('gamestatus'), '执行指南包含 GameStatus');
check(guideLower.includes('3334'), '执行指南包含 3334');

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
  console.log('\n✅ 所有检查通过，v5.4.0 Controlled Real 完整！');
  process.exit(0);
}
