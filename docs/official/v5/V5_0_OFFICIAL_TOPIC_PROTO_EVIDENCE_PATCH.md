# v5.0.0 Official Topic / Proto Evidence Patch

> 版本：v5.0.0
> 日期：2026-05-31
> 状态：已完成

## 版本目标

将 RoboMaster 官方文档中的自定义客户端 / MQTT / Protobuf / topic / QoS / frequency / sender / receiver / UDP 图传等证据正式纳入项目证据体系。

## 证据来源

| 来源 | 版本 | 文件 | 状态 |
|------|------|------|------|
| RoboMaster 2026 通信协议 | V1.3.1 | `docs/official/assets/pdfs/RM2026_Communication_Protocol_V1.3.1.pdf` | 已获取，部分核对 |
| 协议抽取文档 | V1.3.1 | `docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md` | 已完成 |
| ProtoBuf 字段审计 | V1.3.1 | `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` | 已完成 |

## 改动清单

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
   - 更新为 v5.0.0
   - 添加覆盖范围、相关性、证据能力列
   - 添加 TODO_VERIFY 列

2. **Topic Confirmation Notes** (`docs/official/confirmation/OFFICIAL_TOPIC_CONFIRMATION_NOTES.md`)
   - 更新为 v5.0.0
   - 添加 v5.0.0 证据补丁状态
   - 添加安全声明

3. **Proto Confirmation Notes** (`docs/official/confirmation/OFFICIAL_PROTO_CONFIRMATION_NOTES.md`)
   - 更新为 v5.0.0
   - 添加 v5.0.0 Proto Source Report 说明
   - 添加安全声明

4. **READY_FOR_LAB_TEST Criteria** (`docs/official/confirmation/READY_FOR_LAB_TEST_CRITERIA.md`)
   - 更新为 v5.0.0
   - 更新当前状态

5. **Topic Evidence Register** (`docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md`)
   - 更新为 v5.0.0
   - 添加 v5.0.0 证据补丁状态
   - 添加安全声明

6. **Topic Gap Action Plan** (`docs/official/topic-evidence/TOPIC_GAP_ACTION_PLAN.md`)
   - 更新为 v5.0.0
   - 添加安全声明

7. **PROTOCOL_GAP_REGISTER** (`docs/PROTOCOL_GAP_REGISTER.md`)
   - 更新为 v5.0.0

8. **officialReadiness.ts** (`src/protocol/official/officialReadiness.ts`)
   - 添加 v5.0 evidence 状态引用注释

9. **package.json**
   - 添加 `official:topic-patch` 脚本
   - 添加 `official:proto-source` 脚本
   - 添加 `official:evidence-patch` 脚本
   - 添加 `review:candidate` 兼容别名
   - 添加 `review:artifacts` 兼容别名
   - 添加 `review:offline-safety` 兼容别名

10. **README.md**
    - 添加 v5.0 Official Topic / Proto Evidence Patch 小节
    - 更新 Continuation / Handoff 信息

11. **agent 指令文件**（已移除）
    - 更新当前最新版本为 v5.0.0

12. **HANDOFF_TO_NEXT_SESSION.md**
    - 更新为 v5.0.0
    - 添加 Key v5.0 Files
    - 更新 Required Verification Commands
    - 更新 Next Recommended Sprint

### 未改动清单

- ❌ 不修改 topics.ts 为真实可联网 topic
- ❌ 不解锁 OfficialLocked
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不把 official-candidate 目录移动到 official/
- ❌ 不删除 schema-draft/official-candidate/
- ❌ 不把 PlaceholderProtoCodec 替换成正式官方实现
- ❌ 不修改 v1.0.0 到 v4.7.0 的任何 tag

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

## QC 命令

```bash
# v5.0 新增脚本
npm run official:topic-patch
npm run official:proto-source
node scripts/official/verify-v5-evidence-patch.mjs

# review 脚本兼容别名
npm run review:demo-candidate
npm run review:summary
npm run review:demo-candidate

# 核心安全 QC
npm run build
npm run protocol:readiness
npm run protocol:lab-gate
npm run official:unlock-criteria
npm run official:topic-safety
npm run official:topic-evidence
npm run qc:network-gate
npm run team:handoff
```

## 后续 v5.1 入口条件

进入 v5.1 的前提条件：

1. 官方 topic 字符串确认（来自官方文档、官方确认、或实际抓包）
2. 官方 .proto 文件获取（或官方确认 PDF 派生 schema 可用）
3. QoS / frequency 确认
4. 人工审核并确认所有 TODO_VERIFY 项

## 安全声明

**v5.0.0 明确：**

- ❌ 不是比赛版
- ❌ 不是实验室联网版
- ❌ 不真实连接 MQTT
- ❌ 不真实打开 UDP
- ❌ 不真实解码 HEVC
- ❌ 不解锁 Official
- ❌ 不用于比赛
