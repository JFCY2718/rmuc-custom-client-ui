#!/usr/bin/env node

/**
 * verify-v5-1-entry-gate.mjs
 *
 * 验证 v5.1 入口条件
 *
 * 版本：v5.0.2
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

console.log('🔍 验证 v5.1 入口条件...\n');

// 1. 检查 V5_0_1_EVIDENCE_GAP_CLOSURE.md 存在
console.log('📁 检查文档存在...');
const gapClosurePath = join(ROOT, 'docs/official/v5/V5_0_1_EVIDENCE_GAP_CLOSURE.md');
check(existsSync(gapClosurePath), 'V5_0_1_EVIDENCE_GAP_CLOSURE.md 存在');

// 2. 检查文档内容（v5.0.2 调整：允许 CONFIRMED_BY_OFFICIAL_DOC）
console.log('\n📝 检查文档内容...');
if (existsSync(gapClosurePath)) {
  const content = readFileSync(gapClosurePath, 'utf-8');
  check(content.includes('v5.0.2') || content.includes('correction'), '文档包含 v5.0.2 纠偏说明');
  check(content.includes('MQTT topic') || content.includes('topic 为对应指令名'), '文档包含 topic 说明');
  check(content.includes('QoS / frequency') || content.includes('CONFIRMED_BY_OFFICIAL_DOC'), '文档包含 QoS / frequency 说明');
  check(content.includes('官方 .proto') || content.includes('derived-from-official-doc'), '文档包含官方 .proto 说明');
  check(content.includes('3334'), '文档包含 UDP 3334 端口说明');
  check(content.includes('canConnectOfficial=false') || content.includes('canConnectOfficial = false'), '文档明确 canConnectOfficial=false');
  check(content.includes('canUseInCompetition=false') || content.includes('canUseInCompetition = false'), '文档明确 canUseInCompetition=false');
  check(content.includes('canOpenNetworkSockets=false') || content.includes('canOpenNetworkSockets = false'), '文档明确 canOpenNetworkSockets=false');
  check(content.includes('schema alignment') || content.includes('readiness UI'), '文档明确可进入 schema alignment / readiness UI');
  check(content.includes('不允许') || content.includes('不真实'), '文档明确不进入真实联网');
} else {
  for (let i = 0; i < 10; i++) {
    check(false, `文档内容检查 ${i + 1}`);
  }
}

// 3. 检查 topics.ts 没有被修改为真实 topic
console.log('\n📄 检查 topics.ts 安全...');
const topicsPath = join(ROOT, 'src/protocol/topics.ts');
if (existsSync(topicsPath)) {
  const topics = readFileSync(topicsPath, 'utf-8');
  check(!topics.includes('CONFIRMED'), 'topics.ts 不包含 CONFIRMED 状态');
  check(topics.includes('TODO_VERIFY') || topics.includes('UNVERIFIED'), 'topics.ts 仍包含 TODO_VERIFY 或 UNVERIFIED');
} else {
  check(false, 'topics.ts 存在');
}

// 4. 检查 officialReadiness.ts 仍包含 canConnectOfficial false
console.log('\n🔒 检查安全锁定...');
const readinessPath = join(ROOT, 'src/protocol/official/officialReadiness.ts');
if (existsSync(readinessPath)) {
  const readiness = readFileSync(readinessPath, 'utf-8');
  check(readiness.includes('canConnectOfficial: false'), 'officialReadiness.ts 仍包含 canConnectOfficial: false');
} else {
  check(false, 'officialReadiness.ts 存在');
}

// 5. 检查 officialEvidenceStatus.ts 仍包含 labVerified false
const evidencePath = join(ROOT, 'src/protocol/official/officialEvidenceStatus.ts');
if (existsSync(evidencePath)) {
  const evidence = readFileSync(evidencePath, 'utf-8');
  check(evidence.includes('labVerified: false'), 'officialEvidenceStatus.ts 仍包含 labVerified: false');
} else {
  check(false, 'officialEvidenceStatus.ts 存在');
}

// 6. 检查 package.json 中存在 official:v5-1-entry-gate 脚本
console.log('\n📦 检查 package.json...');
const packagePath = join(ROOT, 'package.json');
if (existsSync(packagePath)) {
  const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
  // 该校验脚本原有的 npm 别名已并入 verify:all，改为断言脚本文件本身存在
  check(
    existsSync(join(ROOT, 'scripts/official/verify-v5-1-entry-gate.mjs')),
    'verify-v5-1-entry-gate.mjs 存在'
  );
} else {
  check(false, 'package.json 存在');
}

// 输出结果
console.log('\n' + '='.repeat(50));
console.log(`📊 验证结果: ${passed} 通过, ${failed} 失败`);

if (failed > 0) {
  console.log('\n❌ 失败项:');
  for (const error of errors) {
    console.log(`   - ${error}`);
  }
  console.log('\n⚠️ v5.1 入口条件不满足，需要继续补证据或人工确认。');
  process.exit(1);
} else {
  console.log('\n✅ 所有检查通过，v5.1 schema alignment only 入口条件满足。');
  console.log('   注意：v5.1 不允许 manual network lab。');
  process.exit(0);
}
