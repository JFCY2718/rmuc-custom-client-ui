# Topic 审计工作表 (Topic Audit Worksheet)

> v2.1.0 建立 | 最后更新：v2.3.0

## 使用说明

对照 RoboMaster 2026 通信协议 V1.3.1，逐项填写每条消息的 topic 信息。

## 审计表

### Server -> Client 消息

| # | 消息名称 | 占位 topic | 官方 topic | QoS | 频率 | 来源章节 | 状态 |
|---|---------|-----------|-----------|-----|------|----------|------|
| 1 | GameStatus | `rmuc/game/status` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.3 | TODO_VERIFY |
| 2 | GlobalUnitStatus | `rmuc/global/status` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.4 | TODO_VERIFY |
| 3 | GlobalLogisticsStatus | `rmuc/global/logistics` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.5 | TODO_VERIFY |
| 4 | GlobalSpecialMechanism | `rmuc/global/mechanism` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.6 | TODO_VERIFY |
| 5 | Event | `rmuc/event` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.7 | TODO_VERIFY |
| 6 | RobotInjuryStat | `rmuc/robot/injury` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.8 | TODO_VERIFY |
| 7 | RobotRespawnStatus | `rmuc/robot/respawn` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.9 | TODO_VERIFY |
| 8 | RobotStaticStatus | `rmuc/robot/static` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.10 | TODO_VERIFY |
| 9 | RobotDynamicStatus | `rmuc/robot/dynamic` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.11 | TODO_VERIFY |
| 10 | RobotModuleStatus | `rmuc/robot/module` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.12 | TODO_VERIFY |
| 11 | RobotPosition | `rmuc/robot/position` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.13 | TODO_VERIFY |
| 12 | Buff | `rmuc/buff` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.14 | TODO_VERIFY |
| 13 | PenaltyInfo | `rmuc/penalty` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.15 | TODO_VERIFY |
| 14 | RobotPathPlanInfo | `rmuc/robot/pathplan` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.16 | TODO_VERIFY |
| 15 | MapClickInfo | `rmuc/map/click/info` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.17 | TODO_VERIFY |
| 16 | RadarInfoToClient | `rmuc/radar/info` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.19 | TODO_VERIFY |
| 17 | TechCoreMotionStateSync | `rmuc/assembly/status` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.22 | TODO_VERIFY |
| 18 | RobotPerformanceSelectionSync | `rmuc/robot/performance` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.24 | TODO_VERIFY |
| 19 | DeployModeStatusSync | `rmuc/hero/deploy` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.27 | TODO_VERIFY |
| 20 | RuneStatusSync | `rmuc/rune/status` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.29 | TODO_VERIFY |
| 21 | SentryStatusSync | `rmuc/sentry/status` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.30 | TODO_VERIFY |
| 22 | DartSelectTargetStatusSync | `rmuc/dart/status` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.32 | TODO_VERIFY |
| 23 | SentryCtrlResult | `rmuc/sentry/result` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.34 | TODO_VERIFY |
| 24 | AirSupportStatusSync | `rmuc/airsupport/status` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.36 | TODO_VERIFY |

### Client -> Server 消息

| # | 消息名称 | 占位 topic | 官方 topic | QoS | 频率 | 来源章节 | 状态 |
|---|---------|-----------|-----------|-----|------|----------|------|
| 1 | KeyboardMouseControl | `rmuc/input/keyboard` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.1 | TODO_VERIFY |
| 2 | CustomControl | `rmuc/input/custom` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.2 | TODO_VERIFY |
| 3 | MapClickCmd | `rmuc/map/click/cmd` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.18 | TODO_VERIFY |
| 4 | CustomByteBlock | `rmuc/data/custom` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.20 | TODO_VERIFY |
| 5 | AssemblyCommand | `rmuc/assembly/cmd` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.21 | TODO_VERIFY |
| 6 | RobotPerformanceSelectionCommand | `rmuc/cmd/performance` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.23 | TODO_VERIFY |
| 7 | CommonCommand | `rmuc/cmd/common` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.25 | TODO_VERIFY |
| 8 | HeroDeployModeEventCommand | `rmuc/hero/deploy/cmd` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.26 | TODO_VERIFY |
| 9 | RuneActivateCommand | `rmuc/rune/cmd` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.28 | TODO_VERIFY |
| 10 | DartCommand | `rmuc/dart/cmd` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.31 | TODO_VERIFY |
| 11 | SentryCtrlCommand | `rmuc/sentry/cmd` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.33 | TODO_VERIFY |
| 12 | AirSupportCommand | `rmuc/airsupport/cmd` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | 2.2.35 | TODO_VERIFY |

### 其他

| # | 消息名称 | 占位 topic | 官方 topic | QoS | 频率 | 来源章节 | 状态 |
|---|---------|-----------|-----------|-----|------|----------|------|
| 1 | ProjectileExchangeCommand_UNVERIFIED | `TODO_UNVERIFIED/...` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | N/A | UNVERIFIED |

## 状态说明

- **TODO_VERIFY** — 待核对，PDF 未明确提供 topic 字符串
- **CONFIRMED** — 已从官方文档确认
- **MISMATCH** — 占位与官方不一致，需更新
- **NOT_FOUND** — 官方协议中未找到此消息
- **UNVERIFIED** — 消息名称本身不确定

## 核对后操作

状态为 CONFIRMED 且与占位不一致的条目：
1. 更新 `src/protocol/topics.ts` 中对应 topic
2. 更新 `src/protocol/official/officialProtocolStatus.ts` 中 topicStatus
3. 更新本工作表状态为 CONFIRMED

## v2.3.0 核对结果

v2.3.0 完成了字段审计，确认了 37 个 ProtoBuf message 的存在（2.2.1 至 2.2.36，含嵌套消息）。

**关键发现：**
- C# 示例代码（Section 3）展示了 MQTT 连接，但未显示实际 topic
- PDF 未明确提供 MQTT topic 字符串
- 需要通过官方渠道获取 topic 字符串，或通过抓包分析确认
- 当前所有 Official Topic 保持 UNKNOWN 状态

**新增消息（v2.3.0 新发现）：**
- Buff (2.2.14)
- RobotPathPlanInfo (2.2.16)
- RadarInfoToClient (2.2.19)
- CustomByteBlock (2.2.20)
- AssemblyCommand (2.2.21)
- TechCoreMotionStateSync (2.2.22)
- RobotPerformanceSelectionSync (2.2.24)
- CommonCommand (2.2.25)
- HeroDeployModeEventCommand (2.2.26)
- DeployModeStatusSync (2.2.27)
- RuneActivateCommand (2.2.28)
- RuneStatusSync (2.2.29)
- SentryStatusSync (2.2.30)
- DartSelectTargetStatusSync (2.2.32)
- SentryCtrlResult (2.2.34)
- AirSupportStatusSync (2.2.36)

## v2.9.0 Topic Registry 状态

v2.9 建立了 topic 注册表和 readiness 守卫层：

- `src/protocol/official/topicRegistry.ts` — Topic 注册表
- `src/protocol/official/officialReadiness.ts` — Readiness 评估器
- `src/protocol/official/ratePolicy.ts` — 频率策略

**当前状态：**
- 所有 topic 的 topicStatus = TODO_VERIFY 或 UNVERIFIED
- 所有 topic 的 allowedInOfficial = false
- topic 未确认时不得 official connect
- OfficialReadinessStatus = LOCKED
