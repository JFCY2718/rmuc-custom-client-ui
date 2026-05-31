# Official Topic Evidence Register

> v5.0.0 — 这不是比赛认证。本表登记每条 MQTT 消息的 topic 证据状态。
>
> **当前 topic 仍未完全确认。** PDF V1.3.1 未提供实际 MQTT topic 字符串。
> 不能把 message name 直接当 topic。不能把串口 0x 命令码当 topic。
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## Evidence Type 说明

| Type | 含义 |
|------|------|
| OFFICIAL_TOPIC_TABLE | 官方文档中有明确的 topic 字符串表格 |
| OFFICIAL_CODE_SAMPLE | 官方示例代码中包含 topic 字符串 |
| OFFICIAL_PDF_TEXT | PDF 正文中提到 topic 字符串 |
| INFERRED_FROM_MESSAGE_NAME | 从 message name 推导（不可靠） |
| LEGACY_REFERENCE | 旧赛季文档 |
| NONE | 无任何证据 |

## Evidence Status 说明

| Status | 含义 |
|--------|------|
| CONFIRMED | 有明确官方 topic 字符串，可更新 topics.ts |
| PARTIAL | 有部分证据但不完整 |
| TODO_VERIFY | 待验证 |
| UNKNOWN | 无任何证据 |
| REJECTED | 证据被否定 |
| NOT_APPLICABLE | 不适用（如 UDP 视频流） |

## Topic Evidence Register

### Server-to-Client Messages

| Message | Direction | Transport | Candidate Topic | Evidence Type | Evidence Source | Source Version | Source Section/Page | QoS | Frequency | Sender | Receiver | Evidence Status | Can Update topics.ts? | Blocking Reason | Notes |
|---------|-----------|-----------|-----------------|---------------|-----------------|----------------|---------------------|-----|-----------|--------|----------|-----------------|----------------------|-----------------|-------|
| GameStatus | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.3 defines message fields only |
| GlobalUnitStatus | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.4 |
| GlobalLogisticsStatus | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.5 |
| GlobalSpecialMechanism | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.6 |
| Event | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.7 |
| RobotInjuryStat | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.8 |
| RobotRespawnStatus | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.9 |
| RobotStaticStatus | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.10 |
| RobotDynamicStatus | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.11 |
| RobotModuleStatus | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.12 |
| RobotPosition | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.13 |
| Buff | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.14 |
| PenaltyInfo | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.15 |
| RobotPathPlanInfo | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.16 |
| MapClickInfo | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.17 |
| RadarInfoToClient | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.19 |
| TechCoreMotionStateSync | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.22 |
| RobotPerformanceSelectionSync | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.24 |
| DeployModeStatusSync | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.27 |
| RuneStatusSync | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.29 |
| SentryStatusSync | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.30 |
| DartSelectTargetStatusSync | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.32 |
| SentryCtrlResult | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.34 |
| AirSupportStatusSync | S->C | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.36 |

### Client-to-Server Messages

| Message | Direction | Transport | Candidate Topic | Evidence Type | Evidence Source | Source Version | Source Section/Page | QoS | Frequency | Sender | Receiver | Evidence Status | Can Update topics.ts? | Blocking Reason | Notes |
|---------|-----------|-----------|-----------------|---------------|-----------------|----------------|---------------------|-----|-----------|--------|----------|-----------------|----------------------|-----------------|-------|
| KeyboardMouseControl | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.1 |
| CustomControl | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.2 |
| MapClickCmd | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.18 |
| CustomByteBlock | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.20 |
| AssemblyCommand | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.21 |
| RobotPerformanceSelectionCommand | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.23 |
| CommonCommand | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.25 |
| HeroDeployModeEventCommand | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.26 |
| DartCommand | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.31 |
| SentryCtrlCommand | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.33 |
| AirSupportCommand | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.35 |
| RuneActivateCommand | C->S | MQTT | UNKNOWN | NONE | — | — | — | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | UNKNOWN | NO | no official topic string | PDF V1.3.1 section 2.2.28 |

### Special Items

| Message | Direction | Transport | Candidate Topic | Evidence Type | Evidence Source | Source Version | Source Section/Page | QoS | Frequency | Sender | Receiver | Evidence Status | Can Update topics.ts? | Blocking Reason | Notes |
|---------|-----------|-----------|-----------------|---------------|-----------------|----------------|---------------------|-----|-----------|--------|----------|-----------------|----------------------|-----------------|-------|
| ProjectileExchangeCommand_UNVERIFIED | C->S | MQTT | UNKNOWN | NONE | — | — | — | N/A | N/A | N/A | N/A | UNKNOWN | NO | no official source | PDF V1.3.1 未明确提及 |
| UDP_HEVC_VIDEO_STREAM | S->C | UDP | N/A | NOT_APPLICABLE | — | — | — | N/A | N/A | N/A | N/A | NOT_APPLICABLE | NO | not MQTT | UDP port 6001, raw HEVC, not MQTT topic |

## 统计

| Evidence Status | 数量 |
|-----------------|------|
| UNKNOWN | 36 |
| NOT_APPLICABLE | 1 |
| **合计** | **37** |

| Can Update topics.ts? | 数量 |
|----------------------|------|
| NO | 37 |
| YES | 0 |

## v5.0.0 证据补丁状态

v5.0.0 建立了 Topic Confirmation Patch，将 topic 状态从纯 UNKNOWN 升级为更细粒度：

- **DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED** — PDF 确认消息存在，但 topic 字符串未知（35 个）
- **TODO_VERIFY** — 无官方来源（1 个：ProjectileExchangeCommand_UNVERIFIED）

## 关键发现

1. **PDF 未提供任何 MQTT topic 字符串** — 所有 topic 证据为 NONE
2. **message name ≠ topic** — 不能假设 topic 和 message name 相同
3. **dev placeholder topics 是推测** — `rmuc/game/status` 等是开发用占位符
4. **C# MQTT 示例未暴露 topic** — PDF Section 3 的示例代码使用变量名，未给出实际 topic
5. **UDP_HEVC_VIDEO_STREAM 不是 MQTT** — 不能写 MQTT topic

## v5.0.0 安全声明

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不解锁 OfficialLocked
