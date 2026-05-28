# v4.6 Demo / Review Candidate Polish

> v4.6.0

## v4.6 做了什么

v4.6 将 v4.5 的 Locked Desktop Lab Candidate 整理成更适合演示、审查、交接和复现的候选版本。

### 具体交付

#### A. Review Status Model

1. **reviewCandidateStatus.ts** — ReviewCandidateStatus 类型和 createReviewCandidateReport()

#### B. Artifact Integrity

2. **generate-artifact-integrity-report.mjs** — 构建产物完整性报告生成
3. **verify-artifact-integrity-report.mjs** — 完整性报告验证
4. **ARTIFACT_INTEGRITY_REPORT.md** — 产物 sha256 清单

#### C. Review Documentation

5. **DEMO_REVIEW_SCRIPT.md** — 演示脚本（10 步）
6. **REVIEWER_CHECKLIST.md** — 审查清单（7 类审查）
7. **KNOWN_LIMITATIONS_AND_BLOCKERS.md** — 已知限制和阻断项
8. **V4_6_DEMO_REVIEW_CANDIDATE.md** — 本文档

#### D. Review Scripts

9. **verify-demo-review-candidate.mjs** — 演示候选验证
10. **review-candidate-summary.mjs** — 审查候选 QC 汇总

#### E. UI

11. **ConfigPanel.tsx** — 新增 "Demo / Review Candidate Summary" 折叠区

### Demo / Review Candidate 与 Locked Lab Candidate 的区别

| 方面 | Locked Lab Candidate (v4.5) | Demo / Review Candidate (v4.6) |
|------|---------------------------|-------------------------------|
| 重点 | 锁定状态 + 构建产物 | 演示 + 审查 + 交接 |
| 文档 | Manifest + Runbook + Rollback | Demo Script + Reviewer Checklist + Limitations |
| 产物完整性 | 基础清单 | sha256 完整性报告 |
| UI | Unlock Criteria 摘要 | + Demo/Review Summary |
| 状态模型 | LabCandidateStatus | + ReviewCandidateStatus |

### Artifact Integrity Report 的作用

- 记录构建产物的 sha256 哈希值
- 用于验证产物完整性
- 用于交接时确认产物未被篡改

### Review Checklist 的作用

- 提供系统化的审查框架
- 覆盖架构、协议、安全、桌面、图传、诊断、回滚 7 个方面
- 帮助评审者快速了解项目状态

### 当前适合演示什么

1. UI 组件和交互
2. Mock 模式数据流
3. DevOfficial JSON / protobuf-dev 编解码
4. Official-candidate codec 和 mapper
5. Command fake publish 链路
6. Video dry-run 面板
7. Diagnostics 导出
8. Official Unlock Criteria 状态
9. 安全锁定状态

### 当前不适合做什么

1. 连接官方服务器
2. 接收真实比赛数据
3. 显示真实视频流
4. 用于比赛

### 下一步 v4.7

- 如果 topic 证据补齐：做 Topic Confirmation Patch
- 如果没有 topic 证据：做 UI/UX polish 或 reviewer feedback iteration

### 当前仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — 只有 official-candidate
4. **Codec 未正式** — 不替换 PlaceholderProtoCodec
5. **Mapper 未正式** — 所有映射为 candidate-only
6. **HEVC 解码未实现**
7. **真实网络未连接**
