# ProtoBuf Message 审计工作表 (Proto Message Audit Worksheet)

> v2.1.0 建立 | 最后更新：v2.3.0

## 使用说明

对照官方 .proto 文件或 Communication Protocol V1.3.1 PDF，逐项填写每条消息的 ProtoBuf 定义信息。

## 审计表

| # | 消息名称 | .proto 文件 | message 名 | 字段确认 | 来源文档 | 来源章节 | 状态 |
|---|---------|------------|-----------|----------|----------|----------|------|
| 1 | KeyboardMouseControl | TODO | KeyboardMouseControl | FULL | Communication Protocol V1.3.1 | 2.2.1 | CONFIRMED |
| 2 | CustomControl | TODO | CustomControl | FULL | Communication Protocol V1.3.1 | 2.2.2 | CONFIRMED |
| 3 | GameStatus | TODO | GameStatus | FULL | Communication Protocol V1.3.1 | 2.2.3 | CONFIRMED |
| 4 | GlobalUnitStatus | TODO | GlobalUnitStatus | FULL | Communication Protocol V1.3.1 | 2.2.4 | CONFIRMED |
| 5 | GlobalLogisticsStatus | TODO | GlobalLogisticsStatus | FULL | Communication Protocol V1.3.1 | 2.2.5 | CONFIRMED |
| 6 | GlobalSpecialMechanism | TODO | GlobalSpecialMechanism | FULL | Communication Protocol V1.3.1 | 2.2.6 | CONFIRMED |
| 7 | Event | TODO | Event | FULL | Communication Protocol V1.3.1 | 2.2.7 | CONFIRMED |
| 8 | RobotInjuryStat | TODO | RobotInjuryStat | FULL | Communication Protocol V1.3.1 | 2.2.8 | CONFIRMED |
| 9 | RobotRespawnStatus | TODO | RobotRespawnStatus | FULL | Communication Protocol V1.3.1 | 2.2.9 | CONFIRMED |
| 10 | RobotStaticStatus | TODO | RobotStaticStatus | FULL | Communication Protocol V1.3.1 | 2.2.10 | CONFIRMED |
| 11 | RobotDynamicStatus | TODO | RobotDynamicStatus | FULL | Communication Protocol V1.3.1 | 2.2.11 | CONFIRMED |
| 12 | RobotModuleStatus | TODO | RobotModuleStatus | FULL | Communication Protocol V1.3.1 | 2.2.12 | CONFIRMED |
| 13 | RobotPosition | TODO | RobotPosition | FULL | Communication Protocol V1.3.1 | 2.2.13 | CONFIRMED |
| 14 | Buff | TODO | Buff | FULL | Communication Protocol V1.3.1 | 2.2.14 | CONFIRMED |
| 15 | PenaltyInfo | TODO | PenaltyInfo | FULL | Communication Protocol V1.3.1 | 2.2.15 | CONFIRMED |
| 16 | RobotPathPlanInfo | TODO | RobotPathPlanInfo | FULL | Communication Protocol V1.3.1 | 2.2.16 | CONFIRMED |
| 17 | MapClickInfo | TODO | MapClickInfo | FULL | Communication Protocol V1.3.1 | 2.2.17 | CONFIRMED |
| 18 | MapClickCmd | TODO | MapClickCmd | FULL | Communication Protocol V1.3.1 | 2.2.18 | CONFIRMED |
| 19 | RadarInfoToClient | TODO | RadarInfoToClient | FULL | Communication Protocol V1.3.1 | 2.2.19 | CONFIRMED |
| 20 | RadarSingleRobotInfo (nested) | TODO | RadarSingleRobotInfo | FULL | Communication Protocol V1.3.1 | 2.2.19 | CONFIRMED |
| 21 | CustomByteBlock | TODO | CustomByteBlock | FULL | Communication Protocol V1.3.1 | 2.2.20 | CONFIRMED |
| 22 | AssemblyCommand | TODO | AssemblyCommand | FULL | Communication Protocol V1.3.1 | 2.2.21 | CONFIRMED |
| 23 | TechCoreMotionStateSync | TODO | TechCoreMotionStateSync | FULL | Communication Protocol V1.3.1 | 2.2.22 | CONFIRMED |
| 24 | RobotPerformanceSelectionCommand | TODO | RobotPerformanceSelectionCommand | FULL | Communication Protocol V1.3.1 | 2.2.23 | CONFIRMED |
| 25 | RobotPerformanceSelectionSync | TODO | RobotPerformanceSelectionSync | FULL | Communication Protocol V1.3.1 | 2.2.24 | CONFIRMED |
| 26 | CommonCommand | TODO | CommonCommand | FULL | Communication Protocol V1.3.1 | 2.2.25 | CONFIRMED |
| 27 | HeroDeployModeEventCommand | TODO | HeroDeployModeEventCommand | FULL | Communication Protocol V1.3.1 | 2.2.26 | CONFIRMED |
| 28 | DeployModeStatusSync | TODO | DeployModeStatusSync | FULL | Communication Protocol V1.3.1 | 2.2.27 | CONFIRMED |
| 29 | RuneActivateCommand | TODO | RuneActivateCommand | FULL | Communication Protocol V1.3.1 | 2.2.28 | CONFIRMED |
| 30 | RuneStatusSync | TODO | RuneStatusSync | FULL | Communication Protocol V1.3.1 | 2.2.29 | CONFIRMED |
| 31 | SentryStatusSync | TODO | SentryStatusSync | FULL | Communication Protocol V1.3.1 | 2.2.30 | CONFIRMED |
| 32 | DartCommand | TODO | DartCommand | FULL | Communication Protocol V1.3.1 | 2.2.31 | CONFIRMED |
| 33 | DartSelectTargetStatusSync | TODO | DartSelectTargetStatusSync | FULL | Communication Protocol V1.3.1 | 2.2.32 | CONFIRMED |
| 34 | SentryCtrlCommand | TODO | SentryCtrlCommand | FULL | Communication Protocol V1.3.1 | 2.2.33 | CONFIRMED |
| 35 | SentryCtrlResult | TODO | SentryCtrlResult | FULL | Communication Protocol V1.3.1 | 2.2.34 | CONFIRMED |
| 36 | AirSupportCommand | TODO | AirSupportCommand | FULL | Communication Protocol V1.3.1 | 2.2.35 | CONFIRMED |
| 37 | AirSupportStatusSync | TODO | AirSupportStatusSync | FULL | Communication Protocol V1.3.1 | 2.2.36 | CONFIRMED |
| 38 | ProjectileExchangeCommand_UNVERIFIED | N/A | N/A | N/A | N/A | N/A | UNVERIFIED |
| 39 | UDP_HEVC_VIDEO_STREAM | N/A | N/A | N/A | Communication Protocol V1.3.1 | 2.3 | NOT_PROTOBUF |

