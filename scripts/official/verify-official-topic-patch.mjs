#!/usr/bin/env node

/**
 * verify-official-topic-patch.mjs
 *
 * 验证 v5.0 Topic Confirmation Patch 完整性
 *
 * 版本：v5.0.0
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

console.log('🔍 验证 v5.0 Topic Confirmation Patch...\n');

// 1. 检查 TOPIC_CONFIRMATION_PATCH_V5_0.md 存在
console.log('📁 检查文档存在...');
const patchPath = join(ROOT, 'docs/official/topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md');
check(existsSync(patchPath), 'TOPIC_CONFIRMATION_PATCH_V5_0.md 存在');

// 2. 检查 OFFICIAL_TOPIC_EVIDENCE_REGISTER.md 包含 v5.0.0
console.log('\n📝 检查文档内容...');
const registerPath = join(ROOT, 'docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md');
if (existsSync(registerPath)) {
  const register = readFileSync(registerPath, 'utf-8');
  check(register.includes('v5.0.0'), 'OFFICIAL_TOPIC_EVIDENCE_REGISTER.md 包含 v5.0.0');
} else {
  check(false, 'OFFICIAL_TOPIC_EVIDENCE_REGISTER.md 存在');
}

// 3. 检查 OFFICIAL_TOPIC_CONFIRMATION_NOTES.md 包含 v5.0.0
const notesPath = join(ROOT, 'docs/official/confirmation/OFFICIAL_TOPIC_CONFIRMATION_NOTES.md');
if (existsSync(notesPath)) {
  const notes = readFileSync(notesPath, 'utf-8');
  check(notes.includes('v5.0.0'), 'OFFICIAL_TOPIC_CONFIRMATION_NOTES.md 包含 v5.0.0');
} else {
  check(false, 'OFFICIAL_TOPIC_CONFIRMATION_NOTES.md 存在');
}

// 4. 检查 READY_FOR_LAB_TEST_CRITERIA.md 仍包含 canConnectOfficial=false 或等价锁定说明
console.log('\n🔒 检查安全锁定...');
const criteriaPath = join(ROOT, 'docs/official/confirmation/READY_FOR_LAB_TEST_CRITERIA.md');
if (existsSync(criteriaPath)) {
  const criteria = readFileSync(criteriaPath, 'utf-8');
  check(
    criteria.includes('canConnectOfficial=false') || criteria.includes('LOCKED') || criteria.includes('不能解锁'),
    'READY_FOR_LAB_TEST_CRITERIA.md 包含锁定说明'
  );
} else {
  check(false, 'READY_FOR_LAB_TEST_CRITERIA.md 存在');
}

// 5. 检查 topics.ts 没有被直接改成可联网 official topic
console.log('\n📄 检查 topics.ts 安全...');
const topicsPath = join(ROOT, 'src/protocol/topics.ts');
if (existsSync(topicsPath)) {
  const topics = readFileSync(topicsPath, 'utf-8');
  check(!topics.includes('CONFIRMED'), 'topics.ts 不包含 CONFIRMED 状态');
  check(topics.includes('TODO_VERIFY') || topics.includes('UNVERIFIED'), 'topics.ts 仍包含 TODO_VERIFY 或 UNVERIFIED');
} else {
  check(false, 'topics.ts 存在');
}

// 6. 检查文档包含"不用于比赛"或 Not competition-ready
console.log('\n⚠️ 检查比赛警告...');
if (existsSync(patchPath)) {
  const patch = readFileSync(patchPath, 'utf-8');
  check(
    patch.includes('不用于比赛') || patch.includes('Not competition-ready') || patch.includes('不允许比赛使用'),
    'TOPIC_CONFIRMATION_PATCH_V5_0.md 包含比赛警告'
  );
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
  console.log('\n✅ 所有检查通过，v5.0 Topic Confirmation Patch 完整！');
  process.exit(0);
}
