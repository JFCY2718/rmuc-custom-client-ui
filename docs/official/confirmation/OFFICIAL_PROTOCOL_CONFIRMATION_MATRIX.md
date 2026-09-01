# Official Protocol Confirmation Matrix

> v4.2 official-candidate 级别确认矩阵
>
> **这不是比赛认证。** 本矩阵基于 RoboMaster 2026 通信协议 V1.3.1 PDF 字段审计，
> 建立可追溯的 official-candidate 级别确认。进入 OFFICIAL_CONFIRMED 需要官方 .proto 文件或官方明确确认。

## 来源优先级

| 优先级 | 来源 | 说明 |
|--------|------|------|
| 1 | 官方 .proto 文件 | 最高优先级，可进入 OFFICIAL_CONFIRMED |
| 2 | 官方通信协议 PDF V1.3.1 | 可进入 PDF_CONFIRMED 或 FIELD_AUDITED |
| 3 | 官方网页 / 公告 | 需要交叉验证 |
| 4 | 旧赛季文档 | 只能作为 LEGACY_REFERENCE |

## Confirmation Level 说明

| Level | 含义 |
|-------|------|
| OFFICIAL_CONFIRMED | 有官方 .proto 文件，字段号、类型已确认 |
| PDF_CONFIRMED | PDF 明确给出 message 定义，但无 .proto 文件 |
| FIELD_AUDITED | PDF 给出字段描述，已审计但字段号不确定 |
| CANDIDATE_ONLY | 基于 PDF 推导的候选 schema，未经官方确认 |
| TODO_VERIFY | 待验证 |
| UNVERIFIED | 无法验证或无官方依据 |
| NOT_APPLICABLE | 不适用（如 UDP 视频流不是 MQTT message） |

## 确认矩阵

### Server-to-Client Messages