## 状态说明

- **CONFIRMED** — 已从官方文档完整确认 message 定义和所有字段
- **PARTIAL_CONFIRMED** — 已确认 message 存在，但字段定义不完整
- **MISMATCH** — 字段与预期不一致，需重新映射
- **NOT_FOUND** — 官方文档中未找到此 message
- **UNVERIFIED** — 消息名称本身不确定
- **NOT_PROTOBUF** — 非 ProtoBuf 消息（如 UDP 视频流）

## 字段确认说明

- **FULL** — 所有字段已从官方 PDF 确认（字段类型、编号、枚举值）
- **PARTIAL** — 仅从 PDF 文本描述确认部分字段，需官方 .proto 文件完整核对
- **N/A** — 不适用（非 ProtoBuf 消息或未确认消息）

## v2.3.0 核对结果

v2.3.0 从 Communication Protocol V1.3.1 PDF Section 2.2 完整抽取了 37 个 ProtoBuf message 的字段定义（2.2.1 至 2.2.36，含 1 个嵌套消息 RadarSingleRobotInfo）。

**关键变更：**
1. 消息数量从 18 个扩展到 37 个（新增 19 个消息）
2. 所有消息的字段确认状态从 PARTIAL 更新为 FULL
3. 所有消息的状态从 PARTIAL_CONFIRMED 更新为 CONFIRMED
4. 章节编号已修正（v2.2.0 的章节编号有误，已更正）

**仍然缺失：**
- 官方 .proto 文件（需用于生成 TypeScript 类型）
- MQTT Topic 字符串（PDF 未明确提供）
- QoS/频率信息

## 核对后操作

1. 获取官方 .proto 文件后，生成 TypeScript 类型
2. 更新 `src/protocol/official/officialProtocolStatus.ts` 中 protoStatus
3. 实现 `officialMessageMapper` 中对应映射函数
4. 在 GameState 中补充缺失字段（如需要）
