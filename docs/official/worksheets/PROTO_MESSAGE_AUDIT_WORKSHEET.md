# ProtoBuf Message 审计工作表 (Proto Message Audit Worksheet)

> v2.1.0 建立 | 最后更新：v2.2.0

## 使用说明

对照官方 .proto 文件或 Communication Protocol V1.3.1 PDF，逐项填写每条消息的 ProtoBuf 定义信息。

## 审计表

| # | 消息名称 | .proto 文件 | message 名 | 字段确认 | 来源文档 | 来源章节 | 状态 |
|---|---------|------------|-----------|----------|----------|----------|------|
| 1 | GameStatus | TODO | GameStatus | PARTIAL | Communication Protocol V1.3.1 | 2.2.1 | PARTIAL_CONFIRMED |
| 2 | GlobalUnitStatus | TODO | GlobalUnitStatus | PARTIAL | Communication Protocol V1.3.1 | 2.2.2 | PARTIAL_CONFIRMED |
| 3 | GlobalLogisticsStatus | TODO | GlobalLogisticsStatus | PARTIAL | Communication Protocol V1.3.1 | 2.2.3 | PARTIAL_CONFIRMED |
| 4 | GlobalSpecialMechanism | TODO | GlobalSpecialMechanism | PARTIAL | Communication Protocol V1.3.1 | 2.2.4 | PARTIAL_CONFIRMED |
| 5 | Event | TODO | Event | PARTIAL | Communication Protocol V1.3.1 | 2.2.5 | PARTIAL_CONFIRMED |
| 6 | RobotInjuryStat | TODO | RobotInjuryStat | PARTIAL | Communication Protocol V1.3.1 | 2.2.6 | PARTIAL_CONFIRMED |
| 7 | RobotRespawnStatus | TODO | RobotRespawnStatus | PARTIAL | Communication Protocol V1.3.1 | 2.2.7 | PARTIAL_CONFIRMED |
| 8 | RobotStaticStatus | TODO | RobotStaticStatus | PARTIAL | Communication Protocol V1.3.1 | 2.2.8 | PARTIAL_CONFIRMED |
| 9 | RobotDynamicStatus | TODO | RobotDynamicStatus | PARTIAL | Communication Protocol V1.3.1 | 2.2.9 | PARTIAL_CONFIRMED |
| 10 | RobotModuleStatus | TODO | RobotModuleStatus | PARTIAL | Communication Protocol V1.3.1 | 2.2.10 | PARTIAL_CONFIRMED |
| 11 | RobotPosition | TODO | RobotPosition | PARTIAL | Communication Protocol V1.3.1 | 2.2.11 | PARTIAL_CONFIRMED |
| 12 | PenaltyInfo | TODO | PenaltyInfo | PARTIAL | Communication Protocol V1.3.1 | 2.2.12 | PARTIAL_CONFIRMED |
| 13 | MapClickInfo | TODO | MapClickInfo | PARTIAL | Communication Protocol V1.3.1 | 2.2.13 | PARTIAL_CONFIRMED |
| 14 | MapClickCmd | TODO | MapClickCmd | PARTIAL | Communication Protocol V1.3.1 | 2.2.14 | PARTIAL_CONFIRMED |
| 15 | RobotPerformanceSelectionCommand | TODO | RobotPerformanceSelectionCommand | PARTIAL | Communication Protocol V1.3.1 | 2.2.15 | PARTIAL_CONFIRMED |
| 16 | DartCommand | TODO | DartCommand | PARTIAL | Communication Protocol V1.3.1 | 2.2.16 | PARTIAL_CONFIRMED |
| 17 | SentryCtrlCommand | TODO | SentryCtrlCommand | PARTIAL | Communication Protocol V1.3.1 | 2.2.17 | PARTIAL_CONFIRMED |
| 18 | AirSupportCommand | TODO | AirSupportCommand | PARTIAL | Communication Protocol V1.3.1 | 2.2.18 | PARTIAL_CONFIRMED |
| 19 | ProjectileExchangeCommand_UNVERIFIED | N/A | N/A | N/A | N/A | N/A | UNVERIFIED |
| 20 | UDP_HEVC_VIDEO_STREAM | N/A | N/A | N/A | Communication Protocol V1.3.1 | 2.3 | NOT_PROTOBUF |

## 状态说明

- **TODO** — 待核对
- **CONFIRMED** — 已从官方文档完整确认 message 定义和所有字段
- **PARTIAL_CONFIRMED** — 已确认 message 存在，但字段定义不完整
- **MISMATCH** — 字段与预期不一致，需重新映射
- **NOT_FOUND** — 官方文档中未找到此 message
- **UNVERIFIED** — 消息名称本身不确定
- **NOT_PROTOBUF** — 非 ProtoBuf 消息（如 UDP 视频流）

## 字段确认说明

- **FULL** — 所有字段已从官方 .proto 文件确认
- **PARTIAL** — 仅从 PDF 文本描述确认部分字段，需官方 .proto 文件完整核对
- **N/A** — 不适用（非 ProtoBuf 消息或未确认消息）

## v2.2.0 核对结果

Communication Protocol V1.3.1 PDF Section 2.2 提供了 18 个 ProtoBuf message 的文本描述（2.2.1 至 2.2.18），但：

1. **未提供完整 .proto 文件**：字段类型、编号、嵌套结构需要官方 .proto 文件确认
2. **字段描述不完整**：部分 message 仅列出主要字段，可能遗漏次要字段
3. **需要 .proto 文件**：下一步需获取官方 .proto 文件进行完整字段核对

当前所有 message 状态为 PARTIAL_CONFIRMED，字段确认为 PARTIAL。

## 核对后操作

1. 获取官方 .proto 文件后，更新字段确认为 FULL，状态为 CONFIRMED
2. 更新 `src/protocol/official/officialProtocolStatus.ts` 中 protoStatus
3. 实现 `officialMessageMapper` 中对应映射函数
4. 在 GameState 中补充缺失字段（如需要）
