# Official Topic Evidence Register

> v5.5 — 这不是比赛认证。本表登记每条 MQTT 消息的 topic 证据状态。
>
> **topic 命名规则已确认。** RoboMaster 2026 通信协议 V2.0.0（20260626）
> §2 正文（约 p.44）明确写"topic 为对应的指令名"；附录三示例通信代码
> （约 p.82-83）里 `Subscribe("KeyboardMouseControl")` / `Subscribe("CustomControl")`
> 直接把 topic 字符串写成消息名本身——两处独立官方证据，topic = message name。
>
> **⚠️ 这只确认了 topic 命名规则。** proto 字段定义、mapper 正确性、频率限制
> 仍未逐条核对，官方 changelog 指出 GameStatus / SentryStatusSync /
> SentryCtrlCommand / AirSupportStatusSync / AirSupportCommand 这 5 条消息的
> 字段在 V2.0.0 有过修订，需要重新核对字段（不影响 topic 命名规则本身）。
>
> **⚠️ 本版本仍不允许真实联网。不允许比赛使用。canConnectOfficial=false。
> allowedInOfficial 恒为 false，与本表的 CONFIRMED 状态无关。**

## Evidence Type 说明

| Type | 含义 |
|------|------|
| OFFICIAL_TOPIC_TABLE | 官方文档中有明确的 topic 字符串表格 |
| OFFICIAL_CODE_SAMPLE | 官方示例代码中包含 topic 字符串 |
| OFFICIAL_PDF_TEXT | PDF 正文中提到 topic 字符串 |
| INFERRED_FROM_MESSAGE_NAME | 从 message name 推导（不可靠，第三方来源） |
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
| GameStatus | S->C | MQTT | GameStatus | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44): "topic 为对应的指令名" | V2.0.0 (20260626) | §2.2 2.2.3 | 1 | 5Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.3；字段定义 V2.0.0 changelog 提及有修订，需重新核对 |
| GlobalUnitStatus | S->C | MQTT | GlobalUnitStatus | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.4 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.4 |
| GlobalLogisticsStatus | S->C | MQTT | GlobalLogisticsStatus | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.5 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.5 |
| GlobalSpecialMechanism | S->C | MQTT | GlobalSpecialMechanism | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.6 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.6 |
| Event | S->C | MQTT | Event | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.7 | 1 | 触发式发送 | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.7；字段定义 V2.0.0 changelog 提及有修订，需重新核对 |
| RobotInjuryStat | S->C | MQTT | RobotInjuryStat | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.8 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.8 |
| RobotRespawnStatus | S->C | MQTT | RobotRespawnStatus | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.9 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.9 |
| RobotStaticStatus | S->C | MQTT | RobotStaticStatus | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.10 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.10 |
| RobotDynamicStatus | S->C | MQTT | RobotDynamicStatus | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.11 | 1 | 10Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.11 |
| RobotModuleStatus | S->C | MQTT | RobotModuleStatus | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.12 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.12 |
| RobotPosition | S->C | MQTT | RobotPosition | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.13 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.13 |
| Buff | S->C | MQTT | Buff | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.14 | 1 | 获得增益时触发，此后 1Hz 定频至失去增益 | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.14 |
| PenaltyInfo | S->C | MQTT | PenaltyInfo | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.15 | 1 | 触发式发送 | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.15 |
| RobotPathPlanInfo | S->C | MQTT | RobotPathPlanInfo | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.16 | 1 | 触发式发送 | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.16 |
| MapClickInfo | S->C | MQTT | MapClickInfo | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.17 | 1 | 触发式，同「1.3.1 选手端下发数据」频率限制 | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.17 |
| RadarInfoToClient | S->C | MQTT | RadarInfoToClient | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.19 | 1 | 触发式发送 | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.19 |
| TechCoreMotionStateSync | S->C | MQTT | TechCoreMotionStateSync | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.22 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.22 |
| RobotPerformanceSelectionSync | S->C | MQTT | RobotPerformanceSelectionSync | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.24 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.24 |
| DeployModeStatusSync | S->C | MQTT | DeployModeStatusSync | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.27 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.27 |
| RuneStatusSync | S->C | MQTT | RuneStatusSync | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.29 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.29 |
| SentryStatusSync | S->C | MQTT | SentryStatusSync | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.30 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.30；字段定义 V2.0.0 changelog 提及有修订，需重新核对 |
| DartSelectTargetStatusSync | S->C | MQTT | DartSelectTargetStatusSync | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.32 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.32 |
| SentryCtrlResult | S->C | MQTT | SentryCtrlResult | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.34 | 1 | 触发式发送 | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.34 |
| AirSupportStatusSync | S->C | MQTT | AirSupportStatusSync | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.36 | 1 | 1Hz | 服务器 | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.36；字段定义 V2.0.0 changelog 提及有修订，需重新核对 |

