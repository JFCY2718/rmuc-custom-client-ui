#!/usr/bin/env node

/**
 * verify-v5-1-schema-alignment.mjs
 *
 * 验证 v5.1 Schema Alignment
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

console.log('🔍 验证 v5.1 Schema Alignment...\n');

// 1. 检查 Schema Alignment Report 存在
console.log('📁 检查文档存在...');
const reportPath = join(ROOT, 'docs/official/schema-alignment/OFFICIAL_SCHEMA_ALIGNMENT_REPORT_V5_1.md');
check(existsSync(reportPath), 'OFFICIAL_SCHEMA_ALIGNMENT_REPORT_V5_1.md 存在');

// 2. 检查文档内容
console.log('\n📝 检查文档内容...');
if (existsSync(reportPath)) {
  const content = readFileSync(reportPath, 'utf-8');
  check(content.includes('NOT_FOUND') || content.includes('official standalone .proto'), '文档包含 official standalone .proto = NOT_FOUND');
  check(content.includes('CONFIRMED_BY_OFFICIAL_DOC') && content.includes('PDF message definitions'), '文档包含 PDF message definitions = CONFIRMED_BY_OFFICIAL_DOC');
  check(content.includes('topic') && content.includes('instruction name'), '文档包含 topic = instruction name');
  check(content.includes('QoS') || content.includes('qos'), '文档包含 QoS 说明');
  check(content.includes('UDP 3334'), '文档包含 UDP 3334');
  check(content.includes('6001') && content.includes('SOURCE_UNKNOWN'), '文档包含 6001 SOURCE_UNKNOWN');
} else {
  for (let i = 0; i < 6; i++) {
    check(false, `文档内容检查 ${i + 1}`);
  }
}

// 3. 检查 officialSchemaAlignment.ts 存在
console.log('\n📄 检查状态模型...');
const alignmentPath = join(ROOT, 'src/protocol/official/officialSchemaAlignment.ts');
check(existsSync(alignmentPath), 'officialSchemaAlignment.ts 存在');

// 4. 检查 officialSchemaAlignment.ts 包含安全标志
if (existsSync(alignmentPath)) {
  const alignment = readFileSync(alignmentPath, 'utf-8');
  check(alignment.includes('canConnectOfficial: false'), 'officialSchemaAlignment.ts 包含 canConnectOfficial: false');
  check(alignment.includes('canUseInCompetition: false'), 'officialSchemaAlignment.ts 包含 canUseInCompetition: false');
  check(alignment.includes('canOpenNetworkSockets: false'), 'officialSchemaAlignment.ts 包含 canOpenNetworkSockets: false');
  check(alignment.includes('labVerified: false'), 'officialSchemaAlignment.ts 包含 labVerified: false');
} else {
  for (let i = 0; i < 4; i++) {
    check(false, `officialSchemaAlignment.ts 安全检查 ${i + 1}`);
  }
}

// 5. 检查 candidate proto 头部注释
console.log('\n🔒 检查 proto 安全...');
const protoPath = join(ROOT, 'src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto');
if (existsSync(protoPath)) {
  const proto = readFileSync(protoPath, 'utf-8');
  check(
    proto.includes('NOT an official') || proto.includes('NOT official'),
    'candidate proto 头部包含 NOT official 注释'
  );
} else {
  check(false, 'candidate proto 存在');
}

// 6. 检查不存在 src/protocol/protobuf/official/ 目录（除非只有 README）
console.log('\n📁 检查 official 目录...');
const officialDir = join(ROOT, 'src/protocol/protobuf/official');
if (existsSync(officialDir)) {
  // 如果存在，检查是否只有 README
  const fs = await import('fs');
  const files = fs.readdirSync(officialDir);
  const hasOnlyReadme = files.length === 0 || (files.length === 1 && files[0] === 'README.md');
  check(hasOnlyReadme, 'official 目录只有 README 或为空');
} else {
  check(true, 'official 目录不存在');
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
  console.log('\n✅ 所有检查通过，v5.1 Schema Alignment 完整！');
  process.exit(0);
}
