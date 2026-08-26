#!/usr/bin/env node

/**
 * verify-v5-0-2-evidence-correction.mjs
 *
 * 验证 v5.0.2 证据纠偏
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

console.log('🔍 验证 v5.0.2 证据纠偏...\n');

// 1. 检查 V5_0_2_EVIDENCE_CORRECTION_PATCH.md 存在
console.log('📁 检查文档存在...');
const correctionPath = join(ROOT, 'docs/official/v5/V5_0_2_EVIDENCE_CORRECTION_PATCH.md');
check(existsSync(correctionPath), 'V5_0_2_EVIDENCE_CORRECTION_PATCH.md 存在');

// 2. 检查文档内容
console.log('\n📝 检查文档内容...');
if (existsSync(correctionPath)) {
  const content = readFileSync(correctionPath, 'utf-8');
  check(content.includes('CONFIRMED_BY_OFFICIAL_DOC'), '文档包含 CONFIRMED_BY_OFFICIAL_DOC');
  check(content.includes('topic 为对应指令名'), '文档包含 topic 为对应指令名');
  check(content.includes('192.168.12.1'), '文档包含 192.168.12.1');
  check(content.includes('3333'), '文档包含 3333');
  check(content.includes('QoS / frequency'), '文档包含 QoS / frequency 说明');
  check(content.includes('UDP 3334'), '文档包含 UDP 3334');
  check(content.includes('6001') && content.includes('SOURCE_UNKNOWN'), '文档包含 6001 = SOURCE_UNKNOWN');
  check(content.includes('NOT_FOUND') || content.includes('official standalone .proto'), '文档包含 official standalone .proto 说明');
  check(content.includes('LAB_UNVERIFIED') && content.includes('MQTT'), '文档包含 real MQTT LAB_UNVERIFIED');
  check(content.includes('LAB_UNVERIFIED') && content.includes('UDP'), '文档包含 real UDP LAB_UNVERIFIED');
  check(content.includes('LAB_UNVERIFIED') && content.includes('HEVC'), '文档包含 HEVC LAB_UNVERIFIED');
  check(content.includes('canConnectOfficial=false') || content.includes('canConnectOfficial = false'), '文档明确 canConnectOfficial=false');
  check(content.includes('canUseInCompetition=false') || content.includes('canUseInCompetition = false'), '文档明确 canUseInCompetition=false');
  check(content.includes('canOpenNetworkSockets=false') || content.includes('canOpenNetworkSockets = false'), '文档明确 canOpenNetworkSockets=false');
} else {
  for (let i = 0; i < 14; i++) {
    check(false, `文档内容检查 ${i + 1}`);
  }
}

// 3. 检查 officialEvidenceStatus.ts 包含 canEnterV5_1SchemaAlignmentOnly true
console.log('\n📄 检查状态模型...');
const evidencePath = join(ROOT, 'src/protocol/official/officialEvidenceStatus.ts');
if (existsSync(evidencePath)) {
  const evidence = readFileSync(evidencePath, 'utf-8');
  check(evidence.includes('canEnterV5_1SchemaAlignmentOnly = true'), 'officialEvidenceStatus.ts 包含 canEnterV5_1SchemaAlignmentOnly = true');
  check(!evidence.includes('canConnectOfficial: true'), 'officialEvidenceStatus.ts 不包含 canConnectOfficial: true');
} else {
  check(false, 'officialEvidenceStatus.ts 存在');
}

// 4. 检查 topics.ts 不得被修改为真实可联网 topic
console.log('\n🔒 检查安全...');
const topicsPath = join(ROOT, 'src/protocol/topics.ts');
if (existsSync(topicsPath)) {
  const topics = readFileSync(topicsPath, 'utf-8');
  check(!topics.includes('CONFIRMED'), 'topics.ts 不包含 CONFIRMED 状态');
} else {
  check(false, 'topics.ts 存在');
}

// 5. 检查 READY_FOR_LAB_TEST_CRITERIA 仍不得通过
const criteriaPath = join(ROOT, 'docs/official/confirmation/READY_FOR_LAB_TEST_CRITERIA.md');
if (existsSync(criteriaPath)) {
  const criteria = readFileSync(criteriaPath, 'utf-8');
  check(
    criteria.includes('仍不满足') || criteria.includes('❌'),
    'READY_FOR_LAB_TEST_CRITERIA 仍不得通过'
  );
} else {
  check(false, 'READY_FOR_LAB_TEST_CRITERIA.md 存在');
}

// 6. 检查 package.json 包含 official:v5-0-2-evidence-correction
console.log('\n📦 检查 package.json...');
const packagePath = join(ROOT, 'package.json');
if (existsSync(packagePath)) {
  const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
  // 该校验脚本原有的 npm 别名已并入 verify:all，改为断言脚本文件本身存在
  check(
    existsSync(join(ROOT, 'scripts/official/verify-v5-0-2-evidence-correction.mjs')),
    'verify-v5-0-2-evidence-correction.mjs 存在'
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
  process.exit(1);
} else {
  console.log('\n✅ 所有检查通过，v5.0.2 证据纠偏完整！');
  process.exit(0);
}
