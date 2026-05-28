# v2.3.0 ProtoBuf Message Field Audit Sprint

> 版本：v2.3.0
> 日期：2026-05-28
> 基于：RoboMaster 2026 通信协议 V1.3.1

## 目标

从官方通信协议 PDF 中完整抽取自定义客户端相关 ProtoBuf message 的字段定义，形成字段审计目录和 mapper 准备材料。

## 完成内容

### 1. ProtoBuf Message 字段审计目录

创建了 `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md`，包含：

- **37 个 ProtoBuf message** 的完整字段定义（2.2.1 至 2.2.36，含嵌套消息）
- 每个 message 的字段表（数据编号、数据类型、数据用途）
- 所有枚举值定义
- 嵌套消息定义（RadarSingleRobotInfo）
- 消息分类汇总（Server->Client 24个，Client->Server 12个）
- ID 编号规范（机器人 ID、选手端 ID）

### 2. 审计工作表更新

#### PROTO_MESSAGE_AUDIT_WORKSHEET.md

- 消息数量从 18 个扩展到 37 个
- 章节编号已修正（v2.2.0 的章节编号有误）
- 所有消息状态从 PARTIAL_CONFIRMED 更新为 CONFIRMED
- 字段确认状态从 PARTIAL 更新为 FULL

#### MAPPER_AUDIT_WORKSHEET.md

- 更新了 Server->Client 消息列表（24 个）
- 更新了 Client->Server 命令列表（12 个）
- 修正了所有章节编号
- 新增了 GameState 待扩展路径清单

#### TOPIC_AUDIT_WORKSHEET.md

- 更新了 Server->Client topic 列表（24 个）
- 更新了 Client->Server topic 列表（12 个）
- 修正了所有章节编号
- 记录了新发现的消息

### 3. 关键发现

#### 消息完整性

PDF Section 2.2 提供了完整的 ProtoBuf message 定义代码块，包含：
- 字段类型（int32, uint32, float, bool, bytes, string）
- 字段编号（1-14）
- optional/repeated 修饰符
- packed 选项（RobotPathPlanInfo 的 offset_x/offset_y）

#### 枚举值

所有枚举值已从 PDF 文本描述中抽取，包括：
- current_stage (GameStatus)
- base_status, outpost_status (GlobalUnitStatus)
- event_id (Event)
- penalty_type (PenaltyInfo)
- buff_type (Buff)
- performance_system_shooter, performance_system_chassis (RobotStaticStatus)
- rune_status (RuneStatusSync)
- sentry_control (RobotPerformanceSelectionCommand)
- cmd_type (CommonCommand)
- command_id (SentryCtrlCommand, AirSupportCommand)
- 以及更多...

#### 仍然缺失

1. **官方 .proto 文件**：PDF 提供了文本描述，但未提供标准 .proto 文件
2. **MQTT Topic 字符串**：PDF 未明确提供 topic 名称
3. **QoS/频率信息**：PDF 未指定 MQTT QoS 级别和消息频率

## 未实现内容（按计划不实现）

- 不实现真实 ProtoBuf codec
- 不安装 protobufjs、ts-proto 或任何新依赖
- 不连接真实 MQTT
- 不修改未经确认的 topic
- 不实现 officialMessageMapper

## 新发现的消息（v2.3.0）

v2.2.0 仅识别了 18 个消息，v2.3.0 新发现 19 个消息：

| # | 消息名称 | 来源章节 | 方向 |
|---|---------|----------|------|
| 1 | KeyboardMouseControl | 2.2.1 | C->S |
| 2 | CustomControl | 2.2.2 | C->S |
| 3 | Buff | 2.2.14 | S->C |
| 4 | RobotPathPlanInfo | 2.2.16 | S->C |
| 5 | MapClickCmd | 2.2.18 | C->S |
| 6 | RadarInfoToClient | 2.2.19 | S->C |
| 7 | CustomByteBlock | 2.2.20 | C->S |
| 8 | AssemblyCommand | 2.2.21 | C->S |
| 9 | TechCoreMotionStateSync | 2.2.22 | S->C |
| 10 | RobotPerformanceSelectionCommand | 2.2.23 | C->S |
| 11 | RobotPerformanceSelectionSync | 2.2.24 | S->C |
| 12 | CommonCommand | 2.2.25 | C->S |
| 13 | HeroDeployModeEventCommand | 2.2.26 | C->S |
| 14 | DeployModeStatusSync | 2.2.27 | S->C |
| 15 | RuneActivateCommand | 2.2.28 | C->S |
| 16 | RuneStatusSync | 2.2.29 | S->C |
| 17 | SentryStatusSync | 2.2.30 | S->C |
| 18 | DartSelectTargetStatusSync | 2.2.32 | S->C |
| 19 | SentryCtrlResult | 2.2.34 | S->C |
| 20 | AirSupportStatusSync | 2.2.36 | S->C |

## 下一步建议

| 优先级 | 任务 | 预计版本 |
|--------|------|----------|
| P0 | 获取官方 .proto 文件，生成 TypeScript 类型 | v2.4.0 |
| P1 | 确认 MQTT Topic 字符串 | v2.4.0 |
| P2 | 扩展 GameState 结构以支持新发现的消息 | v2.5.0 |
| P3 | 实现 officialMessageMapper | v2.5.0 |
| P4 | 实现 ProtoBuf codec | v2.6.0 |

## 文件变更清单

### 新增文件
- `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` — ProtoBuf 字段审计目录

### 更新文件
- `docs/official/worksheets/PROTO_MESSAGE_AUDIT_WORKSHEET.md` — 消息审计工作表
- `docs/official/worksheets/MAPPER_AUDIT_WORKSHEET.md` — 映射审计工作表
- `docs/official/worksheets/TOPIC_AUDIT_WORKSHEET.md` — Topic 审计工作表

### 未变更文件
- `src/` — 无代码变更
- `package.json` — 无依赖变更
- `docs/PROTOCOL_GAP_REGISTER.md` — 待手动更新
