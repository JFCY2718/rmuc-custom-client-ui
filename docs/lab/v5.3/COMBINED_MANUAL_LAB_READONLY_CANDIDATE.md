# v5.3.0 Combined Manual Lab Dry-Run + Controlled Read-Only Candidate

> v5.3.0 — Combined Manual Lab Dry-Run + Controlled Read-Only Candidate
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 1. 本版本范围

- ✅ 本版本合并 dry-run UX polish、controlled read-only candidate、safety guard hardening
- ❌ 本版本不是自动联网版
- ❌ 本版本不是比赛版
- ❌ Claude Code 执行本版本时不得真实连接 MQTT
- ❌ Claude Code 执行本版本时不得真实打开 UDP
- ❌ Claude Code 执行本版本时不得真实 HEVC 解码
- ❌ 本版本只准备未来人工授权后可用的受控只读测试候选
- ❌ READY_FOR_LAB_TEST 仍不能通过
- ❌ canConnectOfficial 仍 false
- ❌ canOpenNetworkSockets 仍 false
- ❌ canUseInCompetition 仍 false

## 2. 合并内容

本版本合并：

- Lab Dry-Run UX Polish
- Authorization checklist preview
- Session manifest preview
- Diagnostics preview
- Controlled MQTT read-only candidate
- Controlled UDP 3334 receive-only candidate
- No-publish safety guard
- No-HEVC safety guard
- No-competition safety guard
- v5.3 QC scripts

## 3. 官方证据基础

| 证据 | 状态 | 说明 |
|------|------|------|
| MQTT server | CONFIRMED_BY_OFFICIAL_DOC | 192.168.12.1 |
| MQTT port | CONFIRMED_BY_OFFICIAL_DOC | 3333 |
| topic rule | CONFIRMED_BY_OFFICIAL_DOC | topic = instruction name |
| QoS | CONFIRMED_BY_OFFICIAL_DOC | 指令概览表给出 |
| frequency | CONFIRMED_BY_OFFICIAL_DOC | 指令概览表给出 |
| broker transport | DOC_EXAMPLE_CONFIRMED | 示例代码使用 TCP MQTT |
| client IP | CONFIRMED_BY_OFFICIAL_DOC | 192.168.12.2 |
| UDP video port | CONFIRMED_BY_OFFICIAL_DOC | 3334 |
| HEVC | DOC_CONFIRMED | doc-confirmed, lab-unverified |
| 6001 | SOURCE_UNKNOWN | 不得作为官方端口 |
| official standalone .proto | NOT_FOUND | 只有 PDF message definitions |
| real MQTT connect | LAB_UNVERIFIED | 需要实验室验证 |
| real subscribe/publish | LAB_UNVERIFIED | 需要实验室验证 |
| real UDP receive | LAB_UNVERIFIED | 需要实验室验证 |
| real HEVC decode | LAB_UNVERIFIED | 需要实验室验证 |
| competition usable | NOT_CONFIRMED | 不得用于比赛 |

## 4. 授权要求

进入真实 manual lab 前必须由用户明确提供以下授权语句：

> 我确认当前处于授权实验室环境，可以进行 manual lab-only MQTT/UDP receive 测试。允许在人工触发、dry-run 预检查通过、网络门禁开启的前提下，进行一次受控的 MQTT 只读订阅和 UDP 3334 receive-only 测试。不得 publish 控制指令，不得启用 HEVC 解码，不得用于比赛。

说明：

- 没有这句话，不允许真实测试
- 有这句话，也只能未来手动触发，不允许默认启动
- 本版本开发过程中不得执行真实测试

## 5. 允许准备但不允许自动执行的能力

允许准备：

- dry-run preflight
- read-only MQTT subscribe candidate code path
- UDP 3334 receive-only candidate code path
- packet header parse model
- diagnostics export
- session manifest
- rollback checklist
- lab token validation model

不允许自动执行：

- connect
- subscribe
- publish
- UDP bind
- HEVC decode
- competition mode

## 6. v5.4 入口条件

进入 v5.4 前必须：

- v5.3 通过所有 QC
- 用户人工授权真实实验室环境
- 受控 MQTT 只读 subscribe 至少一次成功，或记录失败 diagnostics
- 受控 UDP 3334 receive-only 至少一次成功，或记录失败 diagnostics
- 无 publish
- 无 HEVC decode
- 无比赛使用

## 7. 安全声明

**v5.3.0 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不默认监听 UDP 3334 或 6001
- ❌ 不默认连接 192.168.12.1:3333
- ❌ 不做真实 HEVC 解码
- ❌ 不允许 publish
- ❌ 不允许 READY_FOR_LAB_TEST 通过
- ❌ 不允许 competition-ready 表述