| Item | Category | Direction | Transport | Topic | Topic Status | QoS | Frequency | Proto Message | Proto Status | Mapper Target | Source Document | Source Section | Confirmation Level | Blocking Reason | Notes |
|------|----------|-----------|-----------|-------|-------------|-----|-----------|---------------|-------------|---------------|----------------|---------------|-------------------|----------------|-------|
| GameStatus | 比赛状态 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | GameStatus (2.2.3) | FIELD_AUDITED | match.* | PDF V1.3.1 | 2.2.3 | FIELD_AUDITED | missing official topic | 8 fields, current_stage enum 0-5 |
| GlobalUnitStatus | 全局单位 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | GlobalUnitStatus (2.2.4) | FIELD_AUDITED | global.* | PDF V1.3.1 | 2.2.4 | FIELD_AUDITED | missing official topic | 14 fields, base/outpost/robot arrays |
| GlobalLogisticsStatus | 后勤 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | GlobalLogisticsStatus (2.2.5) | FIELD_AUDITED | global.economy | PDF V1.3.1 | 2.2.5 | FIELD_AUDITED | missing official topic | 4 fields, economy/tech |
| GlobalSpecialMechanism | 特殊机制 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | GlobalSpecialMechanism (2.2.6) | FIELD_AUDITED | events[] | PDF V1.3.1 | 2.2.6 | FIELD_AUDITED | missing official topic | 2 repeated fields |
| Event | 比赛事件 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | Event (2.2.7) | FIELD_AUDITED | events[] | PDF V1.3.1 | 2.2.7 | FIELD_AUDITED | missing official topic | event_id 1-15 |
| RobotInjuryStat | 伤害统计 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RobotInjuryStat (2.2.8) | FIELD_AUDITED | events[] | PDF V1.3.1 | 2.2.8 | FIELD_AUDITED | missing official topic | 10 fields |
| RobotRespawnStatus | 复活状态 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RobotRespawnStatus (2.2.9) | FIELD_AUDITED | events[] | PDF V1.3.1 | 2.2.9 | FIELD_AUDITED | missing official topic | 6 fields |
| RobotStaticStatus | 静态状态 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RobotStaticStatus (2.2.10) | FIELD_AUDITED | robots[id].* | PDF V1.3.1 | 2.2.10 | FIELD_AUDITED | missing official topic | 14 fields |
| RobotDynamicStatus | 动态状态 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RobotDynamicStatus (2.2.11) | FIELD_AUDITED | robots[id].* | PDF V1.3.1 | 2.2.11 | FIELD_AUDITED | missing official topic | 13 fields |
| RobotModuleStatus | 模块状态 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RobotModuleStatus (2.2.12) | FIELD_AUDITED | events[] | PDF V1.3.1 | 2.2.12 | FIELD_AUDITED | missing official topic | 11 module fields |
| RobotPosition | 位置 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RobotPosition (2.2.13) | FIELD_AUDITED | robots[id].position.* | PDF V1.3.1 | 2.2.13 | FIELD_AUDITED | missing official topic | x,y,z,yaw,robot_id |
| Buff | Buff | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | Buff (2.2.14) | FIELD_AUDITED | robots[id].buffs[] | PDF V1.3.1 | 2.2.14 | FIELD_AUDITED | missing official topic | buff_type 1-7 |
| PenaltyInfo | 判罚 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | PenaltyInfo (2.2.15) | FIELD_AUDITED | events[] | PDF V1.3.1 | 2.2.15 | FIELD_AUDITED | missing official topic | penalty_type 1-6 |
| RobotPathPlanInfo | 路径规划 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RobotPathPlanInfo (2.2.16) | FIELD_AUDITED | TBD | PDF V1.3.1 | 2.2.16 | FIELD_AUDITED | missing official topic | intention 1-3 |
| RadarInfoToClient | 雷达信息 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RadarInfoToClient (2.2.19) | FIELD_AUDITED | radar.* | PDF V1.3.1 | 2.2.19 | FIELD_AUDITED | missing official topic | nested RadarSingleRobotInfo |
| TechCoreMotionStateSync | 技能核心 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | TechCoreMotionStateSync (2.2.22) | FIELD_AUDITED | TBD | PDF V1.3.1 | 2.2.22 | FIELD_AUDITED | missing official topic | |
| RobotPerformanceSelectionSync | 性能选择同步 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RobotPerformanceSelectionSync (2.2.24) | FIELD_AUDITED | robots[id].performance.* | PDF V1.3.1 | 2.2.24 | FIELD_AUDITED | missing official topic | |
| DeployModeStatusSync | 部署模式 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | DeployModeStatusSync (2.2.27) | FIELD_AUDITED | TBD | PDF V1.3.1 | 2.2.27 | FIELD_AUDITED | missing official topic | |
| RuneStatusSync | 符文状态 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RuneStatusSync (2.2.29) | FIELD_AUDITED | TBD | PDF V1.3.1 | 2.2.29 | FIELD_AUDITED | missing official topic | |
| SentryStatusSync | 哨兵状态 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | SentryStatusSync (2.2.30) | FIELD_AUDITED | TBD | PDF V1.3.1 | 2.2.30 | CANDIDATE_ONLY | missing official topic | posture_id, is_weakened |
| DartSelectTargetStatusSync | 飞镖选目标 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | DartSelectTargetStatusSync (2.2.32) | FIELD_AUDITED | TBD | PDF V1.3.1 | 2.2.32 | CANDIDATE_ONLY | missing official topic | target_id, open |
| SentryCtrlResult | 哨兵控制结果 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | SentryCtrlResult (2.2.34) | FIELD_AUDITED | TBD | PDF V1.3.1 | 2.2.34 | CANDIDATE_ONLY | missing official topic | command_id, result_code |
| AirSupportStatusSync | 空中支援状态 | S->C | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | AirSupportStatusSync (2.2.36) | FIELD_AUDITED | TBD | PDF V1.3.1 | 2.2.36 | CANDIDATE_ONLY | missing official topic | airsupport_status, left_time |

### Client-to-Server Messages