### Client-to-Server Messages

| Message | Direction | Transport | Candidate Topic | Evidence Type | Evidence Source | Source Version | Source Section/Page | QoS | Frequency | Sender | Receiver | Evidence Status | Can Update topics.ts? | Blocking Reason | Notes |
|---------|-----------|-----------|-----------------|---------------|-----------------|----------------|---------------------|-----|-----------|--------|----------|-----------------|----------------------|-----------------|-------|
| KeyboardMouseControl | C->S | MQTT | KeyboardMouseControl | OFFICIAL_CODE_SAMPLE | V2.0.0 附录三示例代码 (p.82-83): `Subscribe("KeyboardMouseControl")` | V2.0.0 (20260626) | §2.2 2.2.1 / 附录三 | 1 | 75Hz | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 唯一有字面 topic 字符串的官方示例代码，非仅正文规则推导 |
| CustomControl | C->S | MQTT | CustomControl | OFFICIAL_CODE_SAMPLE | V2.0.0 附录三示例代码 (p.82-83): `Subscribe("CustomControl")` | V2.0.0 (20260626) | §2.2 2.2.2 / 附录三 | 1 | 75Hz | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 唯一有字面 topic 字符串的官方示例代码，非仅正文规则推导 |
| MapClickCmd | C->S | MQTT | MapClickCmd | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.18 | 1 | 触发式，同「1.3.1 选手端下发数据」频率限制 | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.18 |
| CustomByteBlock | C->S | MQTT | CustomByteBlock | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.20 | 1 | 50Hz | 机器人（经图传链路） | 自定义客户端 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.20；发送方实为机器人经图传链路，非客户端本身 |
| AssemblyCommand | C->S | MQTT | AssemblyCommand | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.21 | 1 | 触发式，最高 10Hz | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.21 |
| RobotPerformanceSelectionCommand | C->S | MQTT | RobotPerformanceSelectionCommand | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.23 | 1 | 触发式，最高 10Hz | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.23 |
| CommonCommand | C->S | MQTT | CommonCommand | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.25 | 1 | 触发式，最高 10Hz | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.25；V1.3.1 时期未在本表出现，V2.0.0 新增/补充 |
| HeroDeployModeEventCommand | C->S | MQTT | HeroDeployModeEventCommand | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.26 | 1 | 触发式，最高 10Hz | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.26 |
| RuneActivateCommand | C->S | MQTT | RuneActivateCommand | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.28 | 1 | 触发式，最高 10Hz | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.28 |
| DartCommand | C->S | MQTT | DartCommand | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.31 | 1 | 触发式，最高 10Hz | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.31 |
| SentryCtrlCommand | C->S | MQTT | SentryCtrlCommand | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.33 | 1 | 触发式，最高 10Hz | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.33；字段定义 V2.0.0 changelog 提及有修订，需重新核对 |
| AirSupportCommand | C->S | MQTT | AirSupportCommand | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2.2 2.2.35 | 1 | 触发式发送 | 自定义客户端 | 服务器 | CONFIRMED | YES | — | 官方 V2.0.0 表 2-1 + §2.2.35；字段定义 V2.0.0 changelog 提及有修订，需重新核对 |

