#!/usr/bin/env node

/**
 * verify-v5-4-authorization.mjs
 *
 * 验证 v5.4.0 授权状态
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

console.log('🔍 验证 v5.4.0 授权状态...\n');

// 1. 检查 UI 显示授权已接收
console.log('🖥️ 检查 UI...');
const configPath = join(ROOT, 'src/components/ConfigPanel/ConfigPanel.tsx');
if (existsSync(configPath)) {
  const config = readFileSync(configPath, 'utf-8');
  check(config.includes('v5.4.0'), 'UI 包含 v5.4.0');
  check(config.includes('AUTHORIZED') || config.includes('授权'), 'UI 包含授权状态');
  check(config.includes('READY_FOR_MANUAL_EXECUTION') || config.includes('Ready for manual'), 'UI 包含准备手动执行');
  check(!config.includes('AWAITING_EXPLICIT_AUTHORIZATION'), 'UI 不再显示等待授权');
} else {
  for (let i = 0; i < 4; i++) check(false, `UI 检查 ${i + 1}`);
}

// 2. 检查安全标志
console.log('\n🔒 检查安全标志...');
const verifierPath = join(ROOT, 'src/protocol/official/labAuthorizationVerifier.ts');
if (existsSync(verifierPath)) {
  const verifier = readFileSync(verifierPath, 'utf-8');
  check(verifier.includes('canConnectOfficial: false'), 'labAuthorizationVerifier 包含 canConnectOfficial: false');
  check(verifier.includes('canOpenNetworkSockets: false'), 'labAuthorizationVerifier 包含 canOpenNetworkSockets: false');
  check(verifier.includes('canUseInCompetition: false'), 'labAuthorizationVerifier 包含 canUseInCompetition: false');
  check(verifier.includes('officialLocked: true'), 'labAuthorizationVerifier 包含 officialLocked: true');
  check(verifier.includes('labVerified: false'), 'labAuthorizationVerifier 包含 labVerified: false');
} else {
  for (let i = 0; i < 5; i++) check(false, `verifier 检查 ${i + 1}`);
}

// 3. 检查 UI 不包含禁止内容
console.log('\n🚫 检查禁止内容...');
if (existsSync(configPath)) {
  const config = readFileSync(configPath, 'utf-8');
  check(!config.includes('一键连接官方'), 'UI 不包含"一键连接官方"');
  check(!config.includes('"Connect Official"'), 'UI 不包含 Connect Official 按钮');
  check(!config.includes('"Publish Command"'), 'UI 不包含 Publish Command 按钮');
  check(!config.includes('"Enable HEVC"'), 'UI 不包含 Enable HEVC 按钮');
  check(!config.includes('READY_FOR_LAB_TEST passed'), 'UI 不包含 READY_FOR_LAB_TEST passed');
  check(!config.includes('competition-ready') || config.includes('not competition-ready'), 'UI 不包含 competition-ready 声明');
  check(!config.includes('比赛可用'), 'UI 不包含"比赛可用"');
} else {
  for (let i = 0; i < 7; i++) check(false, `禁止内容检查 ${i + 1}`);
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
  console.log('\n✅ 所有检查通过，v5.4.0 授权状态正确！');
  process.exit(0);
}
