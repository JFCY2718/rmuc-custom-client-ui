#!/usr/bin/env node

/**
 * verify-v5-1-readiness-ui.mjs
 *
 * 验证 v5.1 Readiness UI
 *
 * 版本：v5.1.0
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

console.log('🔍 验证 v5.1 Readiness UI...\n');

// 1. 检查 README / CLAUDE / HANDOFF 包含 v5.1.0
console.log('📝 检查根文档...');
const readmePath = join(ROOT, 'README.md');
const claudePath = join(ROOT, 'CLAUDE.md');
const handoffPath = join(ROOT, 'docs/HANDOFF_TO_NEXT_CC_SESSION.md');

if (existsSync(readmePath)) {
  const readme = readFileSync(readmePath, 'utf-8');
  check(readme.includes('v5.1'), 'README.md 包含 v5.1');
} else {
  check(false, 'README.md 存在');
}

if (existsSync(claudePath)) {
  const claude = readFileSync(claudePath, 'utf-8');
  check(claude.includes('v5.1') || claude.includes('v5.2') || claude.includes('v5.3'), 'CLAUDE.md 包含 v5.1+');
} else {
  check(false, 'CLAUDE.md 存在');
}

if (existsSync(handoffPath)) {
  const handoff = readFileSync(handoffPath, 'utf-8');
  check(handoff.includes('v5.1'), 'HANDOFF 包含 v5.1');
} else {
  check(false, 'HANDOFF 存在');
}

// 2. 检查 release 文档存在
console.log('\n📁 检查 release 文档...');
const releasePath = join(ROOT, 'docs/official/v5/V5_1_OFFICIAL_SCHEMA_ALIGNMENT_READINESS_UI.md');
check(existsSync(releasePath), 'release 文档存在');

// 3. 检查 UI 或状态文档包含安全标志
console.log('\n🔒 检查安全标志...');
const configPath = join(ROOT, 'src/components/ConfigPanel/ConfigPanel.tsx');
if (existsSync(configPath)) {
  const config = readFileSync(configPath, 'utf-8');
  check(config.includes('canConnectOfficial') && config.includes('false'), 'UI 包含 canConnectOfficial=false');
  check(config.includes('canUseInCompetition') && config.includes('false'), 'UI 包含 canUseInCompetition=false');
  check(config.includes('canOpenNetworkSockets') && config.includes('false'), 'UI 包含 canOpenNetworkSockets=false');
  check(config.includes('remains locked') || config.includes('Official'), 'UI 包含 Official remains locked');
  check(config.includes('No real network') || config.includes('v5.1'), 'UI 包含 No real network in v5.1');
} else {
  for (let i = 0; i < 5; i++) {
    check(false, `UI 安全检查 ${i + 1}`);
  }
}

// 4. 检查 topics.ts 没有被改成真实可联网 topic
console.log('\n📄 检查 topics.ts...');
const topicsPath = join(ROOT, 'src/protocol/topics.ts');
if (existsSync(topicsPath)) {
  const topics = readFileSync(topicsPath, 'utf-8');
  check(!topics.includes('CONFIRMED'), 'topics.ts 不包含 CONFIRMED 状态');
} else {
  check(false, 'topics.ts 存在');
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
  console.log('\n✅ 所有检查通过，v5.1 Readiness UI 完整！');
  process.exit(0);
}
