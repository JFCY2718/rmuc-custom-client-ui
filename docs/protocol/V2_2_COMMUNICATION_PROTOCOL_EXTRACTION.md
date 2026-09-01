# v2.2.0 Communication Protocol Extraction

**版本：** v2.2.0  
**日期：** 2026-05-28  
**状态：** 已完成协议文档抽取，Official 真实连接仍锁定

---

## 概述

v2.2.0 从 RoboMaster 2026 通信协议 V1.3.1 PDF 中抽取了自定义客户端通信协议的关键信息，并更新了相关审计工作表和状态文件。

**核心成果：**
- 确认了 18 个 ProtoBuf message 的存在（Section 2.2.1 至 2.2.18）
- 抽取了 ID 编码规范（机器人 ID、选择器 ID）
- 抽取了 C# MQTT 客户端示例代码
- 抽取了 CRC 校验算法（用于串口协议）
- 确认了 UDP HEVC 视频流协议（端口 3334，非 6001，此前误写已订正）

**关键限制：**
- **MQTT Topic 字符串未明确**：PDF 未提供实际 topic 名称
- **ProtoBuf 字段不完整**：仅有文本描述，缺少完整 .proto 文件
- **QoS/频率未明确**：PDF 未指定 MQTT QoS 级别和消息频率
- **Mapper 未实现**：ProtoBuf message 到 GameState 的映射函数尚未实现

---

## 已抽取内容

### 1. ProtoBuf Message 清单（18 个）

**Server → Client (13 个):**
1. GameStatus (2.2.1) - 比赛状态
2. GlobalUnitStatus (2.2.2) - 全局单位状态
3. GlobalLogisticsStatus (2.2.3) - 全局后勤状态
4. GlobalSpecialMechanism (2.2.4) - 全局特殊机关状态
5. Event (2.2.5) - 事件通知
6. RobotInjuryStat (2.2.6) - 机器人伤害统计
7. RobotRespawnStatus (2.2.7) - 机器人复活状态
8. RobotStaticStatus (2.2.8) - 机器人静态配置
9. RobotDynamicStatus (2.2.9) - 机器人动态状态
10. RobotModuleStatus (2.2.10) - 机器人模块状态
11. RobotPosition (2.2.11) - 机器人位置
12. PenaltyInfo (2.2.12) - 判罚信息
13. MapClickInfo (2.2.13) - 地图点击信息

**Client → Server (5 个):**
14. MapClickCmd (2.2.14) - 地图点击命令
15. RobotPerformanceSelectionCommand (2.2.15) - 机器人性能选择
16. DartCommand (2.2.16) - 飞镖命令
17. SentryCtrlCommand (2.2.17) - 哨兵控制命令
18. AirSupportCommand (2.2.18) - 空中支援命令

### 2. ID 编码规范（Appendix A）

**机器人 ID 编码：**
- 红方：1-7（英雄、工程、步兵 1-3、空中、哨兵）
- 蓝方：101-107（对应红方编号 +100）

**选择器 ID 编码：**
- 用于命令消息中指定目标机器人或机关

### 3. C# MQTT 客户端示例（Section 3）

- 使用 MQTTnet 库
- 展示了连接、订阅、发布的基本流程
- **未显示实际 topic 字符串**

### 4. UDP HEVC 视频流（Section 2）

- 端口：3334（非 6001，此前误写已订正；V2.0.0 PDF 正文再次确认）
- 编码：HEVC (H.265)
- 方向：Server → Client
- **不属于 MQTT/ProtoBuf 协议**

### 5. CRC 校验算法（Appendix B）

- CRC8 和 CRC16 算法
- 用于串口裁判系统协议（非 MQTT）

---

## 仍未确认的内容

### 1. MQTT Topic 字符串

PDF **未明确提供** MQTT topic 名称。当前所有 topic 保持 `UNKNOWN` 状态。

**可能获取途径：**
- 官方技术支持渠道
- 官方示例代码（如果包含完整 topic）
- 网络抓包分析（需要真实官方服务器环境）

### 2. ProtoBuf 完整字段定义

PDF 仅提供文本描述，缺少：
- 字段类型（int32, string, repeated, etc.）
- 字段编号（ProtoBuf field number）
- 嵌套消息结构
- 枚举定义

**需要：** 官方 `.proto` 文件

### 3. MQTT QoS 和消息频率

PDF 未指定：
- 每条消息的 QoS 级别（0, 1, 2）
- 消息发送频率（Hz）
- 消息优先级

