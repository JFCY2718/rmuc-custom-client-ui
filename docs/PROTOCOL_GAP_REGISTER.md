> 当前状态（2026-09-13）：本机 MQTT/V2 Protobuf 和 UDP/HEVC 已接入操作台。
> 下方是历史记录，部分“未实现”描述已过时；当前事实与设备验收缺口以
> [LOCAL_INTEGRATION](development/LOCAL_INTEGRATION.md) 为准。

# 协议差距清单 (Protocol Gap Register)

> 最后更新：v5.5（topic / QoS / frequency / broker 地址已由官方 V2.0.0 PDF 确认）

## 项目协议实现度评估

| 层级 | 状态 | 说明 |
|------|------|------|
| UI 层 | 较完整 | v1.0.0 基线可用，UI 组件正常运行 |
| Mock 层 | 较完整 | v1.2.0 Mock 数据已迁移到 GameState |
| CommandIntent | 骨架 | v1.3.0 内部指令抽象已建立 |
| Command Mapping | 骨架 | v1.4.0 Intent -> 官方命令映射骨架 |
| **MQTT topic / 传输参数** | **已确认** | v5.5：topic = 消息名，QoS 全部为 1，broker `192.168.12.1:3333`，UDP 图传 3334。依据官方 V2.0.0 PDF §2 正文 + 附录三示例代码 |
| MQTT 协议层 | 占位 | MqttClientLike 抽象接口已定义，无真实实现（参数已知，链路未接） |
| ProtoBuf 编解码 | 占位 | PlaceholderProtoCodec 会抛出错误；dev / official-candidate codec 可用于本地调试 |
| ProtoBuf 字段定义 | candidate | 基于早期版本 PDF 推导，**V2.0.0 修订过 5 条消息字段，未重新核对** |
| officialMessageMapper | dev-only 已实现 | v2.7 起支持 13 个消息的 dev-only 字段映射（见下方 v2.7 小节），但基于内部 DevXxxMsg 结构，未接官方 ProtoBuf 字段名，不构成官方映射 |
| UDP 图传 | 未开始 | 3334 HEVC 图传接收与解码未实现（协议参数已确认） |

**结论：当前项目是 UI 原型 + 协议骨架。传输层参数已确认，但 proto 字段与真实链路未完成，不能用于真实比赛。**

## 已完成

1. GameState 统一状态模型骨架 (`src/state/game/gameState.ts`)
2. DataAdapter 接口 (`src/adapters/dataAdapter.ts`)
3. CommandIntent 内部指令抽象 (`src/commands/commandIntent.ts`)
4. Command mapping skeleton (`src/protocol/commands/commandMapping.ts`)
5. MqttClientLike / ProtoCodec 抽象接口 (`src/protocol/mqtt/`, `src/protocol/protobuf/`)
6. **官方 topic 表核对**（v5.5）— 36 条消息 topic / QoS / frequency 全部确认，
   见 `docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md`

## 未完成且必须完成

| # | 项目 | 优先级 | 说明 |
|---|------|--------|------|
| 1 | ~~官方 topic 表核对~~ | ~~P0~~ | ✅ **v5.5 完成** — topic = 消息名（V2.0.0 §2 正文 + 附录三示例代码） |
| 2 | 官方 .proto 字段誊录 | **P0** | 官方不提供可下载 `.proto`，需人工从 V2.0.0 PDF §2.2 逐条抄录 36 条消息的字段名/类型/字段号 |
| 3 | V2.0.0 修订消息字段重新核对 | **P0** | GameStatus / SentryStatusSync / SentryCtrlCommand / AirSupportStatusSync / AirSupportCommand 这 5 条字段在 V2.0.0 有修订 |
| 4 | 真实 ProtoBuf encode/decode | P1 | 实现 ProtoCodec 接口，替换 PlaceholderProtoCodec |
| 5 | officialMessageMapper 字段映射 | P2 | 实现 GameStatus / GlobalUnitStatus / RobotDynamicStatus 等消息到 GameState 的映射 |
| 6 | GlobalUnitStatus -> GameState 映射 | P2 | 基地血量、前哨站血量、经济等字段映射到 match 状态 |
| 7 | 指令回执与失败处理 | P2 | 命令发送后的 ACK / NACK 处理机制；另外 `dispatch()` 目前吞掉 publish 异常仍返回 ok:true |
| 8 | ~~真实频率限制~~ | ~~P3~~ | ✅ 频率数值已确认（V2.0.0 表 2-1），待写入 `ratePolicy.ts` 替换 300ms 保守默认值 |
| 9 | UDP 3334 HEVC 图传接收与解码 | P4 | 视频流适配层（协议参数已确认：60fps/1920x1080/H.265/8 字节大端头） |

## 已知风险

