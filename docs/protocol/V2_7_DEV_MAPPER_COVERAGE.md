# v2.7 Dev Mapper Coverage & GameState Alignment

> 最后更新：v2.7.0

## v2.7 做了什么

v2.7.0 扩展了 officialMessageMapper 的 dev-only 字段覆盖能力，让更多已审计 ProtoBuf message 可以映射到 GameState / events。

### 具体交付

1. **dev proto 扩展** — 新增 6 个 message：RobotStaticStatus、RobotModuleStatus、RobotInjuryStat、RobotRespawnStatus、GlobalLogisticsStatus、GlobalSpecialMechanism
2. **ProtoCodec 类型扩展** — ProtoMessageName 新增 6 个消息名
3. **devNormalizedMessages.ts** — 定义 dev-only normalized message 类型
4. **devMessageNormalizer.ts** — 将 protobufjs decode 输出转为 normalized 格式
5. **officialMessageMapper.ts 重构** — 支持 13 个消息映射
6. **verify-dev-mapper-coverage.mjs** — 覆盖率测试脚本
7. **文档更新** — MAPPER_AUDIT_WORKSHEET、PROTOCOL_GAP_REGISTER、README

## devMessageNormalizer 的作用

`devMessageNormalizer.ts` 负责将 protobufjs decode 后的 snake_case 对象转换为 mapper 期望的 normalized 格式：

- 输入：`messageName` + `decoded unknown`（protobufjs decode 输出）
- 输出：dev normalized 对象或 `null`
- 处理 protobufjs 默认值、枚举值、number 类型差异
- 不抛出不必要异常

**关键处理：**
- `current_stage` (0-5) → `phase` (preparing/running/...)
- `base_health` → `baseHp`
- `robot_id` (数字) → `robotId` (hero/engineer/...)
- 枚举字段 → 可读文本（事件描述）

## 哪些消息可以改变 GameState

| 消息 | GameState 目标 | 映射方式 |
|------|---------------|---------|
| GameStatus | `match.phase`, `match.remainingSeconds` | 直接映射 |
| GlobalUnitStatus | `global.base`, `global.outpost`, `global.aerial`, `global.economy` | 直接映射 |
| GlobalLogisticsStatus | `global.economy`, `match.economy` | 直接映射 |
| RobotDynamicStatus | `robots[id].hp`, `.heat`, `.energy`, `.ammo`, `.online` | 直接映射 |
| RobotPosition | `robots[id].x`, `.y`, `.yaw` | 直接映射 |
| RobotStaticStatus | `robots[id].maxHp`, `.heatLimit`, `.level`, `.alive` | 直接映射 |

## 哪些消息暂时只进入 events 或 TODO

| 消息 | 映射方式 | 说明 |
|------|---------|------|
| Event | `events[]` | 事件追加 |
| PenaltyInfo | `events[]` | 判罚信息作为 warning 事件 |
| MapClickInfo | `events[]` | 地图标记作为 info 事件 |
| RobotModuleStatus | `events[]` | 模块状态摘要作为事件 |
| RobotInjuryStat | `events[]` | 受伤统计作为 warning 事件 |
| RobotRespawnStatus | `events[]` | 复活状态作为事件 |
| GlobalSpecialMechanism | `events[]` | 特殊机制作为 info 事件 |

## 为什么这仍不是官方真实 mapper

1. **字段映射是 dev-only 推导** — 从 PDF 字段审计推导，未经官方确认
2. **dev proto 不是官方协议** — 字段名称和编号可能与官方不同
3. **normalize 逻辑是估算** — 如 robotId 映射、stage 枚举映射等
4. **部分消息只能进 events** — GameState 结构不支持所有消息的细粒度字段

## 为什么 OfficialLocked 继续锁定

1. **dev proto 不是官方 .proto** — 无法实现真实 encode/decode
2. **MQTT topic 未确认** — 所有 topic 仍为占位符
3. **mapper 未经官方验证** — 字段映射可能存在错误
4. **比赛安全** — 在协议层完全验证前，不允许连接真实服务器

## protocol:dev-mapper 如何验证覆盖率

`npm run protocol:dev-mapper` 运行覆盖率测试：

1. 使用 protobufjs 加载 dev proto
2. 对 13 个消息分别：
   - 构造 proto payload
   - encode → decode → normalize → apply to GameState
3. 验证关键 5 条基础消息必须成功：
   - GameStatus → match.phase
   - GlobalUnitStatus → global.base.hp
   - RobotDynamicStatus → robots.hero.hp
   - RobotPosition → robots.hero.x
   - Event → events 增加
4. 非关键消息失败输出 PARTIAL PASS
5. 输出覆盖率统计

## 下一步：v2.8

v2.8 计划：

- **方案 A**：Command binary publish coverage — 命令构造 + 二进制发送验证
- **方案 B**：开始准备真实 official proto / topic 解锁条件
- 评估是否需要更细粒度的 GameState 扩展
- 扩展 dev proto 覆盖剩余消息（DartCommand、SentryCtrlCommand 等命令类）
