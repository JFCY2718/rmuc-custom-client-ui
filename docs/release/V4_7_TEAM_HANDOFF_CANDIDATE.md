# v4.7.0 UI/UX Freeze + Team Handoff Candidate

> 版本：v4.7.0
> 日期：2026-05-31
> 状态：已完成

## 版本目标

将项目整理成团队交接候选版本，冻结当前 UI/UX，补齐队友上手文档、审查清单和本地运行说明。

## 主要变更

### 新增文档

1. **团队交接指南** (`docs/team/TEAM_HANDOFF_GUIDE.md`)
   - 项目概述
   - 能演示什么 / 不能做什么
   - 如何开始（克隆、安装、运行、构建）
   - 如何回滚
   - 关键文档链接

2. **本地环境配置** (`docs/team/LOCAL_SETUP_FOR_TEAMMATES.md`)
   - 系统要求（Ubuntu 22.04）
   - Node.js 安装
   - Rust 安装
   - Tauri 依赖安装
   - 常见问题解答

3. **演示流程指南** (`docs/team/DEMO_FLOW_FOR_REVIEW.md`)
   - 10 步演示流程
   - 安全状态展示
   - Mock / DevOfficial / official-candidate 模式切换
   - 禁止演示事项

4. **已知限制** (`docs/team/KNOWN_LIMITATIONS.md`)
   - 协议层限制（topic / proto / mapper）
   - 网络层限制（不真实联网 / UDP / HEVC）
   - 平台层限制
   - 功能限制
   - 后续版本计划

5. **禁止修改清单** (`docs/team/WHAT_NOT_TO_CHANGE.md`)
   - 绝对禁止修改（topics.ts / OfficialLocked / proto 位置 / socket guard / QC 脚本）
   - 谨慎修改（ConfigPanel / DiagnosticsPanel / VideoStreamPanel）
   - 修改流程
   - 违反后果
   - 回滚方案

6. **UI/UX 冻结说明** (`docs/team/UI_UX_FREEZE_NOTES.md`)
   - 已冻结区域（安全状态 / 核心面板 / 协议调试 / 视频面板）
   - 可优化区域（样式 / 交互 / 新增功能）
   - 不能改动的安全语义
   - 冻结理由
   - 后续解冻计划

### 新增脚本

1. **团队交接验证脚本** (`scripts/team/verify-team-handoff.mjs`)
   - 检查团队交接文档存在性
   - 检查关键文件存在性
   - 检查 README 包含团队交接链接
   - 检查 agent 指令文件包含安全规则（该文件已移除）
   - 检查 package.json 包含 team:handoff 脚本

### 更新文档

1. **README.md**
   - 新增 v4.7 Team Handoff Candidate 小节
   - 更新 Continuation / Handoff 信息

2. **agent 指令文件**（已移除）
   - 更新当前最新版本为 v4.7.0
   - 添加 team:handoff 到必跑验证命令

3. **docs/HANDOFF_TO_NEXT_SESSION.md**
   - 更新版本为 v4.7.0
   - 添加 Key v4.7 Files 部分
   - 添加 team:handoff 到 Required Verification Commands
   - 更新 Next Recommended Sprint

4. **docs/PROTOCOL_GAP_REGISTER.md**
   - 更新最后更新版本为 v4.7.0

5. **docs/qc/RELEASE_SANITY_CHECK.md**
   - 更新最后更新版本为 v4.7.0
   - 添加 team:handoff 到必跑脚本列表

6. **scripts/qc/full-local-qc-summary.mjs**
   - 添加 v4.7 team:handoff 脚本检查
   - 添加 v4.7 团队交接文档检查

7. **scripts/qc/release-sanity-qc.mjs**
   - 添加 v4.7 团队交接文档检查

## 安全边界

本版本严格遵守以下安全边界：

- ❌ 不连接真实官方服务器
- ❌ 不接真实 MQTT
- ❌ 不接真实 UDP/HEVC
- ❌ 不打开任何 socket
- ❌ 不解锁 OfficialLocked
- ❌ 不修改 topics.ts
- ❌ 不把 UNKNOWN topic 当 official topic
- ❌ 不把 official-candidate proto 当官方 .proto

## 验证命令

```bash
npm run team:handoff
npm run build
```

## 后续版本建议

- **v4.8.0**: Offline Demo Release（如果没有官方 topic 证据）
- **v5.0.0**: Official Topic / Proto Evidence Patch（如果有官方 topic 证据）

## 状态

- canUseInCompetition = false
- canConnectOfficial = false
- canOpenNetworkSockets = false
- OfficialLocked = locked
- 不能用于比赛
