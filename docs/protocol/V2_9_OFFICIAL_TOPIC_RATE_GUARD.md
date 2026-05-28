# v2.9 Official Topic / QoS / Rate Guard

> 最后更新：v2.9.0

## v2.9 做了什么

v2.9 建立了官方 topic、QoS、频率、方向的守卫层。即使真实 topic 尚未完全确认，也让系统明确知道哪些消息可以 dev-only，哪些不允许 official publish/subscribe。

### 具体交付

1. **officialReadiness.ts** — Official 连接就绪状态评估器
2. **topicRegistry.ts** — Topic 注册表，标记 allowedInDev / allowedInOfficial
3. **ratePolicy.ts** — 命令频率策略（当前全部 TODO_VERIFY）
4. **commandDispatcher.ts 增强** — 使用 ratePolicy + topicRegistry 守卫
5. **CommandArea.tsx 增强** — 传递 mode 到 dispatcher
6. **ConfigPanel.tsx 增强** — 显示 Official Readiness 摘要
7. **verify-official-readiness.mjs** — Readiness 验证脚本
8. **文档更新** — PROTOCOL_GAP_REGISTER、README、TOPIC_AUDIT_WORKSHEET

## topicRegistry 的作用

```
TopicRegistryItem:
  name: 消息名称
  direction: server_to_client | client_to_server
  transport: mqtt | udp
  topic: "UNKNOWN" (未确认) 或占位 topic
  topicStatus: TODO_VERIFY | CONFIRMED | UNVERIFIED
  qos: 1 (默认)
  frequency: "TODO_VERIFY"
  allowedInDev: true/false
  allowedInOfficial: false (当前全部)
```

**关键规则：**
- topic 未确认 → topic = "UNKNOWN"，allowedInOfficial = false
- UNVERIFIED 消息 → allowedInDev = false
- 当前全部 topic 的 allowedInOfficial = false

## officialReadiness 的作用

```
OfficialReadinessReport:
  status: LOCKED | DEV_ONLY | PARTIAL_READY | READY_FOR_LAB_TEST
  canConnectOfficial: false (当前永远)
  canPublishCommands: false (当前永远)
  canSubscribeState: false (当前永远)
  blockingReasons: string[]
  warnings: string[]
```

**评估逻辑：**
- 任何 topic 不是 CONFIRMED → blockingReasons
- 任何 proto 不是 CONFIRMED → blockingReasons
- 任何 UNVERIFIED 消息 → blockingReasons
- mapper 未实现 → warnings

**当前结果：**
- status = LOCKED
- canConnectOfficial = false
- blockingReasons = 3 个

## ratePolicy 的作用

```
RatePolicyItem:
  name: 命令名称
  minIntervalMs: 300 (保守默认)
  source: "conservative default"
  status: "TODO_VERIFY"
```

**当前策略：**
- 所有命令使用 300ms 保守默认间隔
- 所有频率均为 TODO_VERIFY
- 不假装官方频率已确认

## 为什么当前仍然 LOCKED

1. **所有 topic 未确认** — PDF 未提供实际 MQTT topic 字符串
2. **所有 ProtoBuf 未确认** — 没有官方 .proto 文件
3. **所有 mapper 未实现** — 消息到 GameState 的映射未完成
4. **存在 UNVERIFIED 消息** — ProjectileExchangeCommand_UNVERIFIED

## 进入 READY_FOR_LAB_TEST 的条件

1. 所有 topic 从官方文档或抓包确认
2. 所有 ProtoBuf message 从官方 .proto 文件确认
3. 所有 mapper 实现并通过测试
4. 移除所有 UNVERIFIED 消息
5. 官方频率/ QoS 从官方文档确认

## 下一步：v3.0

v3.0 计划：Official Adapter Lab Gate

- 实现真实 MQTT 连接（需要 topic 确认）
- 实现真实 ProtoCodec（需要官方 .proto）
- 实现 officialMessageMapper（需要字段确认）
- OfficialLocked 解锁条件检查