1. ~~**topic 仍为占位**~~ — ✅ v5.5 已确认为消息名，`topics.ts` 已更新
2. **ProtoBuf 字段可能过时**：official-candidate schema 基于早期版本 PDF 推导，
   V2.0.0 修订过 5 条消息的字段定义，未重新核对
3. **ProjectileExchangeCommand_UNVERIFIED 不在官方指令表中**：官方 V2.0.0
   §2.2.1–2.2.36 共 36 条指令中**不存在**此消息，无法确认它是否真实存在，
   `commandDispatcher` 硬编码拒绝发送
4. **当前不能连接官方系统**：PlaceholderProtoCodec 会抛出错误，
   `allowedInOfficial` / `canConnectOfficial` 恒为 false
5. **当前不能用于比赛**：proto 字段与真实链路未完成

## v1.5 topic audit 状态

v1.5 建立了官方协议核对状态表和审计文档：

- `src/protocol/official/officialProtocolStatus.ts` — 协议核对状态数据
- `docs/OFFICIAL_TOPIC_AUDIT.md` — Topic 审计文档，含完整核对状态表

**当前 topic 表仍未确认**，所有 topic 为 TODO_VERIFY 或 UNVERIFIED 状态。
已建立核对清单，下一步需人工对照 2026 通信协议 V1.3.1 PDF 逐项确认。

## v1.6 proto workflow 状态

v1.6 建立了 ProtoBuf 文件管理目录和生成流程准备：

- `src/protocol/protobuf/official/` — 官方 .proto 文件存放目录（当前为空）
- `src/protocol/protobuf/generated/` — 生成代码存放目录（当前为空）
- `scripts/verify-proto-baseline.mjs` — 基线检查脚本
- `docs/protocol/PROTOBUF_WORKFLOW.md` — ProtoBuf 工作流文档，含候选路线分析

**官方 .proto 文件尚未导入**，需要人工获取并核对后方可进行下一步。

## v1.7 GameState global extension 状态

v1.7 扩展了 GameState 数据模型，新增 `GlobalUnitState`：

- `BaseState` — 基地血量、护盾、状态
- `OutpostState` — 前哨站血量、状态
- `AerialState` — 空中机器人可用性、飞行时间、支援次数
- `GlobalUnitState` — 包含上述状态 + economy + teamSide

GlobalUnitStatus 的承载位置已准备就绪（`GameState.global`），但字段映射仍未实现。
需要等官方 .proto 导入后，由 `officialMessageMapper` 实现真实映射。

## v1.8 Dev Protocol Integration 状态

v1.8 建立了开发调试用协议集成：

- `FakeMqttClient` — 本地 MQTT 模拟，不连接网络
- `DevJsonProtoCodec` — JSON 编解码，不是真实 ProtoBuf
- `ProtocolDebugPanel` — 协议调试 UI 面板
- `CommandDispatcher` 支持可选 publish/encode 注入
- `createDevOfficialAdapter` — 一键创建调试适配器

**fake mqtt 只能用于开发验证，不能用于比赛。**
真实 topic、真实 protobuf、真实 UDP 仍未实现。

## v2.0 Minimal Client Runtime 状态

v2.0 建立了运行时数据源模式管理：

- `ClientDataSourceMode` — mock / dev_official / official_locked 三模式
- `useClientRuntimeStore` — zustand 状态管理，persist 到 localStorage
- `devOfficialRuntime` — 开发态单例，共享 FakeMqttClient 实例
- `useGameState` 根据 runtime mode 选择数据源
- `ConfigPanel` 增加数据源模式切换 UI
- `CommandArea` 在 dev_official 模式下走 fake publish
- `ProtocolDebugPanel` 使用共享 runtime，非 dev_official 时提示切换

**official 真实连接仍锁定**，officialConnectionAllowed 永远为 false。

## v2.1 Official Protocol Asset Grounding 状态

v2.1 建立了官方协议资料管理体系：

- `docs/official/` — 官方协议资料管理目录
- `docs/official/assets/OFFICIAL_ASSET_INVENTORY.md` — 资料清单
- `docs/official/worksheets/` — 审计工作表（Topic / Proto / Mapper）
- `docs/protocol/OFFICIAL_PROTOCOL_GROUNDING.md` — Grounding 工作流文档
- `scripts/protocol/verify-official-assets.mjs` — 资料完整性检查脚本
- `npm run protocol:assets` — 运行资料完整性检查

**官方资料尚未获取**，所有工作表状态为 TODO。下一步需获取官方协议 PDF 和 .proto 文件。

## v2.2 Communication Protocol Extraction 状态

v2.2 从 RoboMaster 2026 通信协议 V1.3.1 PDF 中抽取了自定义客户端协议信息：

