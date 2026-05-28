# v2.5 Dev Proto Candidate + Local Encode/Decode Verification

> 最后更新：v2.5.0

## v2.5 做了什么

v2.5.0 基于 v2.3 字段审计结果，创建了 dev-only proto candidate，并使用 protobufjs 做本地 encode/decode 验证。

### 具体交付

1. **protobufjs 依赖** — 安装为项目依赖，用于 runtime load 验证
2. **dev proto candidate** — `src/protocol/protobuf/schema-draft/dev/rmuc_dev_candidate.proto`
3. **dev codec** — `src/protocol/protobuf/dev/protobufJsDevCodec.ts`
4. **smoke test 脚本** — `scripts/protocol/verify-dev-proto-codec.mjs`
5. **文档更新** — PROTOBUF_WORKFLOW.md、PROTOCOL_GAP_REGISTER.md、README.md

## protobufjs 的用途

protobufjs 在本项目中用于：

- **运行时加载 .proto 文件** — 无需构建时生成步骤
- **本地 encode/decode 验证** — 确认 proto schema 语法正确、字段可编解码
- **工具链可行性验证** — 评估 protobufjs runtime load 路线是否适合后续开发

**不是用于**：真实比赛通信、Official 模式编解码、替代 PlaceholderProtoCodec。

## rmuc_dev_candidate.proto 为什么不是官方 proto

`rmuc_dev_candidate.proto` 是从 `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` 推导生成的开发草案，存在以下局限：

1. **来源不是官方 .proto 文件** — 字段定义从 PDF 文本抽取，可能存在抽取错误
2. **字段 tag 编号是 dev-only 顺序** — 不声称与官方一致，除非 PDF 明确提供
3. **字段名称可能与官方不同** — PDF 中的字段名是推导的，官方命名需确认
4. **缺少 package/import 信息** — 官方 .proto 的 package 声明和 import 关系未知
5. **枚举值未定义为 proto enum** — 当前用 uint32 表示，官方可能使用 enum 类型

## ProtobufJsDevCodec 为什么只是 dev-only

`ProtobufJsDevCodec` 实现了 `ProtoCodec` 接口，但仅用于开发验证：

1. **加载的是 dev proto** — 不是官方 .proto，编解码结果不代表官方协议
2. **不连接真实 MQTT** — 只做本地 encode/decode，不涉及网络通信
3. **不替换 PlaceholderProtoCodec** — PlaceholderProtoCodec 继续保持现状
4. **不解锁 Official 模式** — OfficialLocked 安全锁不受影响

## protocol:dev-proto 如何验证 encode/decode

`npm run protocol:dev-proto` 运行 smoke test 脚本：

1. 使用 protobufjs 加载 `rmuc_dev_candidate.proto`
2. 对 9 个消息类型分别构造最小样例 payload
3. 执行 verify → encode → decode 流程
4. 验证解码结果与原始 payload 一致
5. 输出每个消息的 PASS/FAIL 状态
6. 任何消息失败则 `process.exit(1)`

验证的消息：GameStatus、GlobalUnitStatus、RobotDynamicStatus、RobotPosition、Event、MapClickCmd、DartCommand、SentryCtrlCommand、AirSupportCommand。

## 为什么仍不允许 Official 真实连接

v2.5 的 dev 验证通过不代表可以连接 Official 服务器：

1. **dev proto 不是官方协议** — encode 的二进制数据官方服务器无法解析
2. **MQTT topic 未确认** — 所有 topic 仍为占位符
3. **缺少完整消息覆盖** — dev proto 只包含 12 个消息，官方有 37 个
4. **比赛安全** — 在官方 .proto 确认前，不允许连接真实服务器

## 下一步：v2.6

v2.6 计划：

- **方案 A**：使用 dev codec 接入 DevOfficialAdapter 进行本地二进制消息验证
- **方案 B**：等待官方 .proto 后实现正式 ProtoCodec
- 评估 protobufjs runtime load 路线的可行性和性能
- 扩展 dev proto 覆盖更多消息类型
