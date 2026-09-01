# Official Proto Source Report v5.0.0

> v5.0.0 — Official Topic / Proto Evidence Patch
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 1. 官方 .proto 文件状态

**官方原始 .proto 文件：❌ 未获取**

当前仓库中不存在官方原始 .proto 文件。只有从 PDF 派生的候选 schema。

## 2. 官方文档中的 Protobuf 定义

从 RoboMaster 2026 通信协议 V1.3.1 PDF Section 2.2 可知：

- PDF 提供了 **36 个 ProtoBuf message 的完整字段定义**
- 定义格式：文本描述 + 代码块（可编译为 .proto）
- 字段类型、编号、optional/repeated 修饰符均完整

**但是：PDF 中的定义是文本格式，不是官方 .proto 文件。**

## 3. Schema 分类说明

| 类型 | 说明 | 仓库中是否存在 |
|------|------|----------------|
| **official original proto** | 官方原始 .proto 文件，可直接使用 | ❌ 不存在 |
| **derived-from-official-doc schema** | 从通信协议文档手工派生的 schema | ✅ 存在（PDF 派生） |
| **official-candidate schema** | 项目内部候选实现 | ✅ 存在 |

### 3.1 Official Original Proto

**状态：❌ 未获取**

只有拿到官方 .proto 文件才可使用这个称呼。

### 3.2 Derived-from-Official-Doc Schema

**状态：✅ 已从 PDF 派生**

从 PDF Section 2.2 提取的字段定义：
- 完整的消息结构
- 字段编号和类型
- 枚举值定义

**限制：**
- 不是官方 .proto 文件
- 可能存在字段遗漏或类型错误
- 需要官方确认才能升级为 official

### 3.3 Official-Candidate Schema

**状态：✅ 项目内部候选**

仓库位置：`src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto`

包含 22 个消息的 .proto 定义：
- 基于 PDF 派生 schema 构建
- 用于本地验证和测试
- 不是官方 .proto 文件

## 4. 消息详细清单

### 4.1 Server→Client Messages

| Message Name | Direction | Sender | Receiver | Topic | QoS | Frequency | Source Document | Source Section | Implementation Status | Risk |
|--------------|-----------|--------|----------|-------|-----|-----------|-----------------|----------------|----------------------|------|
| GameStatus | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.3 | FIELD_AUDITED | topic 未确认 |
| GlobalUnitStatus | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.4 | FIELD_AUDITED | topic 未确认 |
| GlobalLogisticsStatus | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.5 | FIELD_AUDITED | topic 未确认 |
| GlobalSpecialMechanism | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.6 | FIELD_AUDITED | topic 未确认 |
| Event | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.7 | FIELD_AUDITED | topic 未确认 |
| RobotInjuryStat | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.8 | FIELD_AUDITED | topic 未确认 |
| RobotRespawnStatus | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.9 | FIELD_AUDITED | topic 未确认 |
| RobotStaticStatus | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.10 | FIELD_AUDITED | topic 未确认 |
| RobotDynamicStatus | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.11 | FIELD_AUDITED | topic 未确认 |
| RobotModuleStatus | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.12 | FIELD_AUDITED | topic 未确认 |
| RobotPosition | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.13 | FIELD_AUDITED | topic 未确认 |
| Buff | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.14 | FIELD_AUDITED | topic 未确认 |
| PenaltyInfo | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.15 | FIELD_AUDITED | topic 未确认 |
| RobotPathPlanInfo | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.16 | FIELD_AUDITED | topic 未确认 |
| RadarInfoToClient | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.19 | FIELD_AUDITED | topic 未确认 |
| TechCoreMotionStateSync | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.22 | FIELD_AUDITED | topic 未确认 |
| RobotPerformanceSelectionSync | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.24 | FIELD_AUDITED | topic 未确认 |
| DeployModeStatusSync | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.27 | FIELD_AUDITED | topic 未确认 |
| RuneStatusSync | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.29 | FIELD_AUDITED | topic 未确认 |
| SentryStatusSync | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.30 | CANDIDATE_ONLY | topic 未确认 |
| DartSelectTargetStatusSync | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.32 | CANDIDATE_ONLY | topic 未确认 |
| SentryCtrlResult | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.34 | CANDIDATE_ONLY | topic 未确认 |
| AirSupportStatusSync | S→C | Server | Custom Client | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.36 | CANDIDATE_ONLY | topic 未确认 |

