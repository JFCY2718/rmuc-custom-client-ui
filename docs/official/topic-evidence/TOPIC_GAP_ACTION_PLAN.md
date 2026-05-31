# Topic Gap Action Plan

> v5.0.1 — 当前 topic 缺口分析与行动计划
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 当前缺口

**所有 MQTT topic 字符串未确认。** PDF V1.3.1 未提供实际 topic 字符串。

## 需要向官方资料确认的项目

| # | 项目 | 优先级 | 当前状态 | 说明 |
|---|------|--------|----------|------|
| 1 | topic 命名规则 | P0 | UNKNOWN | 不知道官方使用什么格式（如 `referee/game_status` 或 `rmuc/game/status`） |
| 2 | topic 字符串 | P0 | UNKNOWN | 每条消息的完整 topic 路径 |
| 3 | QoS 级别 | P1 | TODO_VERIFY | 0, 1, 或 2 |
| 4 | 消息频率 | P1 | TODO_VERIFY | 发送频率限制 |
| 5 | 发送方 (Sender) | P1 | TODO_VERIFY | server / client / referee |
| 6 | 接收方 (Receiver) | P1 | TODO_VERIFY | server / client / all |
| 7 | broker transport | P1 | TODO_VERIFY | MQTT TCP / WebSocket / both |
| 8 | MQTT TCP 端口 | P1 | TODO_VERIFY | 默认 1883 或自定义 |
| 9 | WebSocket 支持 | P2 | TODO_VERIFY | 浏览器是否可用 |

## 人工补充 topic 的步骤

1. **获取官方资料** — 官方 .proto 文件、官方文档、或官方确认
2. **提取 topic 字符串** — 从官方资料中找到每条消息的 topic
3. **记录证据** — 在 `OFFICIAL_TOPIC_EVIDENCE_REGISTER.md` 中登记：
   - Evidence Type（来源类型）
   - Evidence Source（来源文档）
   - Source Version（版本号）
   - Source Section/Page（章节或页码）
4. **交叉验证** — 至少两个独立来源确认
5. **标记 CONFIRMED** — 人工审核后标记为 CONFIRMED
6. **更新 topics.ts** — 只有 CONFIRMED 的 topic 才能写入
7. **更新 topicRegistry** — 同步更新 evidenceStatus
8. **更新 readiness** — 重新评估解锁条件

## 更新 topics.ts 的前置条件

1. topic 字符串已 CONFIRMED（Evidence Status = CONFIRMED）
2. 有明确的 Evidence Source 和 Source Section/Page
3. Can Update topics.ts? = YES
4. 人工审核通过
5. 至少一个独立来源确认

## 更新 readiness 的前置条件

1. 所有测试范围内的 topic 已 CONFIRMED
2. QoS / frequency / direction 已确认
3. official-candidate codec 和 mapper 通过
4. Lab Gate 手动开启
5. Rollback plan 已准备
6. Diagnostics export 可用

## 仍然不能用于比赛

1. **所有 topic 为 UNKNOWN** — 不能连接官方 MQTT broker
2. **没有官方 topic 字符串** — topics.ts 不能更新
3. **QoS / frequency 未确认** — 不能正确配置 MQTT 客户端
4. **canConnectOfficial = false** — OfficialLocked 继续锁定
5. **不能连接真实服务器** — 不知道订阅哪个 topic