| Item | Category | Direction | Transport | Topic | Topic Status | QoS | Frequency | Proto Message | Proto Status | Mapper Target | Source Document | Source Section | Confirmation Level | Blocking Reason | Notes |
|------|----------|-----------|-----------|-------|-------------|-----|-----------|---------------|-------------|---------------|----------------|---------------|-------------------|----------------|-------|
| KeyboardMouseControl | 键鼠输入 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | KeyboardMouseControl (2.2.1) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.1 | FIELD_AUDITED | missing official topic | mouse/keyboard bitmask |
| CustomControl | 自定义控制 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | CustomControl (2.2.2) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.2 | FIELD_AUDITED | missing official topic | max 30 bytes |
| MapClickInfo | 地图点击信息 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | MapClickInfo (2.2.17) | FIELD_AUDITED | events[] | PDF V1.3.1 | 2.2.17 | FIELD_AUDITED | missing official topic | mode 1-2, type 1-4 |
| MapClickCmd | 地图点击命令 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | MapClickCmd (2.2.18) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.18 | FIELD_AUDITED | missing official topic | same fields as MapClickInfo |
| CustomByteBlock | 自定义数据块 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | CustomByteBlock (2.2.20) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.20 | FIELD_AUDITED | missing official topic | max 2.4kbit |
| AssemblyCommand | 合成命令 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | AssemblyCommand (2.2.21) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.21 | FIELD_AUDITED | missing official topic | operation 0-2 |
| RobotPerformanceSelectionCommand | 性能选择命令 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RobotPerformanceSelectionCommand (2.2.23) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.23 | FIELD_AUDITED | missing official topic | shooter/chassis 1-4 |
| CommonCommand | 通用命令 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | CommonCommand (2.2.25) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.25 | FIELD_AUDITED | missing official topic | cmd_type 1-6 |
| HeroDeployModeEventCommand | 英雄部署命令 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | HeroDeployModeEventCommand (2.2.26) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.26 | FIELD_AUDITED | missing official topic | mode 0-1 |
| RuneActivateCommand | 符文激活命令 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | RuneActivateCommand (2.2.28) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.28 | FIELD_AUDITED | missing official topic | activate 1 |
| DartCommand | 飞镖命令 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | DartCommand (2.2.31) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.31 | FIELD_AUDITED | missing official topic | target_id 1-5 |
| SentryCtrlCommand | 哨兵控制命令 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | SentryCtrlCommand (2.2.33) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.33 | FIELD_AUDITED | missing official topic | command_id 0-9 |
| AirSupportCommand | 空中支援命令 | C->S | MQTT | UNKNOWN | TODO_VERIFY | TODO_VERIFY | TODO_VERIFY | AirSupportCommand (2.2.35) | FIELD_AUDITED | N/A | PDF V1.3.1 | 2.2.35 | FIELD_AUDITED | missing official topic | command_id 0-2 |

### Special Items

| Item | Category | Direction | Transport | Topic | Topic Status | QoS | Frequency | Proto Message | Proto Status | Mapper Target | Source Document | Source Section | Confirmation Level | Blocking Reason | Notes |
|------|----------|-----------|-----------|-------|-------------|-----|-----------|---------------|-------------|---------------|----------------|---------------|-------------------|----------------|-------|
| ProjectileExchangeCommand_UNVERIFIED | 弹药兑换 | C->S | MQTT | TODO_UNVERIFIED | UNVERIFIED | N/A | N/A | N/A | UNVERIFIED | N/A | 无官方来源 | N/A | UNVERIFIED | no official source | 不得用于正式发送 |
| UDP_HEVC_VIDEO_STREAM | 视频流 | UDP | UDP | N/A | NOT_APPLICABLE | N/A | N/A | N/A | NOT_PROTOBUF | N/A | PDF V2.0.0 | §2 | NOT_APPLICABLE | N/A | UDP port 3334（非 6001，此前误写已订正），raw HEVC, not MQTT |

## 统计

| Confirmation Level | 数量 |
|-------------------|------|
| FIELD_AUDITED | 33 |
| CANDIDATE_ONLY | 4 |
| UNVERIFIED | 1 |
| NOT_APPLICABLE | 1 |
| NOT_PROTOBUF | 1 |
| **合计** | **40** |

## 阻断原因汇总

| Blocking Reason | 影响 |
|----------------|------|
| missing official topic | 所有 MQTT 消息的 topic 未确认 |
| official proto not attached | 无官方 .proto 文件 |
| official codec not implemented | PlaceholderProtoCodec 仍为占位 |
| official mapper not implemented | 13 个 DEV_MAPPED，11 个 TODO_MAP |
| no official source | ProjectileExchangeCommand_UNVERIFIED |
