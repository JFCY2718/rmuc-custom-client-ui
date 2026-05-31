#!/usr/bin/env node

/**
 * verify-v5-2-1-no-authorization-no-network.mjs
 *
 * 验证 v5.2.1 No Authorization No Network
 *
 * 版本：v5.2.1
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

console.log('🔍 验证 v5.2.1 No Authorization No Network...\n');

// 1. 检查 topics.ts 没有被改成真实可联网 topic
console.log('📄 检查 topics.ts...');
const topicsPath = join(ROOT, 'src/protocol/topics.ts');
if (existsSync(topicsPath)) {
  const topics = readFileSync(topicsPath, 'utf-8');
  check(!topics.includes('CONFIRMED'), 'topics.ts 不包含 CONFIRMED 状态');
} else {
  check(false, 'topics.ts 存在');
}

// 2. 检查安全标志
console.log('\n🔒 检查安全标志...');
const readinessPath = join(ROOT, 'src/protocol/official/officialReadiness.ts');
if (existsSync(readinessPath)) {
  const readiness = readFileSync(readinessPath, 'utf-8');
  check(!readiness.includes('canConnectOfficial: true'), 'officialReadiness 不包含 canConnectOfficial: true');
} else {
  check(false, 'officialReadiness.ts 存在');
}

// 3. 检查 manualLabReadiness
const manualPath = join(ROOT, 'src/protocol/official/manualLabReadiness.ts');
if (existsSync(manualPath)) {
  const manual = readFileSync(manualPath, 'utf-8');
  check(!manual.includes('canConnectOfficial: true'), 'manualLabReadiness 不包含 canConnectOfficial: true');
} else {
  check(false, 'manualLabReadiness.ts 存在');
}

// 4. 检查 manualLabAuthorization
const authorizationPath = join(ROOT, 'src/protocol/official/manualLabAuthorization.ts');
if (existsSync(authorizationPath)) {
  const authorization = readFileSync(authorizationPath, 'utf-8');
  check(!authorization.includes('canConnectOfficial: true'), 'manualLabAuthorization 不包含 canConnectOfficial: true');
  check(!authorization.includes('canOpenNetworkSockets: true'), 'manualLabAuthorization 不包含 canOpenNetworkSockets: true');
  check(!authorization.includes('publishAllowed: true'), 'manualLabAuthorization 不包含 publishAllowed: true');
  check(!authorization.includes('hevcDecodeAllowed: true'), 'manualLabAuthorization 不包含 hevcDecodeAllowed: true');
} else {
  for (let i = 0; i < 4; i++) {
    check(false, `manualLabAuthorization 检查 ${i + 1}`);
  }
}

// 5. 检查 UI
console.log('\n🖥️ 检查 UI...');
const configPath = join(ROOT, 'src/components/ConfigPanel/ConfigPanel.tsx');
if (existsSync(configPath)) {
  const config = readFileSync(configPath, 'utf-8');
  check(!config.includes('Connect Official'), 'UI 不包含 Connect Official');
  check(!config.includes('Publish Command'), 'UI 不包含 Publish Command');
  check(!config.includes('Enable HEVC'), 'UI 不包含 Enable HEVC');
  check(!config.includes('READY_FOR_LAB_TEST passed'), 'UI 不包含 READY_FOR_LAB_TEST passed');
  check(!config.includes('competition-ready') || config.includes('not competition-ready'), 'UI 不包含 competition-ready 声明');
} else {
  for (let i = 0; i < 5; i++) {
    check(false, `UI 检查 ${i + 1}`);
  }
}

// 6. 检查 package scripts
console.log('\n📦 检查 package.json...');
const packagePath = join(ROOT, 'package.json');
if (existsSync(packagePath)) {
  const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
  const scripts = Object.values(packageJson.scripts || {});
  const hasDirectConnect = scripts.some(s => typeof s === 'string' && s.includes('192.168.12.1'));
  check(!hasDirectConnect, 'package scripts 不包含会直接连接 192.168.12.1 的命令');
} else {
  check(false, 'package.json 存在');
}

// 7. 检查 Tauri files
console.log('\n🦀 检查 Tauri 文件...');
const udpPath = join(ROOT, 'src-tauri/src/udp_socket_lab_impl.rs');
if (existsSync(udpPath)) {
  const udp = readFileSync(udpPath, 'utf-8');
  check(!udp.includes('UdpSocket::bind') || udp.includes('dry_run_only'), 'Tauri UDP 没有新增默认 bind');
} else {
  check(false, 'udp_socket_lab_impl.rs 存在');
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
  console.log('\n✅ 所有检查通过，v5.2.1 No Authorization No Network 完整！');
  process.exit(0);
}
