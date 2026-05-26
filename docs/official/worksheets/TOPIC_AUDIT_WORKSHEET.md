# Topic 审计工作表 (Topic Audit Worksheet)

> v2.1.0 建立 | 最后更新：v2.1.0

## 使用说明

对照 RoboMaster 2026 通信协议 V1.3.1，逐项填写每条消息的 topic 信息。

## 审计表

| # | 消息名称 | 占位 topic | 官方 topic | QoS | 频率 | 方向 | 核对人 | 核对日期 | 状态 |
|---|---------|-----------|-----------|-----|------|------|--------|----------|------|
| 1 | GameStatus | `rmuc/game/status` | | | | server_to_client | | | TODO |
| 2 | GlobalUnitStatus | `rmuc/global/status` | | | | server_to_client | | | TODO |
| 3 | RobotDynamicStatus | `rmuc/robot/dynamic` | | | | server_to_client | | | TODO |
| 4 | RobotPosition | `rmuc/robot/position` | | | | server_to_client | | | TODO |
| 5 | Event | `rmuc/event` | | | | server_to_client | | | TODO |
| 6 | PenaltyInfo | `rmuc/penalty` | | | | server_to_client | | | TODO |
| 7 | MapClickInfo | `rmuc/map/click/info` | | | | server_to_client | | | TODO |
| 8 | MapClickCmd | `rmuc/map/click/cmd` | | | | client_to_server | | | TODO |
| 9 | RobotPerformanceSelectionCommand | `rmuc/cmd/performance` | | | | client_to_server | | | TODO |
| 10 | DartCommand | `rmuc/cmd/dart` | | | | client_to_server | | | TODO |
| 11 | SentryCtrlCommand | `rmuc/cmd/sentry` | | | | client_to_server | | | TODO |
| 12 | AirSupportCommand | `rmuc/cmd/airsupport` | | | | client_to_server | | | TODO |
| 13 | ProjectileExchangeCommand | `TODO_UNVERIFIED/...` | | | | client_to_server | | | UNVERIFIED |

## 状态说明

- **TODO** — 待核对
- **MATCH** — 占位与官方一致
- **MISMATCH** — 占位与官方不一致，需更新
- **NOT_FOUND** — 官方协议中未找到此消息
- **UNVERIFIED** — 消息名称本身不确定

## 核对后操作

状态为 MISMATCH 的条目：
1. 更新 `src/protocol/topics.ts` 中对应 topic
2. 更新 `src/protocol/official/officialProtocolStatus.ts` 中 topicStatus
3. 更新 `docs/OFFICIAL_TOPIC_AUDIT.md` 核对状态表
