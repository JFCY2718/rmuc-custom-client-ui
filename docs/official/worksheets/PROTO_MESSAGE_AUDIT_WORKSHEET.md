# ProtoBuf Message 审计工作表 (Proto Message Audit Worksheet)

> v2.1.0 建立 | 最后更新：v2.1.0

## 使用说明

对照官方 .proto 文件，逐项填写每条消息的 ProtoBuf 定义信息。

## 审计表

| # | 消息名称 | .proto 文件 | message 名 | 字段数 | 关键字段 | 核对人 | 核对日期 | 状态 |
|---|---------|------------|-----------|--------|----------|--------|----------|------|
| 1 | GameStatus | | | | | | | TODO |
| 2 | GlobalUnitStatus | | | | | | | TODO |
| 3 | RobotDynamicStatus | | | | | | | TODO |
| 4 | RobotPosition | | | | | | | TODO |
| 5 | Event | | | | | | | TODO |
| 6 | PenaltyInfo | | | | | | | TODO |
| 7 | MapClickInfo | | | | | | | TODO |
| 8 | MapClickCmd | | | | | | | TODO |
| 9 | RobotPerformanceSelectionCommand | | | | | | | TODO |
| 10 | DartCommand | | | | | | | TODO |
| 11 | SentryCtrlCommand | | | | | | | TODO |
| 12 | AirSupportCommand | | | | | | | TODO |
| 13 | ProjectileExchangeCommand | | | | | | | UNVERIFIED |
| 14 | UDP_HEVC_VIDEO_STREAM | N/A | N/A | N/A | N/A | | | NOT_PROTOBUF |

## 状态说明

- **TODO** — 待核对
- **MATCH** — 字段与 GameState 完全对齐
- **PARTIAL** — 部分字段对齐，需补充
- **MISMATCH** — 字段不一致，需重新映射
- **NOT_FOUND** — 官方 .proto 中未找到此 message
- **UNVERIFIED** — 消息名称本身不确定
- **NOT_PROTOBUF** — 非 ProtoBuf 消息（如 UDP 视频流）

## 关键字段说明

对于 server_to_client 消息，记录与 GameState 映射相关的关键字段：

- **GameStatus**: phase, remainingSeconds, economy, ...
- **GlobalUnitStatus**: baseHp, outpostHp, aerialStatus, economy, ...
- **RobotDynamicStatus**: robotId, hp, maxHp, heat, energy, ammo, online, ...
- **RobotPosition**: robotId, x, y, yaw, ...
- **Event**: level, text, timestamp, ...

## 核对后操作

1. 更新 `src/protocol/official/officialProtocolStatus.ts` 中 protoStatus
2. 实现 `officialMessageMapper` 中对应映射函数
3. 在 GameState 中补充缺失字段（如需要）
