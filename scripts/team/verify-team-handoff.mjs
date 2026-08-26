#!/usr/bin/env node

/**
 * verify-team-handoff.mjs
 *
 * 验证团队交接文档和配置完整性
 *
 * 版本：v4.7.0
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

const ROOT = process.cwd();

// 必须存在的文档
const REQUIRED_DOCS = [
  'docs/team/TEAM_HANDOFF_GUIDE.md',
  'docs/team/LOCAL_SETUP_FOR_TEAMMATES.md',
  'docs/team/DEMO_FLOW_FOR_REVIEW.md',
  'docs/team/KNOWN_LIMITATIONS.md',
  'docs/team/WHAT_NOT_TO_CHANGE.md',
  'docs/team/UI_UX_FREEZE_NOTES.md',
];

// 必须存在的关键文件
// 注：CLAUDE.md 已从仓库移除并加入 .gitignore，不再作为必需文件。
const REQUIRED_FILES = [
  'README.md',
  'docs/HANDOFF_TO_NEXT_CC_SESSION.md',
  'src/components/ConfigPanel/ConfigPanel.tsx',
  'src/components/DiagnosticsPanel/DiagnosticsPanel.tsx',
  'src/components/VideoStreamPanel/VideoStreamPanel.tsx',
  'src/state/review/reviewCandidateStatus.ts',
];

// README 必须包含的关键词
// 注：原先要求 README 里出现 "Team Handoff" 和 "team:handoff" 字面量。
// README 现在通过文档索引链接到 docs/team/TEAM_HANDOFF_GUIDE.md，
// 断言字面量只会阻止 README 被改写，改为断言被链接的文档存在（见下）。
const README_KEYWORDS = [];

// 团队交接指南必须存在
const HANDOFF_GUIDE = 'docs/team/TEAM_HANDOFF_GUIDE.md';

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

console.log('🔍 验证团队交接配置...\n');

// 1. 检查文档存在
console.log('📁 检查团队交接文档...');
for (const doc of REQUIRED_DOCS) {
  const path = join(ROOT, doc);
  check(existsSync(path), `文档存在: ${doc}`);
}

// 2. 检查关键文件存在
console.log('\n📁 检查关键文件...');
for (const file of REQUIRED_FILES) {
  const path = join(ROOT, file);
  check(existsSync(path), `文件存在: ${file}`);
}

// 3. 检查团队交接指南存在
console.log('\n📝 检查 README 内容...');
const readmePath = join(ROOT, 'README.md');
if (existsSync(readmePath)) {
  const readme = readFileSync(readmePath, 'utf-8');
  for (const keyword of README_KEYWORDS) {
    check(readme.includes(keyword), `README 包含: ${keyword}`);
  }
  check(readme.includes(HANDOFF_GUIDE), `README 链接到 ${HANDOFF_GUIDE}`);
}

check(existsSync(join(ROOT, HANDOFF_GUIDE)), `${HANDOFF_GUIDE} 存在`);

// 5. 检查 ConfigPanel 存在
console.log('\n🧩 检查组件...');
const configPanelPath = join(ROOT, 'src/components/ConfigPanel/ConfigPanel.tsx');
check(existsSync(configPanelPath), 'ConfigPanel 组件存在');

// 6. 检查 ReviewStatusPanel 存在
const reviewPanelPath = join(ROOT, 'src/components/ReviewStatusPanel/ReviewStatusPanel.tsx');
if (existsSync(reviewPanelPath)) {
  check(true, 'ReviewStatusPanel 组件存在');
} else {
  // ReviewStatusPanel 可能是可选的
  console.log('ℹ️  ReviewStatusPanel 不存在（可选组件）');
}

// 7. 检查 package.json 包含 team:handoff
console.log('\n📦 检查 package.json...');
const packagePath = join(ROOT, 'package.json');
if (existsSync(packagePath)) {
  const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
  check(
    packageJson.scripts && packageJson.scripts['team:handoff'],
    'package.json 包含 team:handoff 脚本'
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
  console.log('\n✅ 所有检查通过，团队交接配置完整！');
  process.exit(0);
}
