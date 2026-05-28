# ProtoBuf 工作流 (ProtoBuf Workflow)

> 最后更新：v2.6.0

## 当前状态

- `PlaceholderProtoCodec` 尚未实现真实 encode/decode，调用会抛出错误
- 官方 `.proto` 文件尚未导入，生成代码目录为空
- **dev proto candidate 已创建** — `schema-draft/dev/rmuc_dev_candidate.proto`
- **dev codec 已实现** — `src/protocol/protobuf/dev/protobufJsDevCodec.ts`（使用 protobufjs runtime load）
- **encode/decode smoke test 通过** — `npm run protocol:dev-proto`
- **dev binary flow 集成测试通过** — `npm run protocol:dev-binary-flow`
- **ProtocolDebugPanel 支持 JSON/Protobuf codec 切换**

## 文件位置

| 内容 | 路径 |
|------|------|
| 官方 .proto 文件 | `src/protocol/protobuf/official/` |
| 生成的 TypeScript / codec | `src/protocol/protobuf/generated/` |
| schema 草案（dev 验证用） | `src/protocol/protobuf/schema-draft/dev/` |
| schema 草案（official 候选） | `src/protocol/protobuf/schema-draft/official-candidate/` |
| 基线检查脚本 | `scripts/verify-proto-baseline.mjs` |
| 字段审计校验脚本 | `scripts/protocol/verify-protobuf-field-audit.mjs` |
| dev proto smoke test | `scripts/protocol/verify-dev-proto-codec.mjs` |
| dev codec（protobufjs） | `src/protocol/protobuf/dev/protobufJsDevCodec.ts` |
| dev codec 工厂 | `src/protocol/protobuf/dev/createProtobufJsDevCodec.ts` |
| dev binary flow 测试 | `scripts/protocol/verify-dev-official-binary-flow.mjs` |
| ProtoBuf 编解码接口 | `src/protocol/protobuf/protoCodec.ts` |

## 候选实现路线

### 1. protobuf.js runtime loading

运行时加载 `.proto` 文件，动态生成 codec。

| 项目 | 说明 |
|------|------|
| 优点 | 无需构建时生成步骤；`.proto` 可热更新；适合快速迭代 |
| 缺点 | 运行时性能开销；包体积含 protobuf.js 运行时（~100KB）；类型安全性较弱 |
| 适用场景 | 快速原型验证，`.proto` 频繁变更阶段 |

### 2. protobuf.js static generation

构建时使用 pbjs/pbts 生成静态 JS 模块。

| 项目 | 说明 |
|------|------|
| 优点 | 运行时性能好；类型可推导；社区成熟 |
| 缺点 | 需额外构建步骤；生成文件需纳入版本控制或 CI 流程 |
| 适用场景 | 生产部署，类型需求中等 |

### 3. ts-proto

使用 ts-proto 生成强类型 TypeScript 接口和 encode/decode 函数。

| 项目 | 说明 |
|------|------|
| 优点 | 完整类型安全；tree-shaking 友好；生成代码可读性好 |
| 缺点 | 需额外构建步骤；生成代码量较大；与 protobuf.js 生态不互通 |
| 适用场景 | TypeScript 优先项目，长期维护 |

## v2.4 策略结论

v2.4.0 建立了 ProtoBuf 工具链策略决策（详见 [V2_4_PROTOBUF_TOOLCHAIN_STRATEGY.md](V2_4_PROTOBUF_TOOLCHAIN_STRATEGY.md)）。

**核心决策：**

1. **先使用 protobuf.js 作为验证工具链候选** — 用于本地验证 encode/decode 流程
2. **schema-draft/dev/ 只用于本地验证** — 不得用于比赛，不得解锁 Official 模式
3. **schema-draft/official-candidate/ 不能自动视为官方来源** — 必须等官方 .proto 或严格人工复核后再进入 official/

**schema-draft 目录说明：**

- `schema-draft/dev/` — 开发验证用 schema，从 PDF 字段审计推导，不得用于比赛
- `schema-draft/official-candidate/` — 候选 schema，需人工复核后才能进入 official/

## v2.5 dev proto 验证结果

v2.5.0 安装了 protobufjs，创建了 dev-only proto candidate 并通过 encode/decode smoke test（详见 [V2_5_DEV_PROTO_CODEC.md](V2_5_DEV_PROTO_CODEC.md)）。

**交付：**

- `schema-draft/dev/rmuc_dev_candidate.proto` — dev-only proto candidate（12 个消息）
- `src/protocol/protobuf/dev/protobufJsDevCodec.ts` — dev codec，使用 protobufjs runtime load
- `scripts/protocol/verify-dev-proto-codec.mjs` — smoke test 脚本
- `npm run protocol:dev-proto` — 运行 smoke test

**关键限制：**

- dev proto 不是官方 .proto，不得用于比赛
- ProtobufJsDevCodec 不替换 PlaceholderProtoCodec
- OfficialLocked 继续锁定

## v2.6 dev binary integration 结果

v2.6.0 将 dev protobuf codec 接入 DevOfficial 本地调试链路（详见 [V2_6_DEV_BINARY_PROTOCOL_INTEGRATION.md](V2_6_DEV_BINARY_PROTOCOL_INTEGRATION.md)）。

**交付：**

- `createProtobufJsDevCodec` — 工厂函数，Vite raw import 加载 dev proto
- `createDevOfficialAdapter` — 支持 `codecMode: "json" | "protobuf-dev"`
- `devOfficialRuntime` — 支持 codecMode 切换
- `ProtocolDebugPanel` — 增加 JSON/Protobuf codec 切换 UI
- `npm run protocol:dev-binary-flow` — 端到端集成测试

**关键限制：**

- dev proto 不是官方 .proto，不得用于比赛
- normalize 逻辑是 dev-only 推导，不代表官方字段映射
- OfficialLocked 继续锁定

## 下一步（v2.7）

1. 开始 officialMessageMapper 字段映射第一版
2. 或等待官方 .proto 后切换正式 codec
3. 扩展 dev proto 覆盖更多消息类型
4. 评估 protobufjs runtime load 路线的性能和可行性
5. 获取官方 `.proto` 文件后，放入 `src/protocol/protobuf/official/`
6. 实现 `RealProtoCodec` 替换 `PlaceholderProtoCodec`

## 硬性约束

- **在官方 .proto 确认前，不允许 OfficialMqttProtoAdapter 接真实服务器**
- **在方案确认前，不得删除 PlaceholderProtoCodec**
- **schema-draft/dev/ 中的文件不得用于比赛或解锁 Official 模式**
- **schema-draft/official-candidate/ 中的文件不得自动视为官方来源**
- **ProtobufJsDevCodec 是 dev-only，不得替换 PlaceholderProtoCodec**
- **dev binary flow 中的 normalize 逻辑是 dev-only 推导，不代表官方字段映射**