### 4.2 Client→Server Messages

| Message Name | Direction | Sender | Receiver | Topic | QoS | Frequency | Source Document | Source Section | Implementation Status | Risk |
|--------------|-----------|--------|----------|-------|-----|-----------|-----------------|----------------|----------------------|------|
| KeyboardMouseControl | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.1 | FIELD_AUDITED | topic 未确认 |
| CustomControl | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.2 | FIELD_AUDITED | topic 未确认 |
| MapClickInfo | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.17 | FIELD_AUDITED | topic 未确认 |
| MapClickCmd | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.18 | FIELD_AUDITED | topic 未确认 |
| CustomByteBlock | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.20 | FIELD_AUDITED | topic 未确认 |
| AssemblyCommand | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.21 | FIELD_AUDITED | topic 未确认 |
| RobotPerformanceSelectionCommand | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.23 | FIELD_AUDITED | topic 未确认 |
| CommonCommand | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.25 | FIELD_AUDITED | topic 未确认 |
| HeroDeployModeEventCommand | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.26 | FIELD_AUDITED | topic 未确认 |
| RuneActivateCommand | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.28 | FIELD_AUDITED | topic 未确认 |
| DartCommand | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.31 | FIELD_AUDITED | topic 未确认 |
| SentryCtrlCommand | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.33 | FIELD_AUDITED | topic 未确认 |
| AirSupportCommand | C→S | Custom Client | Server | UNKNOWN | TODO_VERIFY | TODO_VERIFY | PDF V1.3.1 | 2.2.35 | FIELD_AUDITED | topic 未确认 |

### 4.3 Special Items

| Item Name | Direction | Sender | Receiver | Topic | QoS | Frequency | Source Document | Source Section | Implementation Status | Risk |
|-----------|-----------|--------|----------|-------|-----|-----------|-----------------|----------------|----------------------|------|
| ProjectileExchangeCommand_UNVERIFIED | C→S | Custom Client | Server | TODO_UNVERIFIED | N/A | N/A | 无官方来源 | N/A | UNVERIFIED | 不得用于正式发送 |
| UDP_HEVC_VIDEO_STREAM | S→C | Server | Custom Client | N/A | N/A | Real-time | PDF V2.0.0 | §2 | NOT_APPLICABLE | 端口 3334（非 6001，此前误写已订正） |

## 5. Schema 与仓库位置

### 5.1 Official Original Proto

**位置：`src/protocol/protobuf/official/`**

**状态：❌ 目录为空（未获取官方 .proto 文件）**

**不允许：**
- 不允许把 official-candidate 目录移动到 official/
- 不允许删除 schema-draft/official-candidate/
- 不允许把 PlaceholderProtoCodec 替换成正式官方实现

### 5.2 Derived-from-Official-Doc Schema

**来源：PDF Section 2.2 文本定义**

**状态：✅ 已提取到 `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md`**

**限制：**
- 不是官方 .proto 文件
- 可能存在字段遗漏或类型错误
- 需要官方确认才能升级为 official

### 5.3 Official-Candidate Schema

**位置：`src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto`**

**状态：✅ 项目内部候选**

**包含：22 个消息定义**

**限制：**
- 不是官方 .proto 文件
- 不得移动到 official/ 目录
- 不得删除 schema-draft/official-candidate/

## 6. 安全声明

**v5.0.0 明确：**

- ❌ 不允许把 official-candidate 目录移动到 official/
- ❌ 不允许删除 schema-draft/official-candidate/
- ❌ 不允许把 PlaceholderProtoCodec 替换成正式官方实现
- ❌ 不允许把 PDF 派生 schema 伪装成官方原始 .proto
- ❌ 不允许真实联网
- ❌ 不允许比赛使用
