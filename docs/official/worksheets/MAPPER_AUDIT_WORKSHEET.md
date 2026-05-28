# Mapper 映射审计工作表 (Mapper Audit Worksheet)

> v2.1.0 建立 | 最后更新：v2.2.0

## 使用说明

对照官方 ProtoBuf message 定义和 GameState 结构，逐项填写消息到 GameState 的映射关系。

## 审计表

| # | 消息名称 | GameState 目标路径 | 映射函数 | 来源文档 | 来源章节 | 状态 |
|---|---------|-------------------|---------|----------|----------|------|
| 1 | GameStatus | match.* | applyGameStatus | Communication Protocol V1.3.1 | 2.2.1 | NOT_IMPLEMENTED |
| 2 | GlobalUnitStatus | global.* | applyGlobalUnitStatus | Communication Protocol V1.3.1 | 2.2.2 | NOT_IMPLEMENTED |
| 3 | GlobalLogisticsStatus | global.logistics.* | applyGlobalLogisticsStatus | Communication Protocol V1.3.1 | 2.2.3 | NOT_IMPLEMENTED |
| 4 | GlobalSpecialMechanism | global.mechanisms.* | applyGlobalSpecialMechanism | Communication Protocol V1.3.1 | 2.2.4 | NOT_IMPLEMENTED |
| 5 | Event | events[] | applyEvent | Communication Protocol V1.3.1 | 2.2.5 | NOT_IMPLEMENTED |
| 6 | RobotInjuryStat | robots[id].injuryStat.* | applyRobotInjuryStat | Communication Protocol V1.3.1 | 2.2.6 | NOT_IMPLEMENTED |
| 7 | RobotRespawnStatus | robots[id].respawn.* | applyRobotRespawnStatus | Communication Protocol V1.3.1 | 2.2.7 | NOT_IMPLEMENTED |
| 8 | RobotStaticStatus | robots[id].static.* | applyRobotStaticStatus | Communication Protocol V1.3.1 | 2.2.8 | NOT_IMPLEMENTED |
| 9 | RobotDynamicStatus | robots[id].* | applyRobotDynamicStatus | Communication Protocol V1.3.1 | 2.2.9 | NOT_IMPLEMENTED |
| 10 | RobotModuleStatus | robots[id].modules.* | applyRobotModuleStatus | Communication Protocol V1.3.1 | 2.2.10 | NOT_IMPLEMENTED |
| 11 | RobotPosition | robots[id].position.* | applyRobotPosition | Communication Protocol V1.3.1 | 2.2.11 | NOT_IMPLEMENTED |
| 12 | PenaltyInfo | events[] (as penalty event) | applyPenaltyInfo | Communication Protocol V1.3.1 | 2.2.12 | NOT_IMPLEMENTED |
| 13 | MapClickInfo | interaction.mapClick.* (TODO) | applyMapClickInfo | Communication Protocol V1.3.1 | 2.2.13 | NOT_IMPLEMENTED |
| 14 | MapClickCmd | N/A (command output) | N/A | Communication Protocol V1.3.1 | 2.2.14 | CLIENT_CMD |
| 15 | RobotPerformanceSelectionCommand | N/A (command output) | N/A | Communication Protocol V1.3.1 | 2.2.15 | CLIENT_CMD |
| 16 | DartCommand | N/A (command output) | N/A | Communication Protocol V1.3.1 | 2.2.16 | CLIENT_CMD |
| 17 | SentryCtrlCommand | N/A (command output) | N/A | Communication Protocol V1.3.1 | 2.2.17 | CLIENT_CMD |
| 18 | AirSupportCommand | N/A (command output) | N/A | Communication Protocol V1.3.1 | 2.2.18 | CLIENT_CMD |

## 状态说明

- **NOT_IMPLEMENTED** — 映射函数未实现
- **IMPLEMENTED** — 映射函数已实现但未测试
- **TESTED** — 映射函数已实现并通过单元测试
- **VERIFIED** — 映射函数已在真实官方数据上验证
- **CLIENT_CMD** — 客户端命令，不涉及 GameState 映射

## v2.2.0 映射规划

Communication Protocol V1.3.1 PDF 确认了消息结构，但映射实现需要：

1. **完整字段定义**：需要官方 .proto 文件确认所有字段类型和编号
2. **GameState 扩展**：部分消息（如 GlobalLogisticsStatus、RobotModuleStatus）需要扩展 GameState 结构
3. **字段映射逻辑**：需要实现 18 个映射函数（13 个 server_to_client + 5 个 client_to_server 命令构造）
4. **真实数据验证**：需要真实官方服务器数据验证映射正确性

当前所有映射状态为 NOT_IMPLEMENTED。

## 映射完整性检查

对于每条 server_to_client 消息，确认：

1. [ ] 所有官方 ProtoBuf 字段都有对应的 GameState 路径
2. [ ] 字段类型转换正确（如 int32 -> number）
3. [ ] 枚举值映射完整（如 phase 枚举）
4. [ ] 默认值处理合理（缺失字段不导致 UI 崩溃）
5. [ ] 嵌套消息处理正确（如 repeated 字段）

## 核对后操作

1. 获取官方 .proto 文件后，实现映射函数
2. 更新 `src/protocol/official/officialProtocolStatus.ts` 中 mapperStatus
3. 完善 `src/protocol/official/officialMessageMapper.ts` 中映射函数
4. 补充单元测试覆盖映射逻辑
5. 使用真实官方数据验证映射正确性
