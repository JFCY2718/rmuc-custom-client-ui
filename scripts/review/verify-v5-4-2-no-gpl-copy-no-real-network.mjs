#!/usr/bin/env node

/**
 * verify-v5-4-2-no-gpl-copy-no-real-network.mjs
 *
 * 验证 v5.4.2 无 GPL 复制 + 无真实网络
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

console.log('🔍 验证 v5.4.2 No GPL Copy + No Real Network...\n');

// 1. 检查不存在 RM-UI-Designer 复制目录
console.log('📁 检查无 GPL 复制...');
check(!existsSync(join(ROOT, 'src/rmui-designer')), '不存在 src/rmui-designer 目录');
check(!existsSync(join(ROOT, 'vendor/rmui-designer')), '不存在 vendor/rmui-designer 目录');
check(!existsSync(join(ROOT, 'third-party/rmui-designer')), '不存在 third-party/rmui-designer 目录');

// 2. 检查 package.json 不新增 GPL 依赖
console.log('\n📦 检查 package.json...');
const packageJson = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
const allDeps = { ...packageJson.dependencies, ...packageJson.devDependencies };
const gplDeps = Object.keys(allDeps).filter(d => d.includes('rmui') || d.includes('rm-ui') || d.includes('gpl'));
check(gplDeps.length === 0, 'package.json 不包含 GPL 相关依赖');

// 3. 检查 src 不包含禁止内容
console.log('\n🚫 检查禁止内容...');
const configPath = join(ROOT, 'src/components/ConfigPanel/ConfigPanel.tsx');
if (existsSync(configPath)) {
  const config = readFileSync(configPath, 'utf-8');
  check(!config.includes('Send to Referee System'), 'src 不包含 Send to Referee System');
  check(!config.includes('Generate Embedded Code'), 'src 不包含 Generate Embedded Code');
  check(!config.includes('Connect Official'), 'src 不包含 Connect Official');
  check(!config.includes('Publish Command'), 'src 不包含 Publish Command');
  check(!config.includes('Enable HEVC'), 'src 不包含 Enable HEVC');
} else {
  for (let i = 0; i < 5; i++) check(false, `ConfigPanel 检查 ${i + 1}`);
}

// 4. 检查 topics.ts
console.log('\n📄 检查 topics.ts...');
const topicsPath = join(ROOT, 'src/protocol/topics.ts');
if (existsSync(topicsPath)) {
  const topics = readFileSync(topicsPath, 'utf-8');
  check(!topics.includes('CONFIRMED'), 'topics.ts 没有被改成真实可联网 topic');
} else {
  check(false, 'topics.ts 存在');
}

// 5. 检查 officialReadiness
console.log('\n🔒 检查安全标志...');
const readinessPath = join(ROOT, 'src/protocol/official/officialReadiness.ts');
if (existsSync(readinessPath)) {
  const readiness = readFileSync(readinessPath, 'utf-8');
  check(!readiness.includes('canConnectOfficial: true'), 'officialReadiness 不包含 canConnectOfficial: true');
} else {
  check(false, 'officialReadiness.ts 存在');
}

// 6. 检查 package scripts
console.log('\n📦 检查 package scripts...');
const scripts = Object.values(packageJson.scripts || {});
const hasDirectConnect = scripts.some(s => typeof s === 'string' && s.includes('192.168.12.1'));
check(!hasDirectConnect, 'package scripts 不包含直接连接 192.168.12.1 的命令');
const hasDirectBind = scripts.some(s => typeof s === 'string' && s.includes('bind') && s.includes('3334'));
check(!hasDirectBind, 'package scripts 不包含直接 bind 3334 的命令');

// 7. 检查 Tauri 文件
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
  console.log('\n✅ 所有检查通过，v5.4.2 No GPL Copy + No Real Network 完整！');
  process.exit(0);
}
