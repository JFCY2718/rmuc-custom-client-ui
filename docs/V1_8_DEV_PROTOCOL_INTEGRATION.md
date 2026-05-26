# v1.8 Dev Protocol Integration Sprint

> 最后更新：v1.8.0

## v1.8 做了什么

一次性完成开发调试用协议集成：

1. **FakeMqttClient** — 本地 MQTT 模拟客户端
2. **DevJsonProtoCodec** — JSON 编解码替代真实 ProtoBuf
3. **ProtocolDebugPanel** — 协议调试 UI 面板
4. **CommandDispatcher publish 支持** — 本地 publish 模拟能力
5. **DevOfficialAdapter 工厂** — 一键创建调试适配器

## FakeMqttClient

- 实现 `MqttClientLike` 接口
- 不连接任何网络
- `publish()` 记录消息并触发本地订阅者回环
- `injectMessage()` 手动注入模拟服务端推送
- `getPublishedMessages()` 查看已发布消息记录

用途：验证 MQTT subscribe/publish 链路是否端到端工作。

## DevJsonProtoCodec 与真实 ProtoBuf 的区别

| 项目 | DevJsonProtoCodec | 真实 ProtoBuf |
|------|-------------------|---------------|
| 编码格式 | JSON UTF-8 | ProtoBuf 二进制 |
| schema | 无，任意 JSON | .proto 定义 |
| 性能 | 慢，体积大 | 快，体积小 |
| 用途 | 本地调试 | 比赛使用 |

**DevJsonProtoCodec 不能用于比赛。**

## ProtocolDebugPanel

集成在 ConfigPanel 底部（折叠面板），提供：

- 连接/断开 Fake MQTT
- 注入各类消息（GameStatus、GlobalUnitStatus、RobotPosition、RobotDynamicStatus、Event）
- 查看 adapter snapshot 快照
- 查看已发布消息数量
- 清空已发布消息记录

## CommandDispatcher publish 支持

CommandDispatcher 新增可选 `publish` / `encode` 依赖：

- 如果注入，dispatch 成功后自动调用 `publish(envelope.topic, encodedPayload)`
- 如果未注入，保持原有本地模拟行为
- 不直接依赖真实 MQTT client

## 当前仍未实现

- 真实 MQTT 连接
- 真实 ProtoBuf 编解码
- 真实 UDP 图传
- 官方 topic 确认
- 官方 .proto 导入

## 后续需要

1. 官方 topic 表核对并更新 `topics.ts`
2. 官方 `.proto` 文件导入
3. 真实 ProtoBuf codec 替换 `DevJsonProtoCodec`
4. 真实 MQTT client 替换 `FakeMqttClient`
5. `officialMessageMapper` 真实字段映射