- `docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md` — 协议抽取文档
- `docs/protocol/V2_2_COMMUNICATION_PROTOCOL_EXTRACTION.md` — v2.2 版本说明
- 确认了 18 个 ProtoBuf message 的存在（Section 2.2.1 至 2.2.18）
- 抽取了 ID 编码规范、C# MQTT 示例、CRC 算法、UDP HEVC 视频流协议
- 更新了 Topic / Proto / Mapper 审计工作表
- 更新了 `officialProtocolStatus.ts`（新增 8 个消息，更新 notes）

**关键限制：**
- **MQTT Topic 字符串未明确** — PDF 未提供实际 topic 名称
- **ProtoBuf 字段不完整** — 仅有文本描述，缺少完整 .proto 文件
- **QoS/频率未明确** — PDF 未指定 MQTT QoS 级别和消息频率
- **Mapper 未实现** — ProtoBuf message 到 GameState 的映射函数尚未实现

**Official 真实连接仍锁定**，不能用于正式比赛。

## v2.3 ProtoBuf Message Field Audit 状态

v2.3 从 Communication Protocol V1.3.1 PDF Section 2.2 完整抽取了 37 个 ProtoBuf message 的字段定义：

- `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` — ProtoBuf 字段审计目录
- `docs/V2_3_PROTOBUF_FIELD_AUDIT.md` — v2.3 版本说明
- 确认了 37 个 ProtoBuf message 的完整字段定义（2.2.1 至 2.2.36，含嵌套消息）
- 更新了 Topic / Proto / Mapper 审计工作表（章节编号修正，消息数量扩展）
- 抽取了所有枚举值定义

**关键发现：**
- 消息数量从 18 个扩展到 37 个（新发现 19 个消息）
- 所有消息的字段确认状态从 PARTIAL 更新为 FULL
- PDF 提供了完整的 message 定义代码块（字段类型、编号、修饰符）

**仍然缺失：**
- 官方 .proto 文件（需用于生成 TypeScript 类型）
- MQTT Topic 字符串（PDF 未明确提供）
- QoS/频率信息

**Official 真实连接仍锁定**，不能用于正式比赛。

## v2.4 ProtoBuf Toolchain Strategy 状态

v2.4 建立了 ProtoBuf 工具链策略决策、schema 草案目录和字段审计校验脚本：

- `docs/protocol/V2_4_PROTOBUF_TOOLCHAIN_STRATEGY.md` — 工具链策略文档
- `src/protocol/protobuf/schema-draft/` — schema 草案目录（dev + official-candidate）
- `scripts/protocol/verify-protobuf-field-audit.mjs` — 字段审计校验脚本
- `npm run protocol:field-audit` — 运行字段审计校验

**策略决策：**
1. 先使用 protobuf.js 作为验证工具链候选
2. dev schema 只用于本地验证，不得用于比赛
3. official schema 必须等官方 .proto 或严格人工复核后再进入正式 codec
4. v2.4.0 不引入新依赖，只做策略和验证框架

**真实 ProtoCodec 仍未实现**，OfficialLocked 继续锁定。

## v2.5 Dev Proto Candidate + Local Verification 状态

v2.5 基于字段审计结果创建了 dev-only proto candidate，并使用 protobufjs 做本地 encode/decode 验证：

- `src/protocol/protobuf/schema-draft/dev/rmuc_dev_candidate.proto` — dev-only proto candidate（12 个消息）
- `src/protocol/protobuf/dev/protobufJsDevCodec.ts` — dev codec，使用 protobufjs runtime load
- `scripts/protocol/verify-dev-proto-codec.mjs` — smoke test 脚本
- `npm run protocol:dev-proto` — 运行 smoke test
- `docs/protocol/V2_5_DEV_PROTO_CODEC.md` — v2.5 版本说明

**关键限制：**
- dev proto 不是官方 .proto，不得用于比赛
- ProtobufJsDevCodec 不替换 PlaceholderProtoCodec
- OfficialLocked 继续锁定
- 真实 ProtoCodec 仍未实现

## v2.6 Dev Binary Protocol Integration 状态

v2.6 将 dev protobuf codec 接入 DevOfficial 本地调试链路：

- `src/protocol/protobuf/dev/createProtobufJsDevCodec.ts` — codec 工厂（Vite raw import）
- `src/adapters/official/dev/createDevOfficialAdapter.ts` — 支持 codecMode 切换
- `src/state/runtime/devOfficialRuntime.ts` — 支持 codecMode 管理
- `src/components/ProtocolDebugPanel/ProtocolDebugPanel.tsx` — 增加 codec 切换 UI
- `scripts/protocol/verify-dev-official-binary-flow.mjs` — 端到端集成测试
- `npm run protocol:dev-binary-flow` — 运行集成测试
- `docs/protocol/V2_6_DEV_BINARY_PROTOCOL_INTEGRATION.md` — v2.6 版本说明

**关键限制：**
- dev proto 不是官方 .proto，不得用于比赛
- normalize 逻辑是 dev-only 推导，不代表官方字段映射
- OfficialLocked 继续锁定
- 真实 ProtoCodec 仍未实现

