# v1.7 GameState 全局状态扩展

> 最后更新：v1.7.0

## v1.7 做了什么

扩展 GameState 数据模型，新增 `GlobalUnitState` 类型及其子类型，为后续承接官方 GlobalUnitStatus 消息建立数据结构。

### 新增类型

| 类型 | 说明 |
|------|------|
| `TeamSide` | 队伍阵营：red / blue / unknown |
| `BaseState` | 基地状态：hp、maxHp、shieldHp、status |
| `OutpostState` | 前哨站状态：hp、maxHp、status |
| `AerialState` | 空中机器人状态：可用性、飞行时间、支援次数、status |
| `GlobalUnitState` | 全局单位状态：包含 base、outpost、aerial、economy、teamSide |

### 修改文件

| 文件 | 说明 |
|------|------|
| `src/state/game/gameState.ts` | 新增 GlobalUnitState 类型，GameState 新增 global 字段 |
| `src/state/game/defaultGameState.ts` | 新增 global 默认值 |
| `src/adapters/mockGameStateGenerator.ts` | 生成动态 global Mock 数据 |
| `src/protocol/official/officialMessageMapper.ts` | 更新 TODO 注释，标明 GlobalUnitStatus 应映射到 GameState.global |

## 为什么需要 GlobalUnitState

官方协议中 GlobalUnitStatus 消息承载了：

- 基地血量（红方 / 蓝方）
- 前哨站血量（红方 / 蓝方）
- 经济值
- 空中机器人状态
- 队伍阵营标识

之前这些字段分散在 MatchState 中（如 redBaseHp、economy），但缺少：

- 空中机器人专用状态（飞行时间、支援次数）
- 基地护盾值
- 前哨站/基地的状态机（normal / warning / destroyed）
- 明确的队伍阵营标识

## economy 同时存在于 match 和 global 的过渡原因

`match.economy` 在 v1.2 Mock 数据迁移时引入，当前 UI 和 Mock 逻辑依赖此字段。

`global.economy` 是 v1.7 新增，作为官方 GlobalUnitStatus 的映射目标。

**过渡策略**：

- 当前两个字段共存，mock 生成器保持两者同步
- 后续官方接入时，以 `global.economy` 为权威来源
- UI 层逐步迁移到读取 `global.economy`
- 迁移完成后可废弃 `match.economy`

## base / outpost / aerial 后续如何对应官方消息

| 字段 | 官方消息来源 | 映射目标 |
|------|-------------|---------|
| base.hp | GlobalUnitStatus | global.base.hp |
| base.shieldHp | GlobalUnitStatus（需确认） | global.base.shieldHp |
| outpost.hp | GlobalUnitStatus | global.outpost.hp |
| aerial.status | GlobalUnitStatus（需确认） | global.aerial.status |
| aerial.remainingFlightSeconds | GlobalUnitStatus（需确认） | global.aerial.remainingFlightSeconds |
| aerial.supportCount | GlobalUnitStatus（需确认） | global.aerial.supportCount |

标注"需确认"的字段需要对照 2026 通信协议 V1.3.1 的 ProtoBuf 定义核对。

## 当前仍未接真实 ProtoBuf / MQTT

- `PlaceholderProtoCodec` 保持现状，不实现真实编解码
- `officialMessageMapper` 仍为空壳，不实现真实字段映射
- topics.ts 仍为占位符
- 不连接真实 MQTT 服务器
