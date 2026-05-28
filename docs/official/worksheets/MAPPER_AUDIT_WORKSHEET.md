# Mapper 映射审计工作表 (Mapper Audit Worksheet)

> v2.1.0 建立 | 最后更新：v2.7.0

## 使用说明

对照官方 ProtoBuf message 定义和 GameState 结构，逐项填写消息到 GameState 的映射关系。

## 审计表

### Server -> Client 消息（需要映射到 GameState）

| # | 消息名称 | GameState 目标路径 | 映射函数 | 来源文档 | 来源章节 | 状态 |
|---|---------|-------------------|---------|----------|----------|------|
| 1 | GameStatus | match.* | applyGameStatus | Communication Protocol V1.3.1 | 2.2.3 | DEV_MAPPED |
| 2 | GlobalUnitStatus | global.* | applyGlobalUnitStatus | Communication Protocol V1.3.1 | 2.2.4 | DEV_MAPPED |
| 3 | GlobalLogisticsStatus | global.economy | applyGlobalLogisticsStatus | Communication Protocol V1.3.1 | 2.2.5 | DEV_MAPPED |
| 4 | GlobalSpecialMechanism | events[] | appendEvent | Communication Protocol V1.3.1 | 2.2.6 | DEV_MAPPED |
| 5 | Event | events[] | appendEvent | Communication Protocol V1.3.1 | 2.2.7 | DEV_MAPPED |
| 6 | RobotInjuryStat | events[] | appendEvent | Communication Protocol V1.3.1 | 2.2.8 | DEV_MAPPED |
| 7 | RobotRespawnStatus | events[] | appendEvent | Communication Protocol V1.3.1 | 2.2.9 | DEV_MAPPED |
| 8 | RobotStaticStatus | robots[id].* (partial) | applyRobotStaticStatus | Communication Protocol V1.3.1 | 2.2.10 | DEV_MAPPED |
| 9 | RobotDynamicStatus | robots[id].* | applyRobotDynamicStatus | Communication Protocol V1.3.1 | 2.2.11 | DEV_MAPPED |
| 10 | RobotModuleStatus | events[] | appendEvent | Communication Protocol V1.3.1 | 2.2.12 | DEV_MAPPED |
| 11 | RobotPosition | robots[id].position.* | applyRobotPosition | Communication Protocol V1.3.1 | 2.2.13 | DEV_MAPPED |
| 12 | Buff | robots[id].buffs[] | applyBuff | Communication Protocol V1.3.1 | 2.2.14 | TODO_MAP |
| 13 | PenaltyInfo | events[] | appendEvent | Communication Protocol V1.3.1 | 2.2.15 | DEV_MAPPED |
| 14 | RobotPathPlanInfo | (待定) | applyRobotPathPlanInfo | Communication Protocol V1.3.1 | 2.2.16 | TODO_MAP |
| 15 | MapClickInfo | events[] | appendEvent | Communication Protocol V1.3.1 | 2.2.17 | DEV_MAPPED |
| 16 | RadarInfoToClient | radar.* | applyRadarInfoToClient | Communication Protocol V1.3.1 | 2.2.19 | TODO_MAP |
| 17 | TechCoreMotionStateSync | (待定) | applyTechCoreMotionStateSync | Communication Protocol V1.3.1 | 2.2.22 | TODO_MAP |
| 18 | RobotPerformanceSelectionSync | robots[id].performance.* | applyRobotPerformanceSelectionSync | Communication Protocol V1.3.1 | 2.2.24 | TODO_MAP |
| 19 | DeployModeStatusSync | (待定) | applyDeployModeStatusSync | Communication Protocol V1.3.1 | 2.2.27 | TODO_MAP |
| 20 | RuneStatusSync | (待定) | applyRuneStatusSync | Communication Protocol V1.3.1 | 2.2.29 | TODO_MAP |
| 21 | SentryStatusSync | (待定) | applySentryStatusSync | Communication Protocol V1.3.1 | 2.2.30 | TODO_MAP |
| 22 | DartSelectTargetStatusSync | (待定) | applyDartSelectTargetStatusSync | Communication Protocol V1.3.1 | 2.2.32 | TODO_MAP |
| 23 | SentryCtrlResult | (待定) | applySentryCtrlResult | Communication Protocol V1.3.1 | 2.2.34 | TODO_MAP |
| 24 | AirSupportStatusSync | (待定) | applyAirSupportStatusSync | Communication Protocol V1.3.1 | 2.2.36 | TODO_MAP |

### Client -> Server 消息（需要构造命令）