### 4. Mapper 实现

ProtoBuf message 到 GameState 的映射函数尚未实现，需要：
- 完整字段定义
- GameState 结构扩展（部分消息需要新字段）
- 字段类型转换逻辑
- 枚举值映射

---

## 已更新文件

### 文档文件
1. `docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md` - 新建抽取文档
2. `docs/official/assets/OFFICIAL_ASSET_INVENTORY.md` - 更新资产清单
3. `docs/official/worksheets/TOPIC_AUDIT_WORKSHEET.md` - 更新 topic 审计表
4. `docs/official/worksheets/PROTO_MESSAGE_AUDIT_WORKSHEET.md` - 更新 ProtoBuf 审计表
5. `docs/official/worksheets/MAPPER_AUDIT_WORKSHEET.md` - 更新 mapper 审计表

### 代码文件
6. `src/protocol/official/officialProtocolStatus.ts` - 更新协议状态（新增 8 个消息，更新 notes）

### 未修改文件
- `src/protocol/topics.ts` - topic 常量保持占位（PDF 未提供实际 topic）
- `src/protocol/official/officialMessageMapper.ts` - mapper 函数未实现（需要完整字段定义）

---

## 为什么 Official 真实连接仍锁定

尽管 v2.2.0 确认了 18 个 ProtoBuf message 的存在，但以下关键信息仍缺失：

1. **MQTT Topic 字符串未知** - 无法订阅/发布到正确的 topic
2. **ProtoBuf 字段不完整** - 无法正确序列化/反序列化消息
3. **Mapper 未实现** - 无法将 ProtoBuf 消息映射到 GameState
4. **QoS/频率未知** - 无法保证消息可靠性和性能

**结论：** 当前仍无法连接真实官方服务器进行比赛。Official 连接保持锁定状态。

---

## 下一步：v2.3+

### v2.3 目标：ProtoBuf 字段完整核对

**方案 A：获取官方 .proto 文件**
- 通过官方渠道获取完整 `.proto` 文件
- 导入到 `src/protocol/protobuf/official/`
- 使用 protobuf.js 或 protoc 生成 TypeScript 类型

**方案 B：手动构建 .proto 文件**
- 根据 PDF 文本描述手动编写 `.proto` 文件
- 需要推测字段类型和编号
- 风险：可能与官方不一致

**方案 C：网络抓包分析**
- 在真实官方服务器环境下抓包
- 使用 Wireshark 分析 MQTT payload
- 反向工程 ProtoBuf 消息结构
- 风险：需要官方服务器访问权限

### v2.4 目标：Mapper 实现

- 实现 18 个 ProtoBuf message 到 GameState 的映射函数
- 扩展 GameState 结构（如需要）
- 编写单元测试验证映射正确性

### v2.5 目标：Topic 确认

- 通过官方渠道或抓包确认 MQTT topic 字符串
- 更新 `src/protocol/topics.ts`
- 更新 topic 审计表状态为 CONFIRMED

### v2.6 目标：Official 连接解锁

- 所有关键信息确认后，解锁 Official 真实连接
- 在真实官方服务器上测试
- 验证消息收发正确性

---

## 参考文档

- [COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md](../official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md) - 抽取内容详细清单
- [TOPIC_AUDIT_WORKSHEET.md](../official/worksheets/TOPIC_AUDIT_WORKSHEET.md) - Topic 审计工作表
- [PROTO_MESSAGE_AUDIT_WORKSHEET.md](../official/worksheets/PROTO_MESSAGE_AUDIT_WORKSHEET.md) - ProtoBuf 审计工作表
- [MAPPER_AUDIT_WORKSHEET.md](../official/worksheets/MAPPER_AUDIT_WORKSHEET.md) - Mapper 审计工作表
- [officialProtocolStatus.ts](../../src/protocol/official/officialProtocolStatus.ts) - 协议状态代码

---

## 总结

v2.2.0 成功从官方 PDF 中抽取了自定义客户端协议的关键信息，确认了 18 个 ProtoBuf message 的存在，并建立了完整的审计工作表体系。

然而，由于 MQTT topic 字符串、ProtoBuf 完整字段定义、QoS/频率等关键信息仍缺失，**Official 真实连接仍保持锁定状态，不能用于正式比赛**。

下一步需要获取官方 `.proto` 文件或通过其他途径补全缺失信息，才能逐步解锁 Official 连接功能。
