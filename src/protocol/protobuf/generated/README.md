# ProtoBuf 生成代码目录

本目录用于存放后续由 `.proto` 文件生成的 TypeScript / codec 代码。

## 当前状态

**目录为空。尚未生成任何代码。**

## 生成方案待定

真实生成方案将在 v1.7 或之后确定。候选路线包括：

### 1. protobuf.js runtime loading

- 运行时加载 `.proto` 文件，动态生成 codec
- 优点：无需构建时生成步骤，`.proto` 可热更新
- 缺点：运行时性能开销，包体积含 protobuf.js 运行时

### 2. protobuf.js static generation

- 构建时生成静态 JS 模块
- 优点：运行时性能好，类型可推导
- 缺点：需额外构建步骤，生成文件需纳入版本控制或 CI

### 3. ts-proto

- 生成强类型 TypeScript 接口和 encode/decode 函数
- 优点：类型安全，tree-shaking 友好
- 缺点：需额外构建步骤，生成代码量较大

## 注意

- 在方案确认前，不得删除 `PlaceholderProtoCodec`
- 生成的代码不应无条件纳入版本控制，除非团队明确决定
- 生成流程应通过 `npm run protocol:check` 基线检查脚本验证