## v2.7 Dev Mapper Coverage 状态

v2.7 扩展了 officialMessageMapper 的 dev-only 字段覆盖：

- `src/protocol/official/devNormalizedMessages.ts` — dev-only normalized 类型定义
- `src/protocol/official/devMessageNormalizer.ts` — protobuf decode -> normalized 转换
- `src/protocol/official/officialMessageMapper.ts` — 重构，支持 13 个消息
- `scripts/protocol/verify-dev-mapper-coverage.mjs` — 覆盖率测试
- `npm run protocol:dev-mapper` — 运行覆盖率测试
- `docs/protocol/V2_7_DEV_MAPPER_COVERAGE.md` — v2.7 版本说明

**已实现 dev-only 映射（13 个）：**
- GameStatus → match.*
- GlobalUnitStatus → global.*
- GlobalLogisticsStatus → global.economy
- RobotDynamicStatus → robots[id].*
- RobotPosition → robots[id].position.*
- RobotStaticStatus → robots[id].maxHp/heatLimit/level/alive（部分）
- Event / PenaltyInfo / MapClickInfo / RobotModuleStatus / RobotInjuryStat / RobotRespawnStatus / GlobalSpecialMechanism → events[]

**关键限制：**
- 所有映射均为 dev-only，不代表官方字段映射
- mapperStatus 仍为 NOT_IMPLEMENTED
- OfficialLocked 继续锁定

## v2.8 Command Binary Publish 状态

v2.8 将 C->S 指令链路从 CommandIntent 到 protobuf binary publish 跑通：

- `src/protocol/commands/devCommandPayloadNormalizer.ts` — dev-only 命令 payload normalizer
- `src/protocol/commands/commandDispatcher.ts` — 增强，支持 dev proto encode + 拦截 UNVERIFIED 命令
- `src/components/CommandArea/CommandArea.tsx` — official_locked 模式不发送
- `src/components/ProtocolDebugPanel/ProtocolDebugPanel.tsx` — 显示 publishedMessages + MapClickCmd 测试
- `scripts/protocol/verify-dev-command-binary-publish.mjs` — 端到端命令 publish 测试
- `npm run protocol:dev-command` — 运行命令 publish 测试
- `docs/protocol/V2_8_COMMAND_BINARY_PUBLISH.md` — v2.8 版本说明

**已覆盖命令（5 个）：**
- MapClickCmd → DEV_PUBLISH_TESTED
- RobotPerformanceSelectionCommand → DEV_PUBLISH_TESTED
- DartCommand → DEV_PUBLISH_TESTED
- SentryCtrlCommand → DEV_PUBLISH_TESTED
- AirSupportCommand → DEV_PUBLISH_TESTED

**ProjectileExchangeCommand_UNVERIFIED 已拦截：** normalize 返回 null，dispatcher 返回 failed。

**关键限制：**
- dev proto 不是官方协议，encode 的二进制官方服务器无法解析
- topic 为占位符，未经官方确认
- OfficialLocked 继续锁定

## v2.9 Official Topic / QoS / Rate Guard 状态

v2.9 建立了官方 topic、QoS、频率、方向的守卫层：

- `src/protocol/official/officialReadiness.ts` — Official 连接就绪状态评估器
- `src/protocol/official/topicRegistry.ts` — Topic 注册表，标记 allowedInDev / allowedInOfficial
- `src/protocol/official/ratePolicy.ts` — 命令频率策略（当前全部 TODO_VERIFY）
- `src/protocol/commands/commandDispatcher.ts` — 增强，使用 ratePolicy + topicRegistry 守卫
- `src/components/ConfigPanel/ConfigPanel.tsx` — 显示 Official Readiness 摘要
- `scripts/protocol/verify-official-readiness.mjs` — Readiness 验证脚本
- `npm run protocol:readiness` — 运行 Readiness 验证

**当前状态：**
- OfficialReadinessStatus = LOCKED
- canConnectOfficial = false
- 所有 topic 的 allowedInOfficial = false
- 所有 ratePolicy 的 status = TODO_VERIFY
- topic 未确认时不得 official connect

**关键限制：**
- 当前不连接真实 MQTT / 官方服务器
- OfficialLocked 继续锁定
- 不把占位 topic 当 official topic

## v3.0 Official Adapter Lab Gate 状态

v3.0 建立了 Official Adapter 的实验室接入门禁结构：

- `src/state/runtime/officialLabGate.ts` — Official Lab Gate 状态和评估逻辑
- `src/protocol/mqtt/dryRunMqttClient.ts` — DryRun MQTT 客户端，不触网
- `src/adapters/official/createOfficialAdapterFactory.ts` — Official adapter 工厂
- `src/components/ConfigPanel/ConfigPanel.tsx` — 添加 Official Lab Gate 区域
- `scripts/protocol/verify-official-lab-gate.mjs` — Lab Gate 验证脚本
- `npm run protocol:lab-gate` — 运行 Lab Gate 验证

