# ProtoBuf 工作流 (ProtoBuf Workflow)

> 最后更新：v2.4.0

## 当前状态

`PlaceholderProtoCodec` 尚未实现真实 encode/decode，调用会抛出错误。

官方 `.proto` 文件尚未导入，生成代码目录为空。

## 文件位置

| 内容 | 路径 |
|------|------|
| 官方 .proto 文件 | `src/protocol/protobuf/official/` |
| 生成的 TypeScript / codec | `src/protocol/protobuf/generated/` |
| schema 草案（dev 验证用） | `src/protocol/protobuf/schema-draft/dev/` |
| schema 草案（official 候选） | `src/protocol/protobuf/schema-draft/official-candidate/` |
| 基线检查脚本 | `scripts/verify-proto-baseline.mjs` |
| 字段审计校验脚本 | `scripts/protocol/verify-protobuf-field-audit.mjs` |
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
4. **不引入新依赖** — v2.4.0 只做策略和验证框架，v2.5 再引入 protobufjs

**schema-draft 目录说明：**

- `schema-draft/dev/` — 开发验证用 schema，从 PDF 字段审计推导，不得用于比赛
- `schema-draft/official-candidate/` — 候选 schema，需人工复核后才能进入 official/
- 两个目录当前均为空，将在 v2.5 开始填充

## 下一步（v2.5）

1. 安装 protobufjs 作为 devDependency
2. 从 `PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` 生成 dev-only `.proto` 到 `schema-draft/dev/`
3. 使用 protobufjs runtime load 验证 encode/decode 流程
4. 输出验证结果文档
5. 评估是否切换到 static generation 或 ts-proto
6. 获取官方 `.proto` 文件后，放入 `src/protocol/protobuf/official/`
7. 实现 `RealProtoCodec` 替换 `PlaceholderProtoCodec`

## 硬性约束

- **在官方 .proto 确认前，不允许 OfficialMqttProtoAdapter 接真实服务器**
- **在方案确认前，不得删除 PlaceholderProtoCodec**
- **schema-draft/dev/ 中的文件不得用于比赛或解锁 Official 模式**
- **schema-draft/official-candidate/ 中的文件不得自动视为官方来源**
- **不得安装新依赖，除非版本规划明确要求**
