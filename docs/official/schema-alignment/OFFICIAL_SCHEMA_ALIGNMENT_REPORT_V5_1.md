# v5.1.0 Official Schema Alignment Report

> v5.1.0 — Official Schema Alignment + Readiness UI Candidate
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 1. 本版本范围

- ✅ 本版本只做 schema alignment
- ✅ 本版本只基于官方 PDF message definitions
- ❌ 本版本不声称拥有 official standalone .proto
- ❌ 本版本不做真实 MQTT
- ❌ 本版本不做 UDP bind
- ❌ 本版本不做 HEVC decode
- ❌ 本版本不解锁 Official

## 2. 证据来源

| 来源 | 版本 | 状态 |
|------|------|------|
| RoboMaster 2026 机甲大师高校系列赛通信协议 | V1.3.1 | CONFIRMED_BY_OFFICIAL_DOC |
| docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md | V1.3.1 | 已完成 |
| docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md | V1.3.1 | 已完成 |
| docs/official/v5/V5_0_2_EVIDENCE_CORRECTION_PATCH.md | v5.0.2 | 已完成 |

### 证据状态

- **topic rule**：topic 为对应指令名（CONFIRMED_BY_OFFICIAL_DOC）
- **server**：192.168.12.1:3333（CONFIRMED_BY_OFFICIAL_DOC）
- **client IP**：192.168.12.2（CONFIRMED_BY_OFFICIAL_DOC）
- **UDP video port**：3334（CONFIRMED_BY_OFFICIAL_DOC）
- **HEVC**：doc-confirmed but lab-unverified
- **6001**：SOURCE_UNKNOWN

## 3. Schema 来源定义

| 类型 | 说明 | 状态 |
|------|------|------|
| official standalone .proto | 官方原始 .proto 文件 | NOT_FOUND |
| PDF message definitions | 通信协议 PDF 中的消息定义 | CONFIRMED_BY_OFFICIAL_DOC |
| derived-from-official-doc schema | 本项目根据 PDF message definitions 派生 | 存在 |
| official-candidate schema | 项目内部 candidate 实现 | 存在 |

## 4. Message Alignment Matrix

| Message | Direction | Topic | Sender | Receiver | QoS | Frequency | PDF fields found | Candidate proto status | Mapper status | Risk | Action |
|---------|-----------|-------|--------|----------|-----|-----------|------------------|------------------------|---------------|------|--------|
| KeyboardMouseControl | C→S | KeyboardMouseControl | Custom Client | Server | TODO_VERIFY | TODO_VERIFY | 7 fields | ALIGNED | N/A | lab-unverified | NONE |
| CustomControl | C→S | CustomControl | Custom Client | Server | TODO_VERIFY | TODO_VERIFY | 1 field | ALIGNED | N/A | lab-unverified | NONE |
| GameStatus | S→C | GameStatus | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 8 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| GlobalUnitStatus | S→C | GlobalUnitStatus | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 14 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| RobotDynamicStatus | S→C | RobotDynamicStatus | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 13 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| RobotPosition | S→C | RobotPosition | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 5 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| Buff | S→C | Buff | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 5 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| PenaltyInfo | S→C | PenaltyInfo | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 3 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| MapClickInfo | C→S | MapClickInfo | Custom Client | Server | TODO_VERIFY | TODO_VERIFY | 8 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| MapClickCmd | C→S | MapClickCmd | Custom Client | Server | TODO_VERIFY | TODO_VERIFY | 8 fields | ALIGNED | N/A | lab-unverified | NONE |
| RadarInfoToClient | S→C | RadarInfoToClient | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | nested | ALIGNED | ALIGNED | lab-unverified | NONE |
| RobotPerformanceSelectionCommand | C→S | RobotPerformanceSelectionCommand | Custom Client | Server | TODO_VERIFY | TODO_VERIFY | 3 fields | ALIGNED | N/A | lab-unverified | NONE |
| DartCommand | C→S | DartCommand | Custom Client | Server | TODO_VERIFY | TODO_VERIFY | 3 fields | ALIGNED | N/A | lab-unverified | NONE |
| SentryCtrlCommand | C→S | SentryCtrlCommand | Custom Client | Server | TODO_VERIFY | TODO_VERIFY | 1 field | ALIGNED | N/A | lab-unverified | NONE |
| AirSupportCommand | C→S | AirSupportCommand | Custom Client | Server | TODO_VERIFY | TODO_VERIFY | 1 field | ALIGNED | N/A | lab-unverified | NONE |
| SentryStatusSync | S→C | SentryStatusSync | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 2 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| DartSelectTargetStatusSync | S→C | DartSelectTargetStatusSync | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 2 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| SentryCtrlResult | S→C | SentryCtrlResult | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 2 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| AirSupportStatusSync | S→C | AirSupportStatusSync | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 5 fields | ALIGNED | ALIGNED | lab-unverified | NONE |
| Event | S→C | Event | Server | Custom Client | TODO_VERIFY | TODO_VERIFY | 2 fields | ALIGNED | ALIGNED | lab-unverified | NONE |

