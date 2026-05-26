# v2.0 Minimal Client Runtime

> 最后更新：v2.0.0

## v2.0 做了什么

建立运行时数据源模式管理，支持三种模式切换：

1. **Mock 模式** — 使用 Mock 数据生成器
2. **DevOfficial 调试模式** — 使用 FakeMqttClient + DevJsonProtoCodec
3. **Official 锁定模式** — 真实连接锁定，不连接任何服务器

## 三种模式区别

| 模式 | 数据源 | 命令发送 | 网络连接 | 适用场景 |
|------|--------|----------|----------|----------|
| Mock | MockOfficialAdapter | 本地模拟日志 | 无 | UI 开发、演示 |
| DevOfficial | DevOfficialAdapter | FakeMqttClient publish | 无 | 协议链路调试 |
| Official Locked | MockOfficialAdapter | 本地模拟日志 | 无 | 占位，等待官方接入 |

## 为什么 Official 必须锁定

1. topics.ts 中的 topic 未经官方确认
2. 官方 .proto 文件未导入
3. ProtoBuf codec 未实现
4. officialMessageMapper 字段映射未实现
5. 当前不能连接官方系统

在以上条件全部满足之前，official 模式必须保持锁定。

## DevOfficial 如何验证 adapter

DevOfficial 模式使用 `devOfficialRuntime` 单例：

- `FakeMqttClient` — 本地 MQTT 模拟
- `DevJsonProtoCodec` — JSON 编解码
- `OfficialMqttProtoAdapter` — 适配器

通过 ProtocolDebugPanel 可以注入消息，验证：
- MQTT subscribe/publish 链路
- ProtoBuf encode/decode 流程
- officialMessageMapper 映射逻辑
- GameState 更新传播

## CommandDispatcher 在 dev_official 下的行为

当 runtime mode 为 dev_official 时：
- CommandDispatcher 使用 `fakeMqttClient.publish` 和 `DevJsonProtoCodec.encode`
- 命令经 mapping 后，payload 编码为 JSON，publish 到占位 topic
- FakeMqttClient 本地回环触发 adapter 更新 snapshot

当 runtime mode 为 mock 或 official_locked 时：
- CommandDispatcher 保持本地模拟行为
- 只记录日志，不发送

## 运行时安全锁

- `officialConnectionAllowed` 永远为 `false`
- official_locked 模式不连接真实服务器
- 切换模式时自动 disconnect 旧 adapter

## 当前仍不能用于比赛

- 真实 MQTT 未连接
- 真实 ProtoBuf 未实现
- 真实 UDP 图传未实现
- 官方 topic 未确认

## 后续版本计划

| 版本 | 任务 |
|------|------|
| v2.1 | 人工核对官方 topic，更新 topics.ts |
| v2.2 | 导入官方 .proto，生成 TypeScript 类型 |
| v2.3 | 实现真实 ProtoBuf codec / officialMessageMapper |
| v2.4 | 接入真实 MQTT client |
