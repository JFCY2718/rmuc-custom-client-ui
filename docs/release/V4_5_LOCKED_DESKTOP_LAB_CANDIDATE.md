# v4.5 Locked Desktop Lab Candidate

> v4.5.0

## v4.5 做了什么

v4.5 将当前项目整理成"锁定版桌面实验候选交付包"。

### 具体交付

#### A. Lab Candidate Status Model

1. **labCandidateStatus.ts** — LabCandidateStatus 类型和 createLockedLabCandidateReport()

#### B. Release Documentation

2. **DESKTOP_LAB_CANDIDATE_MANIFEST.md** — 候选包清单
3. **OPERATOR_DRY_RUN_RUNBOOK.md** — 操作员 dry-run 手册
4. **LOCKED_CANDIDATE_ROLLBACK_AND_RECOVERY.md** — 回滚与恢复指南
5. **V4_5_LOCKED_DESKTOP_LAB_CANDIDATE.md** — 本文档

#### C. Release Scripts

6. **collect-release-artifact-inventory.mjs** — 构建产物清单
7. **verify-locked-lab-candidate.mjs** — 候选包验证
8. **locked-candidate-qc-summary.mjs** — QC 汇总

### 为什么叫 Locked Desktop Lab Candidate

- **Locked** — OfficialLocked 继续锁定，canConnectOfficial=false
- **Desktop** — Tauri 桌面壳已构建通过
- **Lab** — 仅用于实验室 dry-run 测试
- **Candidate** — 不是正式发布，不是比赛版本

### 当前已具备哪些能力

| 能力 | 状态 |
|------|------|
| Mock 模式 | ✅ 完全可用 |
| DevOfficial JSON codec | ✅ 完全可用 |
| DevOfficial protobuf-dev codec | ✅ 完全可用 |
| Official-candidate codec | ✅ 22 消息 |
| Official-candidate mapper | ✅ 19 消息 |
| Tauri 桌面构建 | ✅ .deb / .rpm / .AppImage |
| 诊断导出 | ✅ 可用 |
| 视频 dry-run 面板 | ✅ 可用 |
| Topic 证据登记表 | ✅ 37 条消息 |
| 解锁条件 | ✅ 10 项定义 |
| 回滚计划 | ✅ 可用 |

### 当前仍缺哪些证据

1. **官方 topic 字符串** — PDF 未提供
2. **官方 .proto 文件** — 未获取
3. **QoS / frequency** — PDF 未指定
4. **broker transport** — 未确认

### 为什么仍不能 READY_FOR_LAB_TEST

- topicStatus 全部 UNKNOWN
- QoS / frequency 未确认
- Lab Gate 默认未开启
- 只有 candidate-level 证据

### 为什么仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — 只有 official-candidate
4. **Codec 未正式** — 不替换 PlaceholderProtoCodec
5. **Mapper 未正式** — 所有映射为 candidate-only
6. **HEVC 解码未实现**
7. **真实网络未连接**

### 如何运行 release QC

```bash
npm run release:artifact-inventory
npm run release:locked-candidate
npm run release:locked-summary
```

### 如何生成/检查桌面构建产物

```bash
# 检查已有产物
npm run release:artifact-inventory

# 重新构建（需要 Rust 环境）
npm run tauri:build
```

### 下一步 v4.6

- 如果官方 topic 证据补齐：做 Topic Confirmation Patch
- 如果没有 topic 证据：做 Integrated Manual Review / Demo Candidate
