# READY_FOR_LAB_TEST Unlock Criteria

> v5.3.0 — 本文件定义 READY_FOR_LAB_TEST 的解锁条件。
>
> **READY_FOR_LAB_TEST 不是比赛可用。** 它表示协议栈已准备好进行实验室测试，
> 但仍需要手动开启、环境变量确认、rollback plan 准备。
>
> **⚠️ v5.3.0 仍不满足 READY_FOR_LAB_TEST。不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 解锁条件

以下 10 项必须全部满足，才能从 LOCKED 进入 READY_FOR_LAB_TEST：

| # | 条件 | 当前状态 | 说明 |
|---|------|----------|------|
| 1 | topicStatus 全部 CONFIRMED 或测试范围内 CONFIRMED | ❌ UNKNOWN | 所有 topic 为 UNKNOWN |
| 2 | QoS / frequency / direction 已确认 | ❌ TODO_VERIFY | PDF 未提供 QoS 和频率 |
| 3 | official proto 或 official-candidate schema 风险已记录 | ✅ 已记录 | official-candidate 不是官方 .proto |
| 4 | official candidate codec 通过 | ✅ 通过 | v4.3 22 消息 encode/decode |
| 5 | official candidate mapper 通过 | ✅ 通过 | v4.3 19 消息 100% 覆盖 |
| 6 | OfficialReadiness 不再 LOCKED 的条件明确 | ✅ 已明确 | 本文件定义 |
| 7 | OfficialLabGate 手动开启 | ❌ 未开启 | 默认 enabled=false |
| 8 | RMUC_ALLOW_LAB_NETWORK token 明确 | ✅ 已明确 | `I_UNDERSTAND_THIS_IS_LAB_ONLY` |
| 9 | rollback plan 已准备 | ✅ 已准备 | docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md |
| 10 | diagnostics export 可用 | ✅ 可用 | DiagnosticsPanel export 功能 |

## 当前 v5.0.0 仍不满足

- 条件 1 ❌：所有 topic 为 DOC_CONFIRMED_BUT_NOT_LAB_VERIFIED，无法确认
- 条件 2 ❌：QoS 和频率未确认
- 条件 7 ❌：Lab Gate 默认未开启

## 还缺哪些证据

1. **官方 topic 字符串** — 来自官方 .proto 文件、官方文档、或官方确认
2. **QoS 级别** — 每条消息的 QoS 0/1/2
3. **消息频率** — 发送频率限制
4. **通信方向确认** — PDF 已确认，但需要交叉验证
5. **broker transport** — MQTT TCP / WebSocket / both

## READY_FOR_LAB_TEST 不是比赛可用

即使进入 READY_FOR_LAB_TEST：

1. **仍需手动开启** — OfficialLabGate 需要手动 enabled=true
2. **仍需环境变量** — RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
3. **仍需 rollback plan** — 出问题时能快速回滚
4. **仍不能自动连接** — 所有网络操作仍需手动触发
5. **仍不是比赛认证** — 需要官方最终确认

## 从 READY_FOR_LAB_TEST 到比赛可用

还需要：

1. 官方 .proto 文件确认
2. 官方 topic 字符串确认
3. 官方 QoS / frequency 确认
4. 真实 MQTT 连接测试
5. 真实 UDP/HEVC 测试
6. 官方最终认证
