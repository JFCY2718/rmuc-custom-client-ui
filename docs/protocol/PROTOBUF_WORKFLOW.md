# ProtoBuf 工作流 (ProtoBuf Workflow)

> 最后更新：v1.6.0

## 当前状态

`PlaceholderProtoCodec` 尚未实现真实 encode/decode，调用会抛出错误。

官方 `.proto` 文件尚未导入，生成代码目录为空。

## 文件位置

| 内容 | 路径 |
|------|------|
| 官方 .proto 文件 | `src/protocol/protobuf/official/` |
| 生成的 TypeScript / codec | `src/protocol/protobuf/generated/` |
| 基线检查脚本 | `scripts/verify-proto-baseline.mjs` |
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

## 下一步

1. 获取 RoboMaster 2026 通信协议 V1.3.1 的官方 `.proto` 文件
2. 人工核对 message 名称与 `officialProtocolStatus.ts` 一致性
3. 将 `.proto` 放入 `src/protocol/protobuf/official/`
4. 选择生成路线（建议先用 protobuf.js static 或 ts-proto）
5. 实现生成流程和 `RealProtoCodec` 替换 `PlaceholderProtoCodec`

## 硬性约束

- **在官方 .proto 确认前，不允许 OfficialMqttProtoAdapter 接真实服务器**
- **在方案确认前，不得删除 PlaceholderProtoCodec**
- **不得安装新依赖，除非版本规划明确要求**
