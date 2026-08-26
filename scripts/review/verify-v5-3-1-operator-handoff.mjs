#!/usr/bin/env node

/**
 * verify-v5-3-1-operator-handoff.mjs
 *
 * 验证 v5.3.1 Operator Handoff
 *
 * 版本：v5.3.1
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

console.log('🔍 验证 v5.3.1 Operator Handoff...\n');

// 1. 检查文档存在
console.log('📁 检查文档存在...');
check(existsSync(join(ROOT, 'docs/team/V5_3_1_TEAMMATE_HANDOFF_CHECKLIST.md')), 'V5_3_1_TEAMMATE_HANDOFF_CHECKLIST.md 存在');

// 2. 检查根文档
// 注：原先还断言 README.md 含 "v5.3.1"、CLAUDE.md 存在且含 "v5.3.1"。
// README 不再逐版本堆砌版本字符串，CLAUDE.md 已从仓库移除并加入 .gitignore，
// 这两条断言只反映当时的文件长相，不反映任何代码事实，已删除。
console.log('\n📄 检查根文档...');
const handoffPath = join(ROOT, 'docs/HANDOFF_TO_NEXT_CC_SESSION.md');
const roadmapPath = join(ROOT, 'docs/planning/COMPRESSED_VERSION_ROADMAP.md');

if (existsSync(handoffPath)) {
  const handoff = readFileSync(handoffPath, 'utf-8');
  check(handoff.includes('v5.3.1'), 'HANDOFF 包含 v5.3.1');
  check(handoff.includes('UI 第一阶段完成') || handoff.includes('UI freeze') || handoff.includes('UI Freeze'), 'HANDOFF 包含 UI 第一阶段完成');
  check(handoff.includes('v5.4') && (handoff.includes('授权') || handoff.includes('authorization')), 'HANDOFF 包含 v5.4 需要用户授权');
  check(handoff.includes('no real network') || handoff.includes('不真实联网') || handoff.includes('仍不真实联网'), 'HANDOFF 包含 no real network');
} else {
  for (let i = 0; i < 4; i++) check(false, `HANDOFF 检查 ${i + 1}`);
}

if (existsSync(roadmapPath)) {
  const roadmap = readFileSync(roadmapPath, 'utf-8');
  check(roadmap.includes('v5.3.1'), 'COMPRESSED_VERSION_ROADMAP 包含 v5.3.1');
} else {
  check(false, 'COMPRESSED_VERSION_ROADMAP 存在');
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
  console.log('\n✅ 所有检查通过，v5.3.1 Operator Handoff 完整！');
  process.exit(0);
}