## 5. Field Alignment Matrix

### GameStatus (2.2.3)

| Message | Field | Type | Number | Repeated/Optional | Source | Candidate Status | Notes |
|---------|-------|------|--------|-------------------|--------|------------------|-------|
| GameStatus | current_round | uint32 | 1 | optional | PDF 2.2.3 | ALIGNED | candidate-only field number |
| GameStatus | total_rounds | uint32 | 2 | optional | PDF 2.2.3 | ALIGNED | candidate-only field number |
| GameStatus | red_score | uint32 | 3 | optional | PDF 2.2.3 | ALIGNED | candidate-only field number |
| GameStatus | blue_score | uint32 | 4 | optional | PDF 2.2.3 | ALIGNED | candidate-only field number |
| GameStatus | current_stage | uint32 | 5 | optional | PDF 2.2.3 | ALIGNED | enum: 0-5 |
| GameStatus | stage_countdown_sec | int32 | 6 | optional | PDF 2.2.3 | ALIGNED | candidate-only field number |
| GameStatus | stage_elapsed_sec | int32 | 7 | optional | PDF 2.2.3 | ALIGNED | candidate-only field number |
| GameStatus | is_paused | bool | 8 | optional | PDF 2.2.3 | ALIGNED | candidate-only field number |

### GlobalUnitStatus (2.2.4)

| Message | Field | Type | Number | Repeated/Optional | Source | Candidate Status | Notes |
|---------|-------|------|--------|-------------------|--------|------------------|-------|
| GlobalUnitStatus | base_health | uint32 | 1 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | base_status | uint32 | 2 | optional | PDF 2.2.4 | ALIGNED | enum: 0-2 |
| GlobalUnitStatus | base_shield | uint32 | 3 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | outpost_health | uint32 | 4 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | outpost_status | uint32 | 5 | optional | PDF 2.2.4 | ALIGNED | enum: 0-5 |
| GlobalUnitStatus | enemy_base_health | uint32 | 6 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | enemy_base_status | uint32 | 7 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | enemy_base_shield | uint32 | 8 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | enemy_outpost_health | uint32 | 9 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | enemy_outpost_status | uint32 | 10 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | robot_health | uint32 | 11 | repeated | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | robot_bullets | uint32 | 12 | repeated | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | total_damage_ally | uint32 | 13 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |
| GlobalUnitStatus | total_damage_enemy | uint32 | 14 | optional | PDF 2.2.4 | ALIGNED | candidate-only field number |

（更多字段对齐详见 PROTOBUF_MESSAGE_FIELDS_V1_3_1.md）

## 6. Topic Alignment

- **topic rule**：instruction name（CONFIRMED_BY_OFFICIAL_DOC）
- **v5.1**：可以建立 candidate topic map 用于文档/显示/测试生成
- **限制**：不得把 src/protocol/topics.ts 改成可联网 official topic
- **限制**：不得启用真实 broker
- **topic lab verification**：LAB_UNVERIFIED

## 7. Readiness Impact

- ✅ Schema alignment 可以提升文档一致性
- ❌ 不能提升 canConnectOfficial
- ❌ 不能提升 canUseInCompetition
- ❌ 不能提升 canOpenNetworkSockets
- ❌ 不能让 READY_FOR_LAB_TEST 通过
- ⏸️ 仍需要 real MQTT / UDP / HEVC lab evidence

## 8. v5.2 前置条件

进入 v5.2 Manual MQTT + UDP Lab Candidate 前必须人工确认：

- [ ] 使用真实或官方模拟赛事引擎
- [ ] manual lab-only
- [ ] 不在比赛现场默认启用
- [ ] 有队内负责人确认
- [ ] 有回滚方式
- [ ] diagnostics export 可用

## 9. 安全声明

**v5.1.0 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不默认监听 UDP 3334 或 6001
- ❌ 不默认连接 192.168.12.1:3333
