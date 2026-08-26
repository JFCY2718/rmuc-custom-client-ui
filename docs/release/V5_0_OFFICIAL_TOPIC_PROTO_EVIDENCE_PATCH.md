# v5.0.0 Official Topic / Proto Evidence Patch

> 版本：v5.0.0 → v5.0.1 补丁
> 日期：2026-05-31
> 状态：已完成（v5.0.1 补充证据缺口收敛）

## 版本目标

将 RoboMaster 官方文档中的自定义客户端 / MQTT / Protobuf / topic / QoS / frequency / sender / receiver / UDP 图传等证据正式纳入项目证据体系。

## 主要变更

### 新增文件

1. **Topic Confirmation Patch** (`docs/official/topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md`)
   - 证据来源
   - 官方文档证据摘录
   - Topic 确认状态（DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED）
   - 对 topics.ts 的影响
   - 仍阻塞的内容
   - 安全声明

2. **Proto Source Report** (`docs/official/proto-source/OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md`)
   - 官方 .proto 文件状态
   - Schema 分类说明
   - 消息详细清单
   - Schema 与仓库位置
   - 安全声明

3. **Official Evidence Status** (`src/protocol/official/officialEvidenceStatus.ts`)
   - OfficialEvidenceSourceKind 类型
   - OfficialEvidenceVerificationStatus 类型
   - OfficialEvidenceItem 接口
   - OfficialEvidenceReport 接口
   - createOfficialEvidenceReport() 函数

4. **QC 脚本**
   - `scripts/official/verify-official-topic-patch.mjs` — Topic patch 验证
   - `scripts/official/verify-official-proto-source.mjs` — Proto source 验证
   - `scripts/official/verify-v5-evidence-patch.mjs` — Evidence patch 验证

### 更新文件

1. **官方资产清单** (`docs/official/assets/OFFICIAL_ASSET_INVENTORY.md`)
2. **Topic Confirmation Notes** (`docs/official/confirmation/OFFICIAL_TOPIC_CONFIRMATION_NOTES.md`)
3. **Proto Confirmation Notes** (`docs/official/confirmation/OFFICIAL_PROTO_CONFIRMATION_NOTES.md`)
4. **READY_FOR_LAB_TEST Criteria** (`docs/official/confirmation/READY_FOR_LAB_TEST_CRITERIA.md`)
5. **Topic Evidence Register** (`docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md`)
6. **Topic Gap Action Plan** (`docs/official/topic-evidence/TOPIC_GAP_ACTION_PLAN.md`)
7. **PROTOCOL_GAP_REGISTER** (`docs/PROTOCOL_GAP_REGISTER.md`)
8. **officialReadiness.ts** (`src/protocol/official/officialReadiness.ts`)
9. **package.json** — 添加 3 个新脚本 + 3 个 review 兼容别名
10. **README.md** — 添加 v5.0 小节
11. **CLAUDE.md** — 更新版本
12. **HANDOFF_TO_NEXT_CC_SESSION.md** — 更新到 v5.0.0

## 安全边界

本版本严格遵守以下安全边界：

- ❌ 不连接真实官方服务器
- ❌ 不接真实 MQTT
- ❌ 不接真实 UDP/HEVC
- ❌ 不打开任何 socket
- ❌ 不解锁 OfficialLocked
- ❌ 不修改 topics.ts 为真实可联网 topic
- ❌ 不把 UNKNOWN topic 当 official topic
- ❌ 不把 official-candidate proto 当官方 .proto
- ❌ 不把 PDF 派生 schema 伪装成官方原始 .proto

## 验证命令

```bash
npm run official:topic-patch
npm run official:proto-source
node scripts/official/verify-v5-evidence-patch.mjs
npm run build
```

## 后续版本建议

- **v5.1.0**: Official Schema Import + Readiness Candidate（需官方 topic/proto 确认）

## 状态

- canUseInCompetition = false
- canConnectOfficial = false
- canOpenNetworkSockets = false
- OfficialLocked = locked
- 不能用于比赛
