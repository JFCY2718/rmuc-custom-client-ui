# 官方 Topic 审计文档 (Official Topic Audit)

> 最后更新：v2.1.0

## 当前结论

**topics.ts 仍为占位，不能用于真实连接。**

所有 topic 名称尚未对照 RoboMaster 2026 通信协议 V1.3.1 进行核对。
在 topicStatus 不是 CONFIRMED 前，不允许 OfficialMqttProtoAdapter 连接真实服务器。

## 为什么需要 Topic Audit

1. topics.ts 中的 topic 名称是开发时猜测的占位符，未经官方确认
2. 错误的 topic 会导致订阅失败或发送到错误端
3. ProtoBuf message 名可能与 topic 不一致，需要逐项核对
4. QoS 等级和发送频率影响客户端实现策略

## 核对对象

对照 2026 通信协议 V1.3.1 PDF，逐项核对：

1. **MQTT topic 名称** — topic 字符串是否与官方一致
2. **topic 方向** — server_to_client / client_to_server / bidirectional
3. **ProtoBuf message 名** — message 类型名称是否与官方 .proto 一致
4. **QoS / 频率** — MQTT QoS 等级和消息发送频率
5. **发送方 / 接收方** — 裁判系统 / 自定义客户端 / 双向

## 核对状态表

| Message | Direction | Transport | Topic Status | Proto Status | Mapper Status | Notes |
|---------|-----------|-----------|--------------|--------------|---------------|-------|
| GameStatus | server_to_client | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 比赛状态消息 |
| GlobalUnitStatus | server_to_client | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 基地/前哨站血量、经济等全局状态 |
| RobotDynamicStatus | server_to_client | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 机器人血量、热量、等级、buff |
| RobotPosition | server_to_client | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 机器人坐标 |
| Event | server_to_client | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 比赛事件 |
| PenaltyInfo | server_to_client | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 判罚信息 |
| MapClickInfo | server_to_client | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 地图点击信息 |
| MapClickCmd | client_to_server | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 地图点击命令 |
| RobotPerformanceSelectionCommand | client_to_server | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 机器人性能选择命令 |
| DartCommand | client_to_server | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 飞镖命令 |
| SentryCtrlCommand | client_to_server | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 哨兵控制命令 |
| AirSupportCommand | client_to_server | mqtt | TODO_VERIFY | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 空中支援命令 |
| ProjectileExchangeCommand_UNVERIFIED | client_to_server | mqtt | UNVERIFIED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | ⚠️ 命令名、topic、字段均需核对，不得用于正式发送 |
| UDP_HEVC_VIDEO_STREAM | server_to_client | udp | NOT_IMPLEMENTED | NOT_IMPLEMENTED | NOT_IMPLEMENTED | 不属于 MQTT topic，需要 UDP 3334 / HEVC 接收与解码 |

### 状态说明

- **CONFIRMED** — 已对照官方协议确认，可安全使用
- **TODO_VERIFY** — 已知存在但尚未对照官方协议核对
- **UNVERIFIED** — 命令名或 topic 本身不确定，需要额外确认
- **NOT_IMPLEMENTED** — 功能未实现

## 硬性约束

1. **在 topicStatus 不是 CONFIRMED 前，不允许 OfficialMqttProtoAdapter 连接真实服务器**
2. **ProjectileExchangeCommand_UNVERIFIED 不能用于正式发送** — 命令名、topic、字段均未确认
3. **UDP_HEVC_VIDEO_STREAM 不是 MQTT 消息** — 需要独立的 UDP 3334 接收层

## 审计工作表

详细审计工作表见：[docs/official/worksheets/TOPIC_AUDIT_WORKSHEET.md](official/worksheets/TOPIC_AUDIT_WORKSHEET.md)

## 下一步

1. 获取 RoboMaster 2026 通信协议 V1.3.1 PDF
2. 逐项对照上表，将 topicStatus 更新为 CONFIRMED
3. 记录官方 ProtoBuf message 名和字段定义
4. 根据核对结果更新 topics.ts
