# Topic 审计工作表 (Topic Audit Worksheet)

> v2.1.0 建立 | 最后更新：v2.2.0

## 使用说明

对照 RoboMaster 2026 通信协议 V1.3.1，逐项填写每条消息的 topic 信息。

## 审计表

| # | 消息名称 | 占位 topic | 官方 topic | QoS | 频率 | 发送方 | 接收方 | 来源文档 | 来源章节 | 状态 |
|---|---------|-----------|-----------|-----|------|--------|--------|----------|----------|------|
| 1 | GameStatus | `rmuc/game/status` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.1 | TODO_VERIFY |
| 2 | GlobalUnitStatus | `rmuc/global/status` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.2 | TODO_VERIFY |
| 3 | GlobalLogisticsStatus | `rmuc/global/logistics` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.3 | TODO_VERIFY |
| 4 | GlobalSpecialMechanism | `rmuc/global/mechanism` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.4 | TODO_VERIFY |
| 5 | Event | `rmuc/event` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.5 | TODO_VERIFY |
| 6 | RobotInjuryStat | `rmuc/robot/injury` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.6 | TODO_VERIFY |
| 7 | RobotRespawnStatus | `rmuc/robot/respawn` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.7 | TODO_VERIFY |
| 8 | RobotStaticStatus | `rmuc/robot/static` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.8 | TODO_VERIFY |
| 9 | RobotDynamicStatus | `rmuc/robot/dynamic` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.9 | TODO_VERIFY |
| 10 | RobotModuleStatus | `rmuc/robot/module` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.10 | TODO_VERIFY |
| 11 | RobotPosition | `rmuc/robot/position` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.11 | TODO_VERIFY |
| 12 | PenaltyInfo | `rmuc/penalty` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.12 | TODO_VERIFY |
| 13 | MapClickInfo | `rmuc/map/click/info` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Server | Custom Client | Communication Protocol V1.3.1 | 2.2.13 | TODO_VERIFY |
| 14 | MapClickCmd | `rmuc/map/click/cmd` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | Communication Protocol V1.3.1 | 2.2.14 | TODO_VERIFY |
| 15 | RobotPerformanceSelectionCommand | `rmuc/cmd/performance` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | Communication Protocol V1.3.1 | 2.2.15 | TODO_VERIFY |
| 16 | DartCommand | `rmuc/cmd/dart` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | Communication Protocol V1.3.1 | 2.2.16 | TODO_VERIFY |
| 17 | SentryCtrlCommand | `rmuc/cmd/sentry` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | Communication Protocol V1.3.1 | 2.2.17 | TODO_VERIFY |
| 18 | AirSupportCommand | `rmuc/cmd/airsupport` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | Communication Protocol V1.3.1 | 2.2.18 | TODO_VERIFY |
| 19 | ProjectileExchangeCommand_UNVERIFIED | `TODO_UNVERIFIED/...` | UNKNOWN | TODO_VERIFY | TODO_VERIFY | Custom Client | Server | N/A | N/A | UNVERIFIED |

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

## v2.2.0 核对结果

Communication Protocol V1.3.1 PDF 确认了 18 个 ProtoBuf message 的存在（2.2.1 至 2.2.18），但**未明确提供 MQTT topic 字符串**。

- C# 示例代码（Section 3）展示了 MQTT 连接，但未显示实际 topic
- 需要通过官方渠道获取 topic 字符串，或通过抓包分析确认
- 当前所有 Official Topic 保持 UNKNOWN 状态