**当前状态：**
- Official Lab Gate 默认未启用 (enabled=false)
- dryRunOnly=true，只允许 dry-run 模式
- 真实 MQTT client 尚未实现
- 不连接真实官方服务器

**关键限制：**
- 真实 MQTT client 尚未实现
- OfficialLocked 继续锁定
- 不得默认启用真实 MQTT

## v3.1 MQTT Client Evaluation 状态

v3.1 评估并建立了真实 MQTT client 的 lab-only 接入脚手架：

- `docs/protocol/V3_1_MQTT_CLIENT_EVALUATION.md` — MQTT.js 依赖评估文档
- `src/protocol/mqtt/realMqttClientStatus.ts` — 真实 MQTT client 状态评估
- `src/protocol/mqtt/mqttJsClientAdapter.ts` — lab-disabled MQTT.js adapter
- `src/adapters/official/createOfficialAdapterFactory.ts` — 新增 mqttjs-lab-disabled 模式
- `src/components/ConfigPanel/ConfigPanel.tsx` — 显示 MQTT client evaluation 摘要
- `scripts/protocol/verify-mqtt-client-evaluation.mjs` — MQTT client 评估验证脚本
- `npm run protocol:mqtt-eval` — 运行 MQTT client 评估验证

**当前状态：**
- mqtt.js 未安装
- 浏览器不支持原生 TCP (rawTcpSupportedInBrowser=false)
- 浏览器需要 WebSocket (websocketRequiredInBrowser=true)
- 推荐 transport: tauri-bridge
- MqttJsClientAdapter 默认 disabled
- 不连接真实官方服务器

**关键限制：**
- 真实 MQTT client 尚未实现
- OfficialLocked 继续锁定
- 不得默认启用真实 MQTT
- 需要确认官方 broker 的 WebSocket 支持

## v3.2 Tauri Bridge Feasibility 状态

v3.2 验证并搭建了 Tauri/Rust bridge 的可行性脚手架：

- `src/platform/tauri/tauriBridgeStatus.ts` — Tauri bridge 状态评估
- `src/platform/tauri/tauriBridgeClient.ts` — Tauri bridge 客户端接口和浏览器 fallback
- `scripts/protocol/verify-tauri-bridge-scaffold.mjs` — Tauri bridge scaffold 验证脚本
- `src/components/ConfigPanel/ConfigPanel.tsx` — 添加 Tauri Bridge Feasibility 摘要
- `docs/platform/V3_2_TAURI_BRIDGE_FEASIBILITY.md` — Tauri bridge 可行性文档
- `npm run platform:tauri-check` — 运行 Tauri bridge scaffold 验证

**当前状态：**
- Tauri 未初始化 (NOT_INITIALIZED)
- src-tauri/ 不存在
- @tauri-apps/api 未安装
- 浏览器模式不支持原生 TCP/UDP
- 推荐使用 Tauri/Rust bridge 承载 raw TCP/UDP

**关键限制：**
- 真实 TCP/UDP 仍未实现
- OfficialLocked 继续锁定
- 不连接真实官方服务器

## v3.3 Tauri Minimal Desktop Shell 状态

v3.3 初始化了最小 Tauri v2 桌面壳：

- `src-tauri/` — Tauri 项目结构
- `src-tauri/Cargo.toml` — Rust 项目配置
- `src-tauri/tauri.conf.json` — Tauri 应用配置
- `src-tauri/src/lib.rs` — Rust dry-run commands
- `src-tauri/src/main.rs` — Rust 入口
- `src-tauri/capabilities/default.json` — 权限配置
- `@tauri-apps/api` — 前端 API 依赖
- `@tauri-apps/cli` — CLI 工具依赖
- `src/platform/tauri/tauriBridgeClient.ts` — 增强，支持动态 Tauri API 调用
- `src/platform/tauri/tauriBridgeStatus.ts` — 增强，运行时 Tauri 环境检测
- `src/components/ConfigPanel/ConfigPanel.tsx` — 添加 Tauri Bridge Ping 和 Network Plan 按钮
- `scripts/platform/verify-tauri-minimal-shell.mjs` — Tauri shell 验证脚本
- `npm run platform:tauri-shell` — 运行 Tauri shell 验证
- `npm run tauri:dev` — 启动 Tauri 开发模式
- `npm run tauri:build` — 构建 Tauri 应用

**当前状态：**
- Tauri 项目结构已初始化
- @tauri-apps/api 和 @tauri-apps/cli 已安装
- Rust dry-run commands 已实现
- 前端支持动态 Tauri API 调用
- 系统可能缺少 Rust/Cargo（需要手动安装）