### Special Items

| Message | Direction | Transport | Candidate Topic | Evidence Type | Evidence Source | Source Version | Source Section/Page | QoS | Frequency | Sender | Receiver | Evidence Status | Can Update topics.ts? | Blocking Reason | Notes |
|---------|-----------|-----------|-----------------|---------------|-----------------|----------------|---------------------|-----|-----------|--------|----------|-----------------|----------------------|-----------------|-------|
| ProjectileExchangeCommand_UNVERIFIED | C->S | MQTT | UNKNOWN | NONE | — | — | — | N/A | N/A | N/A | N/A | UNVERIFIED | NO | not in official V2.0.0 command table (2.2.1-2.2.36) | 官方 V2.0.0 指令表（2.2.1-2.2.36，共 36 条）中不存在此消息，无法确认是否真实存在 |
| UDP_HEVC_VIDEO_STREAM | S->C | UDP | N/A | OFFICIAL_PDF_TEXT | V2.0.0 §2 正文 (p.44) | V2.0.0 (20260626) | §2 | N/A | 60fps / 1920x1080 / HEVC(H.265) | 服务器 | 自定义客户端 | CONFIRMED | NO | not MQTT, decode not implemented | **端口 3334（不是 6001）**：无重传，每包前 8 字节为帧编号(2B)+分片序号(2B)+总字节数(4B)大端头，单包最大 1400B(负载 1392B)。6001 = SOURCE_UNKNOWN，本仓库此前已在 v5.0.2 更正过一次，但少数早期文档未同步更新，本次一并订正 |

## 统计

| Evidence Status | 数量 |
|-----------------|------|
| CONFIRMED | 37 |
| UNVERIFIED | 1 |
| **合计** | **38** |

| Can Update topics.ts? | 数量 |
|----------------------|------|
| YES | 36 |
| NO | 2 |

## v5.5 证据确认状态

v5.5 用用户提供的 RoboMaster 2026 通信协议 V2.0.0（20260626）PDF 原文，把 36 条 MQTT 消息的
topic 证据从 UNKNOWN 升级为 CONFIRMED：

- **topic = message name** — §2 正文规则 + 附录三示例代码（KeyboardMouseControl / CustomControl 两条
  有字面 topic 字符串，其余 34 条按正文规则统一确认）
- **QoS = 1** — 官方表 2-1，全部消息统一
- **frequency** — 官方表 2-1 逐条数值，见上表
- **UDP 图传端口 = 3334** — 官方正文明确（部分早期文档误写 6001，本次订正；本仓库主体安全代码
  一直把 6001 标记为 SOURCE_UNKNOWN 并拒绝，未受此文档错误影响）
- **ProjectileExchangeCommand_UNVERIFIED 不在官方指令表中** — 无法确认此消息是否真实存在，
  维持 UNVERIFIED

**这次确认不代表可以真实比赛使用**：`allowedInOfficial` 在 `topicRegistry.ts` 中恒为
`false`，proto 字段定义（尤其 V2.0.0 changelog 点名修改过的 GameStatus / SentryStatusSync /
SentryCtrlCommand / AirSupportStatusSync / AirSupportCommand 这 5 条消息）、mapper 正确性、
指令 ACK/NACK 处理都还没有核对完成。

## 历史记录（v5.0.0 时期，PDF 仍为 V1.3.1，未见 topic 字符串）

以下是升级前的评估，保留作版本对比，不再是当前状态：

1. ~~V1.3.1 PDF 未提供任何 MQTT topic 字符串~~ — V2.0.0 已提供（§2 正文规则 + 附录三示例代码）
2. ~~dev placeholder topics（`rmuc/game/status` 等）是开发用占位符~~ — 已在 v5.5 替换为
   confirmed 值
3. UDP_HEVC_VIDEO_STREAM 不是 MQTT，不能写 MQTT topic（结论不变，端口号已订正为 3334）
