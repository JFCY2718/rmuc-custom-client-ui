# Official Topic Confirmation Notes

> v5.0.0 — 当前 topic 确认状态说明
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**
>
> 相关文档：
> - [Topic Evidence Register](../topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md)
> - [Topic Gap Action Plan](../topic-evidence/TOPIC_GAP_ACTION_PLAN.md)
> - [Topic Confirmation Patch v5.0](../topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md)
> - [READY_FOR_LAB_TEST Criteria](READY_FOR_LAB_TEST_CRITERIA.md)

## 当前 topic 未完全确认

**所有 MQTT topic 当前为 UNKNOWN。** RoboMaster 2026 通信协议 V1.3.1 PDF 未提供实际 MQTT topic 字符串。

**不能把 message name 直接当 topic。** topics.ts 暂不更新，直到有明确官方 topic 字符串。

## PDF 提供了什么

PDF V1.3.1 提供了：

1. **36 个 ProtoBuf message 定义**（Section 2.2.1 - 2.2.36）— 字段名、类型、编号、枚举值
2. **通信方向** — Server-to-Client (22) 和 Client-to-Server (12)，部分双向
3. **C# MQTT 示例代码**（Section 3）— 展示了 MQTT 连接模式，但**未暴露 topic 字符串**
4. **UDP HEVC 视频流**（Section 2）— port 3334（非 6001，此前误写已订正；V2.0.0 PDF 正文再次确认），raw HEVC，不是 MQTT

## PDF 未提供什么

1. **MQTT topic 字符串** — 未明确给出任何 topic
2. **MQTT QoS 级别** — 未指定
3. **消息频率** — 未指定
4. **topic 命名规则** — 未给出

## 不能转成 src/protocol/topics.ts 的原因

1. **没有官方 topic 字符串** — PDF 只给了 message name，没有 topic
2. **message name ≠ MQTT topic** — 不能假设 topic 和 message name 相同
3. **dev placeholder topics 是推测** — `rmuc/game/status` 等是开发用占位符
4. **官方可能使用不同命名规则** — 如 `referee/game_status` 或完全不同的格式

## 解锁 Official 之前 topic 必须满足的条件

1. **获取官方 topic 字符串** — 来自官方 .proto 文件、官方文档、或官方确认
2. **确认 QoS 级别** — 0, 1, 或 2
3. **确认消息频率** — 发送频率限制
4. **确认通信方向** — S->C, C->S, 或 bidirectional
5. **交叉验证** — 至少两个独立来源确认
6. **人工审核** — 逐项确认后标记为 CONFIRMED

## 当前状态

| 条件 | 状态 |
|------|------|
| 官方 topic 字符串 | ❌ 未获取 |
| QoS 级别 | ❌ 未确认 |
| 消息频率 | ❌ 未确认 |
| 通信方向 | ✅ PDF 已确认 |
| 交叉验证 | ❌ 未完成 |
| 人工审核 | ❌ 未完成 |

## v5.0.0 证据补丁状态

v5.0.0 建立了 Topic Confirmation Patch，将 topic 状态从纯 UNKNOWN 升级为更细粒度：

- **DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED** — PDF 确认消息存在，但 topic 字符串未知（35 个）
- **TODO_VERIFY** — 无官方来源（1 个：ProjectileExchangeCommand_UNVERIFIED）

**结论：当前不能解锁 Official。** 所有 topic 保持 DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED 或 TODO_VERIFY。

## 仍阻塞的内容

1. **MQTT Topic 字符串** — PDF 未提供
2. **QoS 级别** — PDF 未提供
3. **消息频率** — PDF 未提供
4. **broker transport** — TCP / WebSocket 未确认

## v5.0.0 安全声明

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不解锁 OfficialLocked
