#!/usr/bin/env node

/**
 * verify-v5-3-combined-candidate.mjs
 *
 * 验证 v5.3.0 Combined Manual Lab Read-Only Candidate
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

console.log('🔍 验证 v5.3.0 Combined Manual Lab Read-Only Candidate...\n');

// 1. 检查文档存在
console.log('📁 检查文档存在...');
check(existsSync(join(ROOT, 'docs/lab/v5.3/COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md')), 'docs/lab/v5.3/COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md 存在');
check(existsSync(join(ROOT, 'docs/release/V5_3_COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md')), 'docs/release/V5_3_COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md 存在');
check(existsSync(join(ROOT, 'docs/official/v5/V5_3_COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md')), 'docs/official/v5/V5_3_COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md 存在');

// 2. 检查文档内容
console.log('\n📄 检查文档内容...');
const labDoc = readFileSync(join(ROOT, 'docs/lab/v5.3/COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md'), 'utf-8');
const labDocLower = labDoc.toLowerCase();
check(labDocLower.includes('combined manual lab'), '文档包含 combined manual lab');
check(labDocLower.includes('no real network') || labDocLower.includes('不得真实') || labDocLower.includes('不真实连接'), '文档包含 no real network');
check(labDoc.includes('MQTT read-only'), '文档包含 MQTT read-only');
check(labDoc.includes('UDP 3334 receive-only'), '文档包含 UDP 3334 receive-only');
check(labDoc.includes('publish forbidden') || labDoc.includes('不得 publish'), '文档包含 publish forbidden');
check(labDoc.includes('HEVC decode forbidden') || labDoc.includes('不得启用 HEVC'), '文档包含 HEVC decode forbidden');
check(labDoc.includes('competition use forbidden') || labDoc.includes('不得用于比赛'), '文档包含 competition use forbidden');
check(labDoc.includes('我确认当前处于授权实验室环境'), '文档包含 required authorization phrase');
check(labDoc.includes('6001') && labDoc.includes('SOURCE_UNKNOWN'), '文档包含 6001 SOURCE_UNKNOWN');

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
  console.log('\n✅ 所有检查通过，v5.3.0 Combined Candidate 完整！');
  process.exit(0);
}