**关键限制：**
- 真实 TCP/UDP 仍未实现
- OfficialLocked 继续锁定
- 不连接真实官方服务器
- Rust/Cargo 需要手动安装

## v3.4 Tauri Network Bridge Dry-run 状态

v3.4 建立了 MQTT TCP、UDP 3334、HEVC 图传的 Rust bridge dry-run channels：

- `src-tauri/src/lib.rs` — 新增 5 个 dry-run commands
- `src/platform/tauri/networkBridgeTypes.ts` — 前后端共享的 TS 类型
- `src/platform/tauri/tauriBridgeClient.ts` — 新增 5 个方法
- `src-tauri/capabilities/default.json` — 最小权限，移除 shell
- `src/components/ConfigPanel/ConfigPanel.tsx` — 新增 5 个按钮
- `scripts/platform/verify-tauri-network-bridge.mjs` — 网络桥接验证脚本
- `npm run platform:tauri-network` — 运行网络桥接验证

**新增 dry-run commands：**
- `get_network_bridge_status()` — 获取网络桥接状态
- `dry_run_mqtt_tcp_plan()` — MQTT TCP 计划（端口 3333）
- `dry_run_udp_video_plan()` — UDP 视频计划（端口 3334）
- `dry_run_hevc_decode_plan()` — HEVC 解码计划
- `dry_run_bridge_event_plan()` — 桥接事件计划

**当前状态：**
- 所有 commands 只返回计划，不打开 socket
- MQTT TCP 计划端口 3333
- UDP 视频计划端口 3334
- HEVC 解码只做规划
- Event channel 规划用于视频帧/状态事件

**关键限制：**
- 真实 TCP/UDP/HEVC 仍未实现
- OfficialLocked 继续锁定
- 不连接真实官方服务器
- 不打开任何 socket

## v3.5 Video Stream State Placeholder 状态

v3.5 建立了 UDP 3334 / HEVC 图传链路的前端数据模型、状态管理、占位 UI：

- `src/state/video/videoStreamState.ts` — 视频流状态定义
- `src/state/video/useVideoStreamStore.ts` — Zustand 状态管理
- `src/platform/tauri/video/videoBridgeEvents.ts` — Tauri event channel 事件类型
- `src/platform/tauri/video/useVideoBridgeEvents.ts` — React hook 监听事件
- `src/components/VideoStreamPanel/VideoStreamPanel.tsx` — 占位 UI 面板
- `src-tauri/src/lib.rs` — 新增 `dry_run_video_event_payload()` 命令
- `scripts/platform/verify-video-stream-scaffold.mjs` — 验证脚本
- `npm run platform:video-scaffold` — 运行验证

**当前状态：**
- 前端数据模型已建立
- 占位 UI 已集成到 ConfigPanel
- Tauri event channel 形状已定义
- 所有操作仍为 dry-run

**关键限制：**
- 真实 UDP socket 未打开
- 真实 HEVC 解码未实现
- 浏览器 capability check 只是 hint
- OfficialLocked 继续锁定
- 不连接真实官方服务器

## v3.6 Desktop Runtime Guard + Diagnostics 状态

v3.6 建立了桌面运行时安全门禁、Rust UDP/MQTT lab-disabled scaffold、日志与诊断基础：

- `src-tauri/src/network_guard.rs` — NetworkLabGuardState，默认全部禁用
- `src-tauri/src/udp_video_lab.rs` — UDP 3334 lab scaffold
- `src-tauri/src/mqtt_tcp_lab.rs` — MQTT TCP lab scaffold
- `src-tauri/src/lib.rs` — 新增 6 个 Tauri commands
- `src/platform/tauri/labNetworkTypes.ts` — TS 类型定义
- `src/platform/tauri/tauriBridgeClient.ts` — 新增 6 个方法
- `src/state/diagnostics/diagnosticsState.ts` — 诊断事件类型
- `src/state/diagnostics/useDiagnosticsStore.ts` — Zustand 状态管理
- `src/components/DiagnosticsPanel/DiagnosticsPanel.tsx` — 诊断面板 UI
- `scripts/qc/desktop-runtime-qc.mjs` — 桌面运行时 QC 脚本
- `npm run qc:desktop-runtime` — 运行 QC

**当前状态：**
- NetworkLabGuard 默认 enabled=false, dry_run_only=true
- UDP socket_opened=false, bind_allowed=false
- MQTT TCP tcp_connected=false, connect_allowed=false
- DiagnosticsPanel 已集成到 ConfigPanel
- 所有网络操作 lab-disabled

**关键限制：**
- 真实 UDP socket 未打开
- 真实 MQTT TCP 未连接
- 真实 HEVC 解码未实现
- OfficialLocked 继续锁定
- 不连接真实官方服务器

## v3.7 Packaging + Lab Readiness + Diagnostics Export 状态

