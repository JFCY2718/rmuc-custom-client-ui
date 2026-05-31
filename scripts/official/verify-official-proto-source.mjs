#!/usr/bin/env node

/**
 * verify-official-proto-source.mjs
 *
 * 验证 v5.0 Proto Source Report 完整性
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

console.log('🔍 验证 v5.0 Proto Source Report...\n');

// 1. 检查 OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md 存在
console.log('📁 检查文档存在...');
const reportPath = join(ROOT, 'docs/official/proto-source/OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md');
check(existsSync(reportPath), 'OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md 存在');

// 2. 检查文档区分 official original proto / derived-from-official-doc schema / official-candidate schema
console.log('\n📝 检查文档内容...');
if (existsSync(reportPath)) {
  const report = readFileSync(reportPath, 'utf-8');
  check(report.includes('official original proto'), '文档包含 official original proto 说明');
  check(report.includes('derived-from-official-doc schema'), '文档包含 derived-from-official-doc schema 说明');
  check(report.includes('official-candidate schema'), '文档包含 official-candidate schema 说明');
} else {
  check(false, 'OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md 存在');
}

// 3. 检查不存在把 official-candidate 伪装成 official original proto 的表述
console.log('\n🔒 检查安全边界...');
if (existsSync(reportPath)) {
  const report = readFileSync(reportPath, 'utf-8');
  check(
    !report.includes('official-candidate is official original proto'),
    '不存在把 official-candidate 伪装成 official original proto 的表述'
  );
}

// 4. 检查 rmuc_official_candidate.proto 仍存在
console.log('\n📄 检查 schema 文件...');
const candidateProtoPath = join(ROOT, 'src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto');
check(existsSync(candidateProtoPath), 'rmuc_official_candidate.proto 仍存在');

// 5. 检查文档包含安全声明
console.log('\n⚠️ 检查安全声明...');
if (existsSync(reportPath)) {
  const report = readFileSync(reportPath, 'utf-8');
  check(
    report.includes('不允许') || report.includes('Not allowed'),
    'OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md 包含安全声明'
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
  console.log('\n✅ 所有检查通过，v5.0 Proto Source Report 完整！');
  process.exit(0);
}
