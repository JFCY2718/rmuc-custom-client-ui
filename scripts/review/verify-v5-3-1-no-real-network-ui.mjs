#!/usr/bin/env node

/**
 * verify-v5-3-1-no-real-network-ui.mjs
 *
 * 验证 v5.3.1 No Real Network UI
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

console.log('🔍 验证 v5.3.1 No Real Network UI...\n');

// 1. 检查 topics.ts 没有被改成真实可联网 topic
console.log('📄 检查 topics.ts...');
const topicsPath = join(ROOT, 'src/protocol/topics.ts');
if (existsSync(topicsPath)) {
  const topics = readFileSync(topicsPath, 'utf-8');
  check(!topics.includes('CONFIRMED'), 'topics.ts 不包含 CONFIRMED 状态');
} else {
  check(false, 'topics.ts 存在');
}

// 2. 检查 officialReadiness 不包含 canConnectOfficial: true
console.log('\n🔒 检查安全标志...');
const readinessPath = join(ROOT, 'src/protocol/official/officialReadiness.ts');
if (existsSync(readinessPath)) {
  const readiness = readFileSync(readinessPath, 'utf-8');
  check(!readiness.includes('canConnectOfficial: true'), 'officialReadiness 不包含 canConnectOfficial: true');
} else {
  check(false, 'officialReadiness.ts 存在');
}

// 3. 检查 UI
console.log('\n🖥️ 检查 UI...');
const configPath = join(ROOT, 'src/components/ConfigPanel/ConfigPanel.tsx');
if (existsSync(configPath)) {
  const config = readFileSync(configPath, 'utf-8');
  check(!config.includes('一键连接官方'), 'UI 不包含"一键连接官方"');
  check(!config.includes('"Connect Official"') && !config.includes("'Connect Official'"), 'UI 不包含 Connect Official 按钮');
  check(!config.includes('"Publish Command"') && !config.includes("'Publish Command'"), 'UI 不包含 Publish Command 按钮');
  check(!config.includes('"Enable HEVC"') && !config.includes("'Enable HEVC'"), 'UI 不包含 Enable HEVC 按钮');
  check(!config.includes('READY_FOR_LAB_TEST passed'), 'UI 不包含 READY_FOR_LAB_TEST passed');
  check(!config.includes('competition-ready') || config.includes('not competition-ready'), 'UI 不包含 competition-ready 声明');
  check(!config.includes('比赛可用'), 'UI 不包含"比赛可用"');
  check(!config.includes('6001 official') && !config.includes('6001 官方'), 'UI 不包含 6001 official');
} else {
  for (let i = 0; i < 8; i++) check(false, `UI 检查 ${i + 1}`);
}

// 4. 检查 package scripts
console.log('\n📦 检查 package.json...');
const packagePath = join(ROOT, 'package.json');
if (existsSync(packagePath)) {
  const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
  const scripts = Object.values(packageJson.scripts || {});
  const hasDirectConnect = scripts.some(s => typeof s === 'string' && s.includes('192.168.12.1'));
  check(!hasDirectConnect, 'package scripts 不包含会直接连接 192.168.12.1 的命令');
  const hasDirectBind = scripts.some(s => typeof s === 'string' && s.includes('bind') && s.includes('3334'));
  check(!hasDirectBind, 'package scripts 不包含会直接 bind 3334 的命令');
} else {
  for (let i = 0; i < 2; i++) check(false, `package.json 检查 ${i + 1}`);
}

// 5. 检查 Tauri files
console.log('\n🦀 检查 Tauri 文件...');
const udpPath = join(ROOT, 'src-tauri/src/udp_socket_lab_impl.rs');
if (existsSync(udpPath)) {
  const udp = readFileSync(udpPath, 'utf-8');
  check(!udp.includes('UdpSocket::bind') || udp.includes('dry_run_only'), 'Tauri UDP 没有新增默认 bind');
} else {
  check(false, 'udp_socket_lab_impl.rs 存在');
}

const tcpPath = join(ROOT, 'src-tauri/src/mqtt_tcp_lab_impl.rs');
if (existsSync(tcpPath)) {
  const tcp = readFileSync(tcpPath, 'utf-8');
  check(!tcp.includes('TcpStream::connect') || tcp.includes('dry_run_only'), 'Tauri TCP 没有新增默认 connect');
} else {
  check(false, 'mqtt_tcp_lab_impl.rs 存在');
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
  console.log('\n✅ 所有检查通过，v5.3.1 No Real Network UI 完整！');
  process.exit(0);
}
