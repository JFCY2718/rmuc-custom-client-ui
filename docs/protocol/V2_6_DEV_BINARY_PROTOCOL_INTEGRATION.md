# v2.6 Dev Binary Protocol Integration

> 最后更新：v2.6.0

## v2.6 做了什么

v2.6.0 把 v2.5 的 dev-only protobuf codec 接入 DevOfficial 本地调试链路，支持 JSON 和 Protobuf 两种 codec mode 切换。

### 具体交付

1. **createProtobufJsDevCodec** — 工厂函数，使用 Vite raw import 加载 dev proto
2. **createDevOfficialAdapter 增强** — 支持 `codecMode: "json" | "protobuf-dev"` 参数
3. **devOfficialRuntime 增强** — 支持 codecMode 切换，切换时自动 reset runtime
4. **ProtocolDebugPanel 增强** — 增加 JSON/Protobuf codec 切换 UI
5. **verify-dev-official-binary-flow.mjs** — 端到端集成测试脚本
6. **文档更新** — PROTOBUF_WORKFLOW.md、PROTOCOL_GAP_REGISTER.md、README.md

## JSON Dev Codec 与 Protobuf Dev Codec 区别

| 项目 | JSON Dev Codec | Protobuf Dev Codec |
|------|---------------|-------------------|
| 实现 | `DevJsonProtoCodec` | `ProtobufJsDevCodec` |
| encode 输入 | normalized payload（camelCase） | proto payload（snake_case） |
| encode 输出 | JSON UTF-8 bytes | protobuf binary bytes |
| decode 输出 | normalized payload | proto raw fields → normalize → normalized |
| 用途 | 最简单的调试路径 | 验证 protobuf 二进制链路 |

**关键区别**：Protobuf Dev Codec 在 decode 后会自动将 proto snake_case 字段（如 `current_stage`）转换为 mapper 期望的 normalized 格式（如 `phase`）。

## ProtocolDebugPanel 如何切换 codec mode

ProtocolDebugPanel 增加了 codec mode 单选切换：

- **JSON Dev Codec**（默认）：注入 normalized JSON payload
- **Protobuf Dev Codec**：注入 proto binary payload

切换 codec mode 时：
1. 更新 `devOfficialRuntime` 的 codecMode
2. 自动 reset runtime 并重建 adapter
3. UI 重新连接新 adapter

注入按钮根据当前 codec mode 自动选择对应格式的 payload。

## protocol:dev-binary-flow 如何验证完整流程

`npm run protocol:dev-binary-flow` 运行端到端集成测试：

1. 使用 protobufjs 加载 `rmuc_dev_candidate.proto`
2. 对 5 个关键消息分别：
   - 构造 proto payload
   - encode 为 protobuf binary
   - decode 还原为 JS 对象
   - normalize 转换为 mapper 格式
   - apply 到 GameState
3. 验证 GameState 变化：
   - `match.phase` 变为 "running"
   - `global.base.hp` 变为 1200
   - `hero.x` 变为 25.5
   - `hero.hp` 变为 450
   - `events` 数量增加
4. 任何验证失败则 `process.exit(1)`

## 为什么这仍然不是官方 codec

v2.6 的集成验证通过不代表可以连接 Official 服务器：

1. **dev proto 不是官方协议** — encode 的二进制数据官方服务器无法解析
2. **normalize 逻辑是 dev-only 推导** — 字段映射关系未经官方确认
3. **MQTT topic 未确认** — 所有 topic 仍为占位符
4. **比赛安全** — 在官方 .proto 确认前，不允许连接真实服务器

## 为什么 OfficialLocked 仍然锁定

OfficialLocked 安全锁在 v2.6.0 继续保持锁定：

1. **dev proto 不是官方 .proto** — 无法实现真实 encode/decode
2. **MQTT topic 未确认** — 所有 topic 仍为占位符
3. **normalize 逻辑未经官方验证** — 字段映射可能存在错误
4. **比赛安全** — 在协议层完全验证前，不允许连接真实服务器

## 下一步：v2.7

v2.7 计划：

- **方案 A**：开始 officialMessageMapper 字段映射第一版，基于 dev proto 验证结果
- **方案 B**：等待官方 .proto 后切换正式 codec
- 扩展 dev proto 覆盖更多消息类型
- 评估是否需要更细粒度的 mapper 验证