v3.7 建立了 Tauri 打包环境检查、实验室测试前置清单、诊断导出能力、发布前 QC 汇总：

- `scripts/qc/tauri-build-env-qc.mjs` — Tauri 构建环境 QC
- `scripts/qc/release-sanity-qc.mjs` — 发布前 sanity check
- `scripts/qc/full-local-qc-summary.mjs` — 完整本地 QC 汇总
- `src/state/diagnostics/diagnosticsExport.ts` — 诊断导出工具
- `src/state/diagnostics/diagnosticsSelfTest.ts` — 诊断自测工具
- `src/components/DiagnosticsPanel/DiagnosticsPanel.tsx` — 新增 Export / Copy 按钮
- `src/components/ConfigPanel/ConfigPanel.tsx` — 新增 Lab Readiness 区域
- `docs/qc/LAB_TEST_READINESS_CHECKLIST.md` — 实验室测试前置清单
- `docs/qc/DESKTOP_PACKAGING_QC.md` — 桌面打包 QC 文档
- `docs/qc/RELEASE_SANITY_CHECK.md` — 发布前 sanity check 文档
- `npm run qc:tauri-env` — 运行 Tauri 环境 QC
- `npm run qc:release-sanity` — 运行发布前 sanity check
- `npm run qc:full-local` — 运行完整本地 QC

**当前状态：**
- Diagnostics export 可用
- Lab readiness checklist 已建立
- Release sanity QC 已建立
- Tauri build env QC 已建立（系统依赖缺失只 warning）

**关键限制：**
- 真实 UDP socket 未打开
- 真实 MQTT TCP 未连接
- 真实 HEVC 解码未实现
- OfficialLocked 继续锁定
- 不连接真实官方服务器

## v3.8 Gated Rust Networking + Lab Safety Scan 状态

v3.8 开始建立真实 Rust socket 代码路径的"受控实验室骨架"：

- `src-tauri/src/network_guard.rs` — 新增 LabNetworkUnlockRequest / LabNetworkDecision
- `src-tauri/src/lab_env.rs` — RMUC_ALLOW_LAB_NETWORK 环境变量检查
- `src-tauri/src/udp_socket_lab_impl.rs` — Gated UDP bind（默认不执行）
- `src-tauri/src/mqtt_tcp_lab_impl.rs` — Gated TCP connect（默认不执行）
- `src-tauri/src/lib.rs` — 新增 3 个 evaluation commands
- `src/platform/tauri/labNetworkTypes.ts` — 新增 7 个 TS 类型
- `src/platform/tauri/tauriBridgeClient.ts` — 新增 3 个方法
- `src/components/ConfigPanel/ConfigPanel.tsx` — 新增 Lab env / gate evaluation 按钮
- `scripts/qc/network-gate-safety-qc.mjs` — 网络门禁安全 QC
- `npm run qc:network-gate` — 运行网络门禁安全 QC

**当前状态：**
- Gated socket code exists but is disabled by default
- RMUC_ALLOW_LAB_NETWORK 默认未设置
- 所有 evaluation 返回 blocked
- UI 只调用 evaluation，不提供真实 bind/connect 按钮

**关键限制：**
- 真实 UDP socket 默认不打开
- 真实 MQTT TCP 默认不连接
- 真实 HEVC 解码未实现
- OfficialLocked 继续锁定
- 不连接真实官方服务器

## v3.9 Manual Lab Harness + Tauri Build Environment Fix 状态

v3.9 建立了手动实验室网络测试框架和 Tauri 构建环境修复流程：

- `docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md` — 手动测试手册
- `docs/lab/LAB_TEST_LOG_TEMPLATE.md` — 测试日志模板
- `docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md` — 回滚计划
- `docs/platform/TAURI_UBUNTU_22_04_SETUP.md` — Ubuntu 22.04 安装指南
- `scripts/lab/manual-lab-env-check.mjs` — 检查 lab 环境变量
- `scripts/lab/manual-lab-preflight.mjs` — 实验室预检
- `scripts/qc/tauri-env-install-hint.mjs` — 安装提示脚本
- `npm run lab:env-check` — 运行 lab 环境检查
- `npm run lab:preflight` — 运行实验室预检
- `npm run qc:tauri-install-hint` — 获取安装提示

**当前状态：**
- Manual lab harness 已建立
- Tauri 环境修复指南已建立
- 所有 lab scripts 只做检查，不执行真实网络
- RMUC_ALLOW_LAB_NETWORK 默认未设置

**关键限制：**
- 真实 UDP socket 默认不打开
- 真实 MQTT TCP 默认不连接
- 真实 HEVC 解码未实现
- OfficialLocked 继续锁定
- 不连接真实官方服务器

## v4.0 Tauri Runtime Validation + Desktop RC Gate 状态

v4.0 验证了 Tauri 桌面运行环境，建立了 Desktop Release Candidate Gate：

