# v1.4 MQTT / ProtoBuf 占位层

## v1.4 做了什么

v1.4 建立了后续接入官方 MQTT + ProtoBuf 的占位结构。

### 新增文件

- `src/protocol/mqtt/mqttTypes.ts` — MQTT 客户端抽象接口（`MqttClientLike`）
- `src/protocol/mqtt/officialMqttConfig.ts` — 官方 MQTT 连接配置占位
- `src/protocol/protobuf/protoCodec.ts` — ProtoBuf 编解码接口和占位实现
- `src/protocol/official/officialMessageMapper.ts` — 官方消息到 GameState 的映射占位
- `src/adapters/official/officialMqttProtoAdapter.ts` — 官方 MQTT+ProtoBuf 数据适配器
- `src/adapters/official/README.md` — 接入层说明

## 为什么先抽象 MqttClientLike 和 ProtoCodec

1. **不绑定具体库**：后续可选 mqtt.js、paho-mqtt 或其他实现
2. **便于测试**：可以实现 fake MQTT client 做本地测试
3. **关注点分离**：协议层与 UI 层解耦

## 为什么不直接在 React UI 里写 MQTT 连接

1. MQTT 连接是长生命周期的，不适合放在 React 组件里
2. DataAdapter 接口让 UI 层不感知数据来源
3. 后续可以切换 Mock / Replay / Official 而不改 UI

## 当前不连接真实服务器

- `PlaceholderProtoCodec` 的 encode/decode 会抛出错误
- `OfficialMqttProtoAdapter` 的 connect 只调用 mqttClient.connect()，不订阅真实 topic
- 所有 topic 映射都是 TODO 注释

## 后续计划（v1.5）

- 本地 fake MQTT client / replay adapter
- ProtoBuf 文件准备（.proto -> TypeScript）
- 或接入真实 MQTT 进行本地联调
