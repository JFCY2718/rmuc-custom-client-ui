# Mapper 映射审计工作表 (Mapper Audit Worksheet)

> v2.1.0 建立 | 最后更新：v2.1.0

## 使用说明

对照官方 ProtoBuf message 定义和 GameState 结构，逐项填写消息到 GameState 的映射关系。

## 审计表

| # | 消息名称 | Proto 字段数 | 已映射字段 | 未映射字段 | GameState 路径 | 映射函数 | 核对人 | 核对日期 | 状态 |
|---|---------|-------------|-----------|-----------|---------------|---------|--------|----------|------|
| 1 | GameStatus | | | | match.* | applyGameStatus | | | TODO |
| 2 | GlobalUnitStatus | | | | global.* | applyGlobalUnitStatus | | | TODO |
| 3 | RobotDynamicStatus | | | | robots[id].* | applyRobotDynamicStatus | | | TODO |
| 4 | RobotPosition | | | | robots[id].* | applyRobotPosition | | | TODO |
| 5 | Event | | | | events[] | applyEvent | | | TODO |
| 6 | PenaltyInfo | | | | (待定) | (待定) | | | TODO |
| 7 | MapClickInfo | | | | (待定) | (待定) | | | TODO |
| 8 | MapClickCmd | N/A | N/A | N/A | N/A | N/A | | | CLIENT_CMD |

## 状态说明

- **TODO** — 待核对
- **COMPLETE** — 所有字段已映射
- **PARTIAL** — 部分字段已映射
- **NOT_STARTED** — 映射未开始
- **CLIENT_CMD** — 客户端命令，不涉及 GameState 映射

## 映射完整性检查

对于每条 server_to_client 消息，确认：

1. [ ] 所有官方 ProtoBuf 字段都有对应的 GameState 路径
2. [ ] 字段类型转换正确（如 int32 -> number）
3. [ ] 枚举值映射完整（如 phase 枚举）
4. [ ] 默认值处理合理（缺失字段不导致 UI 崩溃）
5. [ ] 嵌套消息处理正确（如 repeated 字段）

## 核对后操作

1. 更新 `src/protocol/official/officialProtocolStatus.ts` 中 mapperStatus
2. 完善 `src/protocol/official/officialMessageMapper.ts` 中映射函数
3. 补充单元测试覆盖映射逻辑