- `scripts/qc/tauri-runtime-validation-qc.mjs` — Tauri 运行时验证脚本
- `scripts/qc/desktop-rc-gate-qc.mjs` — Desktop RC Gate 脚本
- `docs/platform/V4_0_TAURI_RUNTIME_DESKTOP_RC.md` — v4.0 版本说明
- `npm run qc:tauri-runtime` — 运行 Tauri 运行时验证
- `npm run qc:desktop-rc-gate` — 运行 Desktop RC Gate 检查

**当前状态：**
- Tauri 项目结构已就绪
- Rust/Cargo/WebKitGTK 未安装（WARNING）
- tauri:dev / tauri:build 未验证
- Desktop RC Gate 条件满足（环境依赖待安装）
- 前端 build 正常

**关键限制：**
- Rust/Cargo/WebKitGTK 缺失，无法执行 tauri:dev / tauri:build
- 真实 UDP socket 默认不打开
- 真实 MQTT TCP 默认不连接
- 真实 HEVC 解码未实现
- OfficialLocked 继续锁定
- 不连接真实官方服务器

## v4.1 Tauri Runtime Activation + Desktop Build Validation 状态

v4.1 修复了 Tauri/Rust 配置问题，验证了 tauri:build 能在 Ubuntu 22.04 上成功构建：

- `scripts/qc/tauri-actual-build-qc.mjs` — Tauri 实际构建验证脚本
- `docs/platform/V4_1_TAURI_RUNTIME_ACTIVATION.md` — v4.1 版本说明
- `npm run qc:tauri-actual-build` — 运行 Tauri 实际构建验证
- tauri.conf.json 修复（移除不兼容字段，RGBA icon）
- lib.rs 重构（commands 模块化，修复 E0255 宏冲突）
- tauri:build 成功（.deb / .rpm / .AppImage）

**当前状态：**
- Rust 1.96.0 / Cargo 1.96.0 已安装
- webkit2gtk-4.1 2.50.4 / javascriptcoregtk-4.1 2.50.4 已安装
- cargo check 通过（dead_code warnings）
- tauri:build 通过
- 所有 Tauri commands 仍为 dry-run
- 前端 build 正常

**关键限制：**
- 真实 UDP socket 默认不打开
- 真实 MQTT TCP 默认不连接
- 真实 HEVC 解码未实现
- OfficialLocked 继续锁定
- 不连接真实官方服务器

## v4.2 Official Protocol Confirmation + Official Candidate Schema 状态

v4.2 把现有官方 PDF 抽取、ProtoBuf 字段审计升级成可追溯的 official-candidate 协议确认体系：

- `docs/official/confirmation/OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md` — 40 个消息确认矩阵
- `docs/official/confirmation/OFFICIAL_TOPIC_CONFIRMATION_NOTES.md` — topic 确认说明
- `docs/official/confirmation/OFFICIAL_PROTO_CONFIRMATION_NOTES.md` — proto 确认说明
- `src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto` — 22 个消息 official-candidate schema
- `scripts/official/verify-official-confirmation-matrix.mjs` — 矩阵验证
- `scripts/official/verify-official-candidate-proto.mjs` — proto 验证
- `scripts/official/compare-dev-and-official-candidate-proto.mjs` — schema 比较
- `docs/protocol/V4_2_OFFICIAL_PROTOCOL_CONFIRMATION.md` — v4.2 版本说明
- `npm run official:matrix` — 运行矩阵验证
- `npm run official:candidate-proto` — 运行 proto 验证
- `npm run official:compare-schema` — 运行 schema 比较
- officialProtocolStatus.ts 从 20 个消息扩展到 36 个
- officialReadiness.ts 更精细的阻断原因
- topicRegistry.ts source 引用 confirmation matrix

**当前状态：**
- 40 个消息确认矩阵建立
- 33 个 FIELD_AUDITED, 4 个 CANDIDATE_ONLY, 1 个 UNVERIFIED, 1 个 NOT_APPLICABLE, 1 个 NOT_PROTOBUF
- official-candidate proto 包含 22 个消息
- 所有 topic 仍为 UNKNOWN / TODO_VERIFY
- canConnectOfficial 仍为 false

**关键限制：**
- official-candidate proto 不是官方 .proto 文件
- 所有 topic 未确认
- OfficialLocked 继续锁定
- 不连接真实官方服务器
- 真实 UDP/TCP/HEVC 仍未自动启用

## 下一阶段建议优先级

| 优先级 | 任务 | 预计版本 |
|--------|------|----------|
| P0 | 官方 topic 表核对 | v1.5 |
| P1 | 官方 .proto / ProtoCodec 实现 | v1.6 |
| P2 | officialMessageMapper 字段映射 | v1.6 |
| P3 | FakeMqttClient 测试面板 | v1.5 |
| P4 | UDP 图传 | v1.7+ |
