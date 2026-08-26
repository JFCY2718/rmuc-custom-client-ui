# v5.1.0 Official Schema Alignment + Readiness UI Candidate

> 版本：v5.1.0
> 日期：2026-05-31
> 状态：已完成

## 版本目标

基于官方通信协议 PDF 中的 Protobuf message definitions，对齐项目内 official-candidate schema，建立 readiness UI 状态展示。

## 证据基础

| 证据 | 状态 | 说明 |
|------|------|------|
| topic rule | CONFIRMED_BY_OFFICIAL_DOC | topic 为对应指令名 |
| QoS / frequency | CONFIRMED_BY_OFFICIAL_DOC | 指令概览表给出 |
| UDP 3334 | CONFIRMED_BY_OFFICIAL_DOC | 官方文档确认 |
| HEVC | DOC_CONFIRMED_HEVC / LAB_UNVERIFIED | 官方文档确认，实验室未验证 |
| MQTT server | 192.168.12.1:3333 | 官方文档确认，实验室未验证 |
| 6001 | SOURCE_UNKNOWN | 不得作为官方端口 |
| official standalone .proto | NOT_FOUND | 只有 PDF message definitions |

## Schema Alignment 改动

1. **candidate proto 新增消息**（10 个）
   - KeyboardMouseControl、CustomControl、CustomByteBlock、AssemblyCommand
   - TechCoreMotionStateSync、CommonCommand、HeroDeployModeEventCommand
   - DeployModeStatusSync、RuneActivateCommand、RuneStatusSync

2. **normalizer 新增消息处理**（10 个）
   - 为新增消息添加 normalize 逻辑

3. **Schema Alignment Report**
   - 20 个消息对齐状态记录
   - 字段级别对齐记录

## Readiness UI 改动

1. **ConfigPanel 新增 v5.1 Schema Alignment 展示**
   - topic rule 状态
   - QoS / frequency 状态
   - MQTT server 状态
   - UDP video 状态
   - 6001 状态
   - canConnectOfficial / canUseInCompetition / canOpenNetworkSockets 状态

## 没有改动什么

- ❌ 不修改 topics.ts 为可联网真实 topic
- ❌ 不解锁 OfficialLocked
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不把 official-candidate proto 移动到 official proto
- ❌ 不默认启用 192.168.12.1:3333
- ❌ 不默认启用 UDP 3334
- ❌ 不使用 6001 作为官方端口

## 安全红线

**v5.1.0 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不默认监听 UDP 3334 或 6001
- ❌ 不默认连接 192.168.12.1:3333

## QC 命令

```bash
node scripts/official/verify-v5-1-schema-alignment.mjs
node scripts/official/verify-v5-1-readiness-ui.mjs
npm run build
```

## v5.2 入口条件

进入 v5.2 Manual MQTT + UDP Lab Candidate 前必须人工确认：

- [ ] 使用真实或官方模拟赛事引擎
- [ ] manual lab-only
- [ ] 不在比赛现场默认启用
- [ ] 有队内负责人确认
- [ ] 有回滚方式
- [ ] diagnostics export 可用

## 安全声明

**v5.1.0 明确：**

- ❌ 不是联网版本
- ❌ 不是比赛版本
- ❌ 不真实连接 MQTT
- ❌ 不真实打开 UDP
- ❌ 不真实解码 HEVC
- ❌ 不解锁 Official