| # | 消息名称 | 来源章节 | 构造函数 | 状态 |
|---|---------|----------|---------|------|
| 1 | KeyboardMouseControl | 2.2.1 | buildKeyboardMouseControl | NOT_IMPLEMENTED |
| 2 | CustomControl | 2.2.2 | buildCustomControl | NOT_IMPLEMENTED |
| 3 | MapClickCmd | 2.2.18 | devNormalizeCommandPayload | DEV_PUBLISH_TESTED |
| 4 | CustomByteBlock | 2.2.20 | buildCustomByteBlock | NOT_IMPLEMENTED |
| 5 | AssemblyCommand | 2.2.21 | buildAssemblyCommand | NOT_IMPLEMENTED |
| 6 | RobotPerformanceSelectionCommand | 2.2.23 | devNormalizeCommandPayload | DEV_PUBLISH_TESTED |
| 7 | CommonCommand | 2.2.25 | buildCommonCommand | NOT_IMPLEMENTED |
| 8 | HeroDeployModeEventCommand | 2.2.26 | buildHeroDeployModeEventCommand | NOT_IMPLEMENTED |
| 9 | RuneActivateCommand | 2.2.28 | buildRuneActivateCommand | NOT_IMPLEMENTED |
| 10 | DartCommand | 2.2.31 | devNormalizeCommandPayload | DEV_PUBLISH_TESTED |
| 11 | SentryCtrlCommand | 2.2.33 | devNormalizeCommandPayload | DEV_PUBLISH_TESTED |
| 12 | AirSupportCommand | 2.2.35 | devNormalizeCommandPayload | DEV_PUBLISH_TESTED |

## 状态说明

- **NOT_IMPLEMENTED** — 映射函数未实现
- **DEV_MAPPED** — dev-only 映射已实现（基于 PDF 字段审计推导，非官方确认）
- **DEV_PUBLISH_TESTED** — dev-only 命令构造 + protobuf binary publish 已验证
- **TODO_MAP** — 已知需要映射，但尚未实现
- **TODO_VERIFY** — 待核对，PDF 未明确提供信息
- **UNVERIFIED** — 消息名称或字段本身不确定
- **IMPLEMENTED** — 映射函数已实现但未测试
- **TESTED** — 映射函数已实现并通过单元测试
- **VERIFIED** — 映射函数已在真实官方数据上验证
- **CLIENT_CMD** — 客户端命令，不涉及 GameState 映射

## v2.3.0 映射规划更新

v2.3.0 完成了字段审计，确认了 37 个 ProtoBuf message 的完整字段定义。映射实现需要：

1. **Server -> Client 映射**：24 个消息需要映射到 GameState
2. **Client -> Server 命令构造**：12 个消息需要构造命令函数
3. **GameState 扩展**：部分消息（如 Buff、RobotPathPlanInfo、RuneStatusSync 等）需要扩展 GameState 结构
4. **枚举值映射**：所有枚举值已从 PDF 抽取，需在 TypeScript 中定义

### 待扩展的 GameState 路径

| 路径 | 当前状态 | 需要新增的字段 |
|------|----------|---------------|
| robots[id].buffs[] | 不存在 | 新增 Buff 数组 |
| robots[id].injuryStat.* | 部分 | 补全所有伤害类型 |
| robots[id].modules.* | 部分 | 补全所有模块状态 |
| radar.* | 不存在 | 新增雷达信息 |
| rune.* | 不存在 | 新增能量机关状态 |
| dart.* | 不存在 | 新增飞镖状态 |
| sentry.* | 不存在 | 新增哨兵状态 |
| airSupport.* | 不存在 | 新增空中支援状态 |
| assembly.* | 不存在 | 新增装配状态 |

## 映射完整性检查

对于每条 server_to_client 消息，确认：

1. [ ] 所有官方 ProtoBuf 字段都有对应的 GameState 路径
2. [ ] 字段类型转换正确（如 int32 -> number）
3. [ ] 枚举值映射完整（如 phase 枚举）
4. [ ] 默认值处理合理（缺失字段不导致 UI 崩溃）
5. [ ] 嵌套消息处理正确（如 repeated 字段）

## 核对后操作

1. 获取官方 .proto 文件后，生成 TypeScript 类型
2. 更新 `src/protocol/official/officialProtocolStatus.ts` 中 mapperStatus
3. 完善 `src/protocol/official/officialMessageMapper.ts` 中映射函数
4. 补充单元测试覆盖映射逻辑
5. 使用真实官方数据验证映射正确性

## v2.7 Dev Mapper Coverage 状态

v2.7 扩展了 dev-only mapper 覆盖，支持 13 个消息映射：

- `src/protocol/official/devNormalizedMessages.ts` — dev-only normalized 类型定义
- `src/protocol/official/devMessageNormalizer.ts` — protobuf decode -> normalized 转换
- `src/protocol/official/officialMessageMapper.ts` — 重构，支持 13 个消息
- `scripts/protocol/verify-dev-mapper-coverage.mjs` — 覆盖率测试
- `npm run protocol:dev-mapper` — 运行覆盖率测试

**已实现 dev-only 映射（13 个）：**
- GameStatus → match.*（直接映射）
- GlobalUnitStatus → global.*（直接映射）
- GlobalLogisticsStatus → global.economy（直接映射）
- RobotDynamicStatus → robots[id].*（直接映射）
- RobotPosition → robots[id].position.*（直接映射）
- RobotStaticStatus → robots[id].maxHp/heatLimit/level/alive（部分映射）
- Event → events[]（事件追加）
- PenaltyInfo → events[]（事件追加）
- MapClickInfo → events[]（事件追加）
- RobotModuleStatus → events[]（事件追加）
- RobotInjuryStat → events[]（事件追加）
- RobotRespawnStatus → events[]（事件追加）
- GlobalSpecialMechanism → events[]（事件追加）

**关键限制：**
- 所有映射均为 dev-only，不代表官方字段映射
- mapperStatus 仍为 NOT_IMPLEMENTED
- 部分消息只能进 events，GameState 结构不支持细粒度字段
