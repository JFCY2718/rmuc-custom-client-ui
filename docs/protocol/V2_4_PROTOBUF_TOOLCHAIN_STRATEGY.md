# v2.4 ProtoBuf Toolchain Strategy

> 最后更新：v2.4.0

## v2.4 做了什么

v2.4.0 建立了 ProtoBuf 工具链决策文档、schema 草案目录结构和字段审计一致性检查脚本。本版本**不引入新依赖**、**不修改 MQTT topic**、**不实现真实 codec**。

### 具体交付

1. **工具链策略决策**（本文档）— 候选路线比较与推荐
2. **schema 草案目录** — `src/protocol/protobuf/schema-draft/`（dev + official-candidate）
3. **字段审计校验脚本** — `scripts/protocol/verify-protobuf-field-audit.mjs`
4. **文档更新** — PROTOBUF_WORKFLOW.md、PROTOCOL_GAP_REGISTER.md、README.md

## 当前状态

- **仍没有官方 .proto 文件** — `src/protocol/protobuf/official/` 目录为空
- **PDF 字段审计结果不能直接等同于官方 .proto** — 字段定义从 PDF 文本抽取，可能存在抽取错误或遗漏
- **OfficialLocked 继续锁定** — 真实 MQTT 连接仍被禁止
- **PlaceholderProtoCodec 不变** — encode/decode 仍抛出错误

## 候选路线比较

### 路线 1：protobuf.js runtime load

运行时加载 `.proto` 文件，动态生成 codec。

| 项目 | 说明 |
|------|------|
| 优点 | 无需构建时生成步骤；`.proto` 可热更新；适合快速迭代 |
| 缺点 | 运行时性能开销；包体积含 protobuf.js 运行时（~100KB）；类型安全性较弱 |
| 适用场景 | 快速原型验证，`.proto` 频繁变更阶段 |

### 路线 2：protobuf.js static generation

构建时使用 pbjs/pbts 生成静态 JS 模块。

| 项目 | 说明 |
|------|------|
| 优点 | 运行时性能好；类型可推导；社区成熟 |
| 缺点 | 需额外构建步骤；生成文件需纳入版本控制或 CI 流程 |
| 适用场景 | 生产部署，类型需求中等 |

### 路线 3：ts-proto

使用 ts-proto 生成强类型 TypeScript 接口和 encode/decode 函数。

| 项目 | 说明 |
|------|------|
| 优点 | 完整类型安全；tree-shaking 友好；生成代码可读性好 |
| 缺点 | 需额外构建步骤；生成代码量较大；与 protobuf.js 生态不互通 |
| 适用场景 | TypeScript 优先项目，长期维护 |

## 推荐当前路线

### 策略决策

1. **先使用 protobuf.js 作为验证工具链候选** — 用于本地验证 encode/decode 流程
2. **dev schema 只用于本地验证** — `schema-draft/dev/` 中的文件不得用于比赛或解锁 Official 模式
3. **official schema 必须等官方 .proto 或严格人工复核后再进入正式 codec** — `schema-draft/official-candidate/` 中的文件需人工逐字段核对

### 为什么不引入新依赖

v2.4.0 选择不安装 protobufjs 或 ts-proto，原因：

1. 当前阶段的目标是建立策略和验证框架，而非实现真实 codec
2. 官方 .proto 文件尚未获取，安装依赖后无法立即使用
3. 减少不必要的依赖引入，保持项目精简

### v2.5 的验证路径

v2.5 将从字段审计结果生成 dev-only proto candidate，并验证 encode/decode 流程：

1. 从 `PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` 生成 `.proto` 文件到 `schema-draft/dev/`
2. 安装 protobufjs 作为 devDependency
3. 使用 protobufjs runtime load 验证 encode/decode
4. 确认工具链可行性后，再决定是否切换到 static generation 或 ts-proto

## 为什么 OfficialLocked 继续锁定

OfficialLocked 安全锁在 v2.4.0 继续保持锁定，原因：

1. **没有官方 .proto 文件** — 无法实现真实 encode/decode
2. **MQTT topic 未确认** — 所有 topic 仍为占位符
3. **PDF 字段审计不等于官方确认** — 字段定义从 PDF 抽取，可能存在错误
4. **比赛安全** — 在协议层完全验证前，不允许连接真实服务器

## 下一步：v2.5

v2.5 计划：从字段审计结果生成 dev-only proto candidate，并验证 encode/decode 流程。

具体步骤：

1. 安装 protobufjs 作为 devDependency
2. 从 `PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` 生成 `.proto` 文件到 `schema-draft/dev/`
3. 使用 protobufjs runtime load 验证 encode/decode
4. 输出验证结果文档
5. 评估是否切换到 static generation 或 ts-proto
