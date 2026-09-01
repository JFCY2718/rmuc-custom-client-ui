# RoboMaster 2026 通信协议 V2.0.0 变更记录

**文档版本**: V2.0.0 (20260626)  
**前一版本**: V1.3.1

本文档记录 V2.0.0 相对 V1.3.1 的字段级变更，基于 PDF 正文第 2 章与 changelog 交叉验证。

---

## 概览

- **V2.0.0 changelog 明确指出** 以下 5 条消息的字段定义在 V2.0.0 有过修订：
  1. `GameStatus` (2.2.3)
  2. `SentryStatusSync` (2.2.24)
  3. `SentryCtrlCommand` (2.2.25)
  4. `AirSupportStatusSync` (2.2.27)
  5. `AirSupportCommand` (2.2.28)

- **其余 31 条消息** changelog 未提及字段变更，推断字段定义与 V1.3.1 相同（需实测确认）。

---

## 字段变更详情

### 1. GameStatus (2.2.3) — 比赛状态

**V1.3.1 (8 fields)**:
```
1. current_round: uint32
2. total_rounds: uint32
3. red_score: uint32
4. blue_score: uint32
5. current_stage: uint32
6. stage_countdown_sec: uint32
7. stage_elapsed_sec: uint32
8. is_paused: bool
```

**V2.0.0 (10 fields)** — 新增 2 个字段:
```
1. current_round: uint32
2. total_rounds: uint32
3. red_score: uint32
4. blue_score: uint32
5. current_stage: uint32
6. stage_countdown_sec: int32    ← 类型从 uint32 改为 int32
7. stage_elapsed_sec: int32      ← 类型从 uint32 改为 int32
8. is_paused: bool
9. game_result: uint32           ← 新增：0=未结束, 1=红方胜, 2=蓝方胜, 3=平局
10. end_reason: uint32           ← 新增：0=未结束, 1-5 不同结束原因（见 PDF p.45）
```

**Breaking changes**:
- 字段 6/7 类型变更 uint32 → int32（倒计时可能为负值场景）
- 新增字段 9/10 用于比赛结束判定

---

### 2. SentryStatusSync (2.2.24) — 哨兵状态同步

**V1.3.1 字段数**: 未记录（项目未实现此消息的 V1.3.1 版本）

**V2.0.0 (4 fields)**:
```
1. sentry_id: uint32
2. current_health: uint32
3. max_health: uint32
4. is_online: bool
```

**注**: V2.0.0 changelog 提及此消息有修订，但未找到 V1.3.1 的字段定义作对比。

---

### 3. SentryCtrlCommand (2.2.25) — 哨兵控制指令

**V1.3.1 字段数**: 未记录

**V2.0.0 (3 fields)**:
```
1. sentry_id: uint32
2. command_type: uint32    // 1=移动, 2=射击, 3=停止
3. param: bytes
```

**注**: V2.0.0 changelog 提及此消息有修订，但未找到 V1.3.1 的字段定义作对比。

---

### 4. AirSupportStatusSync (2.2.27) — 空中支援状态同步

**V1.3.1 字段数**: 未记录

**V2.0.0 (5 fields)**:
```
1. aerial_status: uint32         // 0=待命, 1=飞行中, 2=已降落
2. remaining_flight_seconds: uint32
3. support_count: uint32
4. max_support_count: uint32
5. cooldown_seconds: uint32
```

**注**: V2.0.0 changelog 提及此消息有修订，但未找到 V1.3.1 的字段定义作对比。

---

### 5. AirSupportCommand (2.2.28) — 空中支援指令

**V1.3.1 字段数**: 未记录

**V2.0.0 (2 fields)**:
```
1. command_type: uint32    // 1=起飞, 2=降落, 3=紧急停止
2. target_x: uint32
3. target_y: uint32
```

**注**: PDF 列出 3 个字段，但描述中 command_type 只有 3 个枚举值，target_x/y 可能仅在 command_type=1 时有效。

---

## 其余 31 条消息

V2.0.0 changelog 未提及以下消息的字段变更，**推断字段定义与 V1.3.1 相同**（但仍需实测确认）：

- `KeyboardMouseControl` (2.2.1)
- `CustomControl` (2.2.2)
- `GlobalUnitStatus` (2.2.4)
- `GlobalLogisticsStatus` (2.2.5)
- `GlobalSpecialMechanism` (2.2.6)
- `Event` (2.2.7)
- `RobotInjuryStat` (2.2.8)
- `RobotRespawnStatus` (2.2.9)
- `RobotStaticStatus` (2.2.10)
- `RobotDynamicStatus` (2.2.11)
- `RobotModuleStatus` (2.2.12)
- `RobotPosition` (2.2.13)
- `RobotSkillStatus` (2.2.14)
- `PenaltyInfo` (2.2.15)
- `RobotCompetitionBuff` (2.2.16)
- `MapClickInfo` (2.2.17)
- `MapClickCmd` (2.2.18)
- `RadarInfoToClient` (2.2.19)
- `CustomByteBlock` (2.2.20)
- `AssemblyCommand` (2.2.21)
- `EconomyCommand` (2.2.22)
- `RobotPerformanceSelectionCommand` (2.2.23)
- `RobotSkillSelectionCommand` (2.2.26)
- `DroneProjectileLaunchCommand` (2.2.29)
- `DroneCooldownStatusSync` (2.2.30)
- `DartCommand` (2.2.31)
- `RadarAllocationCommand` (2.2.32)
- `GraphicCommand` (2.2.33)
- `SmallMapControlCommand` (2.2.34)
- `RobotCompetitionInfo` (2.2.35)
- `ProjectileExchangeCommand` (暂未实现，见 2.2.36)

---

## 下一步行动

1. **对比工具**: 运行 `python /tmp/cmp.py` 验证 V1.3.1 candidate schema 与 V2.0.0 schema 的差异
2. **Mapper 更新**: 为 5 条变更的消息编写新的 normalizer（`GameStatus` 优先，因其破坏性最大）
3. **测试**: 使用真实 V2.0.0 服务器数据验证所有 36 条消息的字段定义
4. **文档**: 更新 `officialProtocolStatus.ts`，将 5 条变更消息的 `protoStatus` 标注为 `TODO_VERIFY`（需重新核对）

---

**生成时间**: 2026-08-30  
**生成工具**: Claude Opus 5 + Python YAML parser
