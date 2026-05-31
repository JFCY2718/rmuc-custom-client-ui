#!/usr/bin/env node

/**
 * verify-v5-2-manual-lab-planning.mjs
 *
 * 验证 v5.2 Manual Lab Planning
 *
 * 版本：v5.2.0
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

console.log('🔍 验证 v5.2 Manual Lab Planning...\n');

// 1. 检查文档存在
console.log('📁 检查文档存在...');
check(existsSync(join(ROOT, 'docs/official/v5/V5_2_MANUAL_MQTT_UDP_LAB_CANDIDATE_PLANNING.md')), 'V5_2_MANUAL_MQTT_UDP_LAB_CANDIDATE_PLANNING.md 存在');
check(existsSync(join(ROOT, 'docs/lab/v5.2/MQTT_MANUAL_LAB_RUNBOOK.md')), 'MQTT_MANUAL_LAB_RUNBOOK.md 存在');
check(existsSync(join(ROOT, 'docs/lab/v5.2/UDP_3334_MANUAL_LAB_RUNBOOK.md')), 'UDP_3334_MANUAL_LAB_RUNBOOK.md 存在');
check(existsSync(join(ROOT, 'docs/lab/v5.2/NO_REAL_NETWORK_SAFETY_RULES.md')), 'NO_REAL_NETWORK_SAFETY_RULES.md 存在');

// 2. 检查状态模型存在
console.log('\n📄 检查状态模型...');
check(existsSync(join(ROOT, 'src/protocol/official/manualLabReadiness.ts')), 'manualLabReadiness.ts 存在');

// 3. 检查状态模型内容
if (existsSync(join(ROOT, 'src/protocol/official/manualLabReadiness.ts'))) {
  const readiness = readFileSync(join(ROOT, 'src/protocol/official/manualLabReadiness.ts'), 'utf-8');
  check(readiness.includes('canConnectOfficial: false'), 'manualLabReadiness.ts 包含 canConnectOfficial: false');
  check(readiness.includes('canOpenNetworkSockets: false'), 'manualLabReadiness.ts 包含 canOpenNetworkSockets: false');
  check(readiness.includes('canUseInCompetition: false'), 'manualLabReadiness.ts 包含 canUseInCompetition: false');
  check(readiness.includes('dryRunOnly: true'), 'manualLabReadiness.ts 包含 dryRunOnly: true');
  check(readiness.includes('bindAttemptAllowed: false'), 'manualLabReadiness.ts 包含 bindAttemptAllowed: false');
  check(readiness.includes('decodeAllowed: false'), 'manualLabReadiness.ts 包含 decodeAllowed: false');
}

// 4. 检查文档内容
console.log('\n📝 检查文档内容...');
const planningPath = join(ROOT, 'docs/official/v5/V5_2_MANUAL_MQTT_UDP_LAB_CANDIDATE_PLANNING.md');
if (existsSync(planningPath)) {
  const content = readFileSync(planningPath, 'utf-8');
  check(content.includes('192.168.12.1'), '文档包含 192.168.12.1');
  check(content.includes('3333'), '文档包含 3333');
  check(content.includes('UDP 3334'), '文档包含 UDP 3334');
  check(content.includes('6001') && content.includes('SOURCE_UNKNOWN'), '文档包含 6001 SOURCE_UNKNOWN');
  check(content.includes('不真实连接') || content.includes('不真实联网') || content.includes('planning only'), '文档包含 no real network 声明');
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
  console.log('\n✅ 所有检查通过，v5.2 Manual Lab Planning 完整！');
  process.exit(0);
}
