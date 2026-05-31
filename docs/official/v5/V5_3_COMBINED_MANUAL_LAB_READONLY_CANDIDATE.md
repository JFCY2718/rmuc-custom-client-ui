# v5.3.0 Combined Manual Lab Dry-Run + Controlled Read-Only Candidate

> 版本：v5.3.0
> 日期：2026-05-31
> 状态：已完成

## 版本目标

合并 dry-run UX polish、controlled read-only candidate、safety guard hardening。

## 版本范围

- ✅ dry-run UX polish
- ✅ checklist preview
- ✅ session manifest preview
- ✅ diagnostics preview
- ✅ controlled MQTT read-only candidate
- ✅ controlled UDP 3334 receive-only candidate
- ✅ safety guard hardening
- ❌ 不真实连接 MQTT
- ❌ 不真实打开 UDP
- ❌ 不真实解码 HEVC
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不让 READY_FOR_LAB_TEST 通过
- ❌ 不比赛可用

## 官方证据基础

| 证据 | 状态 | 说明 |
|------|------|------|
| MQTT server | CONFIRMED_BY_OFFICIAL_DOC | 192.168.12.1 |
| MQTT port | CONFIRMED_BY_OFFICIAL_DOC | 3333 |
| topic rule | CONFIRMED_BY_OFFICIAL_DOC | topic = instruction name |
| QoS | CONFIRMED_BY_OFFICIAL_DOC | 指令概览表给出 |
| frequency | CONFIRMED_BY_OFFICIAL_DOC | 指令概览表给出 |
| broker transport | DOC_EXAMPLE_CONFIRMED | 示例代码使用 TCP MQTT |
| UDP video port | CONFIRMED_BY_OFFICIAL_DOC | 3334 |
| HEVC | DOC_CONFIRMED | doc-confirmed, lab-unverified |
| 6001 | SOURCE_UNKNOWN | 不得作为官方端口 |
| official standalone .proto | NOT_FOUND | 只有 PDF message definitions |
| real MQTT / UDP / HEVC | LAB_UNVERIFIED | 需要实验室验证 |

## 授权要求

进入真实 manual lab 前必须由用户明确提供以下授权语句：

> 我确认当前处于授权实验室环境，可以进行 manual lab-only MQTT/UDP receive 测试。允许在人工触发、dry-run 预检查通过、网络门禁开启的前提下，进行一次受控的 MQTT 只读订阅和 UDP 3334 receive-only 测试。不得 publish 控制指令，不得启用 HEVC 解码，不得用于比赛。

## 安全声明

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
