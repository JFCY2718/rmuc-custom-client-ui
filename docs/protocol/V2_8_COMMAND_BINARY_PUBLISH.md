# v2.8 Command Binary Publish Coverage

> 最后更新：v2.8.0

## v2.8 做了什么

v2.8.0 将 C->S 指令链路从 CommandIntent -> OfficialCommandEnvelope -> dev payload normalize -> protobuf binary encode -> FakeMqttClient.publish 跑通。

### 具体交付

1. **devCommandPayloadNormalizer.ts** — 将 envelope payload 转为 dev proto compatible 对象
2. **commandDispatcher.ts 增强** — 使用 normalizer，拦截 ProjectileExchangeCommand
3. **CommandArea.tsx 增强** — official_locked 模式不发送
4. **ProtocolDebugPanel 增强** — 显示 publishedMessages 详情，增加 MapClickCmd 测试按钮
5. **verify-dev-command-binary-publish.mjs** — 端到端命令 publish 测试
6. **文档更新** — MAPPER_AUDIT_WORKSHEET、PROTOCOL_GAP_REGISTER、README

## 命令链路

```
CommandIntent
  → mapIntentToEnvelope (commandMapping.ts)
  → OfficialCommandEnvelope
  → devNormalizeCommandPayload (devCommandPayloadNormalizer.ts)
  → proto-compatible plain object
  → codec.encode (ProtobufJsDevCodec)
  → Uint8Array (protobuf binary)
  → FakeMqttClient.publish (topic, payload)
```

## 已覆盖的命令

| 命令 | Proto Message | Topic | 状态 |
|------|--------------|-------|------|
| MAP_CLICK | MapClickCmd | rmuc/map/click/cmd | DEV_PUBLISH_TESTED |
| PERFORMANCE_SELECT | RobotPerformanceSelectionCommand | rmuc/cmd/performance | DEV_PUBLISH_TESTED |
| DART_COMMAND | DartCommand | rmuc/cmd/dart | DEV_PUBLISH_TESTED |
| SENTRY_CONTROL | SentryCtrlCommand | rmuc/cmd/sentry | DEV_PUBLISH_TESTED |
| AIR_SUPPORT | AirSupportCommand | rmuc/cmd/airsupport | DEV_PUBLISH_TESTED |

## ProjectileExchangeCommand_UNVERIFIED 为什么仍然禁用

1. **消息名称未核对** — 此命令在 Communication Protocol V1.3.1 中未明确找到
2. **Topic 为 TODO_UNVERIFIED** — 占位符 topic，未确认
3. **Proto schema 未包含** — dev proto 中无此消息定义
4. **比赛安全** — 在确认前禁止 publish

## 为什么这仍不是官方真实发送

1. **dev proto 不是官方协议** — encode 的二进制数据官方服务器无法解析
2. **topic 为占位符** — 所有 topic 未经官方确认
3. **payload normalize 是 dev-only 推导** — 字段映射未经官方确认
4. **FakeMqttClient 不连接网络** — 只做本地回环

## 为什么 OfficialLocked 继续锁定

1. **dev proto 不是官方 .proto** — 无法实现真实 encode/decode
2. **MQTT topic 未确认** — 所有 topic 仍为占位符
3. **命令 payload 映射未经官方验证** — 字段可能不正确
4. **比赛安全** — 在协议层完全验证前，不允许连接真实服务器

## protocol:dev-command 如何验证

`npm run protocol:dev-command` 运行验证：

1. 使用 protobufjs 加载 dev proto
2. 对 5 个命令分别：
   - 构造 envelope payload
   - normalize 为 proto compatible 对象
   - encode 为 protobuf binary
   - publish 到 FakeMqttClient
3. 验证：
   - payload 是 Uint8Array/binary
   - topic 不为空
   - payload 长度 > 0
4. 验证 ProjectileExchangeCommand_UNVERIFIED 返回 null（被拦截）
5. 输出 PASS/FAIL 表

## 下一步：v2.9

v2.9 计划：

- 官方 topic / QoS / frequency 守卫
- 命令频率限制按官方协议调整
- 开始准备真实 official proto / topic 解锁条件
