# Topic Confirmation Patch v5.0.0

> v5.0.0 — Official Topic / Proto Evidence Patch
>
> **⚠️ v5.0.2 correction note: v5.0.0 对 topic/QoS/frequency/UDP port 判断已被纠正。**
> **详见：[V5_0_2_EVIDENCE_CORRECTION_PATCH.md](../v5/V5_0_2_EVIDENCE_CORRECTION_PATCH.md)**
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 1. 证据来源

| 来源 | 版本 | 文件 | 状态 |
|------|------|------|------|
| RoboMaster 2026 通信协议 | V1.3.1 | `docs/official/assets/pdfs/RM2026_Communication_Protocol_V1.3.1.pdf` | 已获取，部分核对 |
| 协议抽取文档 | V1.3.1 | `docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md` | 已完成 |
| ProtoBuf 字段审计 | V1.3.1 | `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` | 已完成 |

## 2. 官方文档证据摘录

### 2.1 MQTT 通信

从 PDF Section 2.1 和 Section 3 可知：

- 自定义客户端使用 **MQTT 协议** 通信
- 使用 **Protocol Buffers v3** 序列化
- 通信方向：Server↔Client（双向）
- 示例代码使用 MQTTnet 库（C#）

### 2.2 Topic 字符串

**v5.0.2 纠正：topic 为对应的指令名。**

从通信协议 V1.3.1 自定义客户端协议可知：
- topic 为对应的指令名（如 GameStatus、RobotDynamicStatus、KeyboardMouseControl 等）
- 指令概览表已给出指令名列表

**v5.0.2 结论：topic rule = CONFIRMED_BY_OFFICIAL_DOC，topic values = DERIVED_FROM_INSTRUCTION_NAMES。**

### 2.3 ProtoBuf 消息

从 PDF Section 2.2 确认了 36 个 ProtoBuf message 的存在：
- Server→Client：22 个消息
- Client→Server：12 个消息
- 特殊：2 个（弹药兑换 UNVERIFIED，UDP 视频流 NOT_PROTOBUF）

### 2.4 UDP 视频流

**v5.0.2 纠正：UDP 端口为 3334，不是 6001。**

从通信协议 V1.3.1 自定义客户端协议可知：
- UDP 端口：**3334**（CONFIRMED_BY_OFFICIAL_DOC）
- 编码：**HEVC (H.265)**
- 传输：原始 UDP，非 MQTT
- 包头：8 bytes（帧编号、当前帧内分片序号、当前帧总字节数）

**v5.0.2 结论：6001 = SOURCE_UNKNOWN，不得作为官方端口。**

### 2.5 QoS / Frequency

**v5.0.2 纠正：指令概览表已给出最高 QoS 等级和频率。**

从通信协议 V1.3.1 指令概览表可知：
- 每条指令的最高 QoS 等级
- 每条指令的频率

**v5.0.2 结论：QoS / frequency = CONFIRMED_BY_OFFICIAL_DOC。**

## 3. Topic 确认状态

### 3.1 Server→Client Topics

| Message | Topic Status | 说明 |
|---------|--------------|------|
| GameStatus | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| GlobalUnitStatus | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| GlobalLogisticsStatus | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| GlobalSpecialMechanism | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| Event | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RobotInjuryStat | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RobotRespawnStatus | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RobotStaticStatus | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RobotDynamicStatus | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RobotModuleStatus | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RobotPosition | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| Buff | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| PenaltyInfo | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RobotPathPlanInfo | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RadarInfoToClient | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| TechCoreMotionStateSync | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RobotPerformanceSelectionSync | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| DeployModeStatusSync | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RuneStatusSync | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| SentryStatusSync | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| DartSelectTargetStatusSync | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| SentryCtrlResult | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| AirSupportStatusSync | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |

### 3.2 Client→Server Topics

| Message | Topic Status | 说明 |
|---------|--------------|------|
| KeyboardMouseControl | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| CustomControl | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| MapClickInfo | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| MapClickCmd | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| CustomByteBlock | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| AssemblyCommand | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RobotPerformanceSelectionCommand | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| CommonCommand | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| HeroDeployModeEventCommand | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| RuneActivateCommand | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| DartCommand | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| SentryCtrlCommand | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |
| AirSupportCommand | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认消息存在，但 topic 字符串未知 |

### 3.3 特殊 Items

| Item | Topic Status | 说明 |
|------|--------------|------|
| ProjectileExchangeCommand_UNVERIFIED | TODO_VERIFY | 无官方来源，不得用于正式发送 |
| UDP_HEVC_VIDEO_STREAM | DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED | PDF 确认存在，端口 6001，但未实测 |

## 4. 对现有 topics.ts 的影响

**本版本不直接修改 topics.ts 为真实可联网 topic。**

原因：
1. PDF 未提供实际 topic 字符串
2. 无法从 PDF 推导出真实 topic
3. 需要官方明确确认或实际抓包验证

**本版本只建立 candidate evidence patch。**

## 5. 仍阻塞的内容

| 阻塞项 | 状态 | 说明 |
|--------|------|------|
| 官方原始 .proto 文件 | ❌ 未获取 | 只有 PDF 中的文本定义 |
| 实际赛事引擎联调确认 | ❌ 未进行 | 需要连接真实服务器 |
| 实验室 MQTT subscribe/publish 验证 | ❌ 未进行 | 需要真实 MQTT broker |
| UDP 6001 HEVC 实测验证 | ❌ 未进行 | 需要真实视频流 |
| MQTT Topic 字符串确认 | ❌ 未知 | PDF 未提供 |
| QoS 级别确认 | ❌ 未知 | PDF 未提供 |
| 消息频率确认 | ❌ 未知 | PDF 未提供 |

## 6. 安全声明

**v5.0.0 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不把 UNKNOWN topic 当作官方 topic
- ❌ 不把 PDF 派生 schema 当作官方 .proto

## 7. 下一步

进入 v5.1 的前提条件：

1. 官方 topic 字符串确认（来自官方文档、官方确认、或实际抓包）
2. 官方 .proto 文件获取（或官方确认 PDF 派生 schema 可用）
3. QoS / frequency 确认
4. 人工审核并确认所有 TODO_VERIFY 项
