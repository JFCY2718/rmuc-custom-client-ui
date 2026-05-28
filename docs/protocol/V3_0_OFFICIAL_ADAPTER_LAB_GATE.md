# v3.0 Official Adapter Lab Gate

> 最后更新：v3.0.0

## v3.0 做了什么

v3.0 建立了 Official Adapter 的实验室接入门禁结构。此版本仍不连接真实官方服务器，但把"未来如何安全启用 Official lab test"所需的配置、检查、dry-run、日志和解锁条件建立起来。

### 具体交付

1. **officialLabGate.ts** — Official Lab Gate 状态和评估逻辑
2. **dryRunMqttClient.ts** — DryRun MQTT 客户端，不触网
3. **createOfficialAdapterFactory.ts** — Official adapter 工厂
4. **ConfigPanel.tsx 增强** — 添加 Official Lab Gate 区域
5. **verify-official-lab-gate.mjs** — Lab Gate 验证脚本
6. **文档更新** — PROTOCOL_GAP_REGISTER、README

## Official Lab Gate 是什么

Official Lab Gate 是控制 Official adapter 启用条件的门禁系统。

```
OfficialLabGateState:
  enabled: false (默认)
  acknowledgedRisks: false (默认)
  configReviewed: false (默认)
  readinessPassed: false (默认)
  dryRunOnly: true (默认)
  reason: "默认未启用 Official Lab Gate"
```

**评估逻辑：**
- 如果 enabled=false → 阻断
- 如果 acknowledgedRisks=false → 阻断
- 如果 configReviewed=false → 阻断
- 如果 readiness.canConnectOfficial=false → 阻断
- 如果 dryRunOnly=true → 只允许 dry-run 模式

**当前结果：**
- 默认 gate 阻断（enabled=false）
- 即使启用，readiness 也会阻断（canConnectOfficial=false）

## DryRunMqttClient 与 FakeMqttClient 区别

| 特性 | DryRunMqttClient | FakeMqttClient |
|------|------------------|----------------|
| 用途 | Official 配置演练 | DevOfficial 注入 |
| 网络 | 不触网 | 不触网 |
| 日志 | 记录操作日志 | 记录 published messages |
| payload | 不存储 | 存储并可回放 |
| 使用场景 | Official lab dry-run | 开发调试 |

**DryRunMqttClient 特点：**
- connect/disconnect/publish/subscribe 只记录日志
- 提供 getLogs() / clearLogs()
- 用于 Official 配置演练，不用于开发调试

## 为什么仍不连接真实服务器

1. **真实 MQTT client 尚未实现** — 没有接入 mqtt.js 或其他 npm 包
2. **topic 未确认** — 所有 topic 为 UNKNOWN
3. **proto 未确认** — 没有官方 .proto 文件
4. **readiness 未通过** — canConnectOfficial=false

## READY_FOR_LAB_TEST 需要满足什么

1. 所有 topic 从官方文档或抓包确认
2. 所有 ProtoBuf message 从官方 .proto 文件确认
3. 所有 mapper 实现并通过测试
4. 移除所有 UNVERIFIED 消息
5. 官方频率/ QoS 从官方文档确认
6. 用户显式启用 Official Lab Gate
7. 用户确认风险并审查配置

## 下一步：v3.1

v3.1 计划：真实 MQTT client 依赖评估与可选接入，但仍只能 lab mode

- 评估 mqtt.js 依赖和打包影响
- 实现 RealMqttClient（需要 topic 确认）
- 实现 RealProtoCodec（需要官方 .proto）
- Official Lab Gate 真实连接模式（需要所有条件满足）
