#!/usr/bin/env node

/**
 * verify-v5-4-6-no-real-network-no-fake-feedback.mjs
 *
 * 验证 v5.4.6 No Real Network + No Fake Feedback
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

console.log('🔍 验证 v5.4.6 No Real Network + No Fake Feedback...\n');

// 1. 检查 topics.ts
console.log('📄 检查 topics.ts...');
const topicsPath = join(ROOT, 'src/protocol/topics.ts');
if (existsSync(topicsPath)) {
  const topics = readFileSync(topicsPath, 'utf-8');
  check(!topics.includes('CONFIRMED'), 'topics.ts 没有被改成真实可联网 topic');
} else {
  check(false, 'topics.ts 存在');
}

// 2. 检查 officialReadiness
console.log('\n🔒 检查安全标志...');
const readinessPath = join(ROOT, 'src/protocol/official/officialReadiness.ts');
if (existsSync(readinessPath)) {
  const readiness = readFileSync(readinessPath, 'utf-8');
  check(!readiness.includes('canConnectOfficial: true'), 'officialReadiness 不包含 canConnectOfficial: true');
} else {
  check(false, 'officialReadiness.ts 存在');
}

// 3. 检查 package scripts
console.log('\n📦 检查 package scripts...');
const packageJson = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
const scripts = Object.values(packageJson.scripts || {});
check(!scripts.some(s => typeof s === 'string' && s.includes('192.168.12.1')), 'package scripts 不包含直接连接 192.168.12.1 的命令');
check(!scripts.some(s => typeof s === 'string' && s.includes('bind') && s.includes('3334')), 'package scripts 不包含直接 bind 3334 的命令');

// 4. 检查 src 不包含禁止内容
console.log('\n🚫 检查禁止内容...');
const configPath = join(ROOT, 'src/components/ConfigPanel/ConfigPanel.tsx');
if (existsSync(configPath)) {
  const config = readFileSync(configPath, 'utf-8');
  check(!config.includes('Connect Official'), 'src 不包含 Connect Official');
  check(!config.includes('一键连接官方'), 'src 不包含 一键连接官方');
  check(!config.includes('Publish Command'), 'src 不包含 Publish Command');
  check(!config.includes('Enable HEVC'), 'src 不包含 Enable HEVC');
  check(!config.includes('READY_FOR_LAB_TEST passed'), 'src 不包含 READY_FOR_LAB_TEST passed');
  check(!config.includes('competition-ready') || config.includes('not competition-ready'), 'src 不包含 competition-ready');
  check(!config.includes('比赛可用'), 'src 不包含 比赛可用');
  check(!config.includes('6001 official'), 'src 不包含 6001 official');
} else {
  for (let i = 0; i < 8; i++) check(false, `ConfigPanel 检查 ${i + 1}`);
}

// 5. 检查 Tauri 文件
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

// 6. 检查新增 operatorHud 文件不包含网络导入
console.log('\n📄 检查 operatorHud 文件...');
const hudFiles = [
  'src/ui/operatorHud/operatorHudFeedbackTriage.ts',
  'src/ui/operatorHud/operatorHudIssueRegister.ts',
  'src/ui/operatorHud/operatorHudFixPlan.ts',
];
for (const file of hudFiles) {
  const filePath = join(ROOT, file);
  if (existsSync(filePath)) {
    const content = readFileSync(filePath, 'utf-8');
    check(!content.includes('from "mqtt') && !content.includes("from 'mqtt"), `${file} 不包含 mqtt import`);
    check(!content.includes('from "udp') && !content.includes("from 'udp"), `${file} 不包含 udp import`);
    check(!content.includes('invoke('), `${file} 不包含 tauri invoke`);
    check(!content.includes('from "net"') && !content.includes('require("net")') && !content.match(/^import.*from.*socket/m), `${file} 不包含 socket import`);
  } else {
    for (let i = 0; i < 4; i++) check(false, `${file} 检查 ${i + 1}`);
  }
}

// 7. 检查新增文档不包含伪造验收结果
console.log('\n📄 检查文档不包含伪造验收...');
const docFiles = [
  'docs/operator/OPERATOR_FEEDBACK_RESULT_V5_4_6.md',
  'docs/operator/HUD_USABILITY_ISSUE_REGISTER_V5_4_6.md',
  'docs/operator/HUD_USABILITY_FIX_PLAN_V5_4_6.md',
  'docs/release/V5_4_6_OPERATOR_FEEDBACK_TRIAGE_HUD_FIX_PLAN.md',
];
for (const file of docFiles) {
  const filePath = join(ROOT, file);
  if (existsSync(filePath)) {
    const content = readFileSync(filePath, 'utf-8').toLowerCase();
    check(!content.includes('operator approved'), `${file} 不包含 operator approved`);
    check(!content.includes('usability accepted'), `${file} 不包含 usability accepted`);
    check(!content.includes('验收通过'), `${file} 不包含 验收通过`);
  } else {
    for (let i = 0; i < 3; i++) check(false, `${file} 检查 ${i + 1}`);
  }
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
  console.log('\n✅ 所有检查通过，v5.4.6 No Real Network + No Fake Feedback 完整！');
  process.exit(0);
}
