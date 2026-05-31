# RMUC 自定义客户端 UI

> ⚠️ **当前项目状态**：已具备 Mock / DevOfficial / OfficialLocked 三模式运行框架，但 Official 真实连接仍未开放，**不能用于比赛**。

## 协议差距清单

当前协议实现度评估与待办事项详见：[docs/PROTOCOL_GAP_REGISTER.md](docs/PROTOCOL_GAP_REGISTER.md)

---

## 技术栈

React + TypeScript + Vite

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

## 官方资料基线

本项目的官方资料基线说明请参见：[docs/OFFICIAL_BASELINE.md](docs/OFFICIAL_BASELINE.md)

## v1.1 GameState / DataAdapter 架构

v1.1 建立了官方接入骨架，详见：[docs/V1_1_GAMESTATE_ADAPTER.md](docs/V1_1_GAMESTATE_ADAPTER.md)

## v1.2 Mock 数据迁移

v1.2 将 Mock 数据迁移到 GameState 数据模型，详见：[docs/V1_2_MOCK_GAMESTATE_MIGRATION.md](docs/V1_2_MOCK_GAMESTATE_MIGRATION.md)

## v1.3 命令映射调度骨架

v1.3 建立了 CommandIntent 到官方命令的映射层、频率限制和调度器骨架，详见：[docs/V1_3_COMMAND_MAPPING.md](docs/V1_3_COMMAND_MAPPING.md)

## v1.4 MQTT / ProtoBuf 占位层

v1.4 建立了 MQTT 和 ProtoBuf 的抽象接口与占位适配器，详见：[docs/V1_4_MQTT_PROTOBUF_SKELETON.md](docs/V1_4_MQTT_PROTOBUF_SKELETON.md)

## v1.5 官方 Topic 审计状态

v1.5 建立了官方协议核对状态表和审计文档：

- Topic 审计文档：[docs/OFFICIAL_TOPIC_AUDIT.md](docs/OFFICIAL_TOPIC_AUDIT.md)
- 协议核对状态数据：`src/protocol/official/officialProtocolStatus.ts`

## v1.6 ProtoBuf 工作流准备

v1.6 建立了 ProtoBuf 文件管理目录、生成流程占位和校验脚本：

- ProtoBuf 工作流文档：[docs/protocol/PROTOBUF_WORKFLOW.md](docs/protocol/PROTOBUF_WORKFLOW.md)
- 官方 .proto 目录：`src/protocol/protobuf/official/`（当前为空，需人工导入）
- 生成代码目录：`src/protocol/protobuf/generated/`

### 可用脚本

```bash
npm run protocol:check  # 检查官方 .proto 文件基线状态
```

## v1.7 GameState 全局状态扩展

v1.7 扩展了 GameState 数据模型，新增 GlobalUnitState（基地、前哨站、空中机器人、经济）：

- 详见：[docs/V1_7_GAMESTATE_GLOBAL_EXTENSION.md](docs/V1_7_GAMESTATE_GLOBAL_EXTENSION.md)

## v1.8 Dev Protocol Integration

v1.8 建立了开发调试用协议集成（FakeMqttClient、DevJsonProtoCodec、ProtocolDebugPanel）：

- 详见：[docs/V1_8_DEV_PROTOCOL_INTEGRATION.md](docs/V1_8_DEV_PROTOCOL_INTEGRATION.md)

## v2.0 Minimal Client Runtime

v2.0 建立了运行时数据源模式管理（Mock / DevOfficial / OfficialLocked 三模式）：

- 详见：[docs/V2_0_MINIMAL_CLIENT_RUNTIME.md](docs/V2_0_MINIMAL_CLIENT_RUNTIME.md)
- Runtime QA 验收：[docs/V2_0_RUNTIME_QA.md](docs/V2_0_RUNTIME_QA.md)

## v2.1 Official Protocol Asset Grounding

v2.1 建立了官方协议资料管理体系（审计工作表、资料清单、Grounding 工作流）：

- 详见：[docs/protocol/OFFICIAL_PROTOCOL_GROUNDING.md](docs/protocol/OFFICIAL_PROTOCOL_GROUNDING.md)
- 官方资料管理：[docs/official/](docs/official/)

### 可用脚本

```bash
npm run protocol:check       # 检查官方 .proto 文件基线状态
npm run protocol:assets      # 检查官方协议资料完整性
npm run protocol:field-audit # 检查 ProtoBuf 字段审计一致性
npm run protocol:dev-proto   # dev proto encode/decode smoke test
npm run protocol:dev-binary-flow # dev binary protocol integration test
npm run protocol:dev-mapper      # dev mapper coverage test
npm run protocol:dev-command     # dev command binary publish test
npm run protocol:readiness       # official readiness verification
npm run protocol:lab-gate        # official lab gate verification
npm run protocol:mqtt-eval       # mqtt client evaluation verification
npm run platform:tauri-check     # tauri bridge scaffold verification
npm run platform:tauri-shell     # tauri minimal shell verification
npm run platform:tauri-network   # tauri network bridge verification
npm run platform:video-scaffold  # video stream scaffold verification
npm run qc:desktop-runtime       # desktop runtime QC
npm run qc:tauri-env             # tauri build environment QC
npm run qc:release-sanity        # release sanity check
npm run qc:full-local            # full local QC summary
npm run qc:network-gate          # network gate safety QC
npm run qc:tauri-install-hint    # tauri install hint
npm run lab:env-check            # lab environment check
npm run lab:preflight            # lab preflight check
npm run tauri:dev                # 启动 Tauri 开发模式
npm run tauri:build              # 构建 Tauri 应用
```

## v2.2 Communication Protocol Extraction

v2.2 从 RoboMaster 2026 通信协议 V1.3.1 PDF 中抽取了自定义客户端协议信息：

- 详见：[docs/protocol/V2_2_COMMUNICATION_PROTOCOL_EXTRACTION.md](docs/protocol/V2_2_COMMUNICATION_PROTOCOL_EXTRACTION.md)
- 协议抽取文档：[docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md](docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md)
- 确认了 18 个 ProtoBuf message 的存在
- 抽取了 ID 编码规范、C# MQTT 示例、UDP HEVC 视频流协议
- 更新了 Topic / Proto / Mapper 审计工作表

**关键限制：** MQTT topic 字符串未明确、ProtoBuf 字段不完整、Mapper 未实现。Official 真实连接仍锁定。

## v2.4 ProtoBuf Toolchain Strategy

v2.4 建立了 ProtoBuf 工具链策略决策、schema 草案目录和字段审计校验脚本：

- 工具链策略文档：[docs/protocol/V2_4_PROTOBUF_TOOLCHAIN_STRATEGY.md](docs/protocol/V2_4_PROTOBUF_TOOLCHAIN_STRATEGY.md)
- schema 草案目录：`src/protocol/protobuf/schema-draft/`（dev + official-candidate）
- 字段审计校验脚本：`scripts/protocol/verify-protobuf-field-audit.mjs`

**策略决策：** 先使用 protobuf.js 作为验证工具链候选；dev schema 只用于本地验证；official schema 必须等官方 .proto 或严格人工复核后再进入正式 codec。

**⚠️ 当前不能用于比赛。** OfficialLocked 继续锁定，真实 ProtoCodec 仍未实现。

## v2.5 Dev Proto Candidate + Local Verification

v2.5 基于字段审计结果创建了 dev-only proto candidate，并使用 protobufjs 做本地 encode/decode 验证：

- dev proto：`src/protocol/protobuf/schema-draft/dev/rmuc_dev_candidate.proto`
- dev codec：`src/protocol/protobuf/dev/protobufJsDevCodec.ts`
- 详细说明：[docs/protocol/V2_5_DEV_PROTO_CODEC.md](docs/protocol/V2_5_DEV_PROTO_CODEC.md)

**⚠️ dev proto 不是官方 .proto，不得用于比赛。** OfficialLocked 继续锁定。

## v2.6 Dev Binary Protocol Integration

v2.6 将 dev protobuf codec 接入 DevOfficial 本地调试链路，支持 JSON/Protobuf codec 切换：

- codec 工厂：`src/protocol/protobuf/dev/createProtobufJsDevCodec.ts`
- ProtocolDebugPanel 支持 codec mode 切换
- 端到端集成测试：`scripts/protocol/verify-dev-official-binary-flow.mjs`
- 详细说明：[docs/protocol/V2_6_DEV_BINARY_PROTOCOL_INTEGRATION.md](docs/protocol/V2_6_DEV_BINARY_PROTOCOL_INTEGRATION.md)

**⚠️ 仍然不是官方 codec，不得用于比赛。** OfficialLocked 继续锁定。

## v2.7 Dev Mapper Coverage

v2.7 扩展了 officialMessageMapper 的 dev-only 字段覆盖，支持 13 个消息映射：

- dev normalizer：`src/protocol/official/devMessageNormalizer.ts`
- mapper 重构：`src/protocol/official/officialMessageMapper.ts`
- 覆盖率测试：`scripts/protocol/verify-dev-mapper-coverage.mjs`
- 详细说明：[docs/protocol/V2_7_DEV_MAPPER_COVERAGE.md](docs/protocol/V2_7_DEV_MAPPER_COVERAGE.md)

**⚠️ 所有映射均为 dev-only，不代表官方字段映射。不得用于比赛。** OfficialLocked 继续锁定。

## v2.8 Command Binary Publish

v2.8 将 C->S 指令链路从 CommandIntent 到 protobuf binary publish 跑通：

- 命令 normalizer：`src/protocol/commands/devCommandPayloadNormalizer.ts`
- 命令调度器增强：`src/protocol/commands/commandDispatcher.ts`
- 端到端测试：`scripts/protocol/verify-dev-command-binary-publish.mjs`
- 详细说明：[docs/protocol/V2_8_COMMAND_BINARY_PUBLISH.md](docs/protocol/V2_8_COMMAND_BINARY_PUBLISH.md)

**⚠️ 仍然不是官方协议，不得用于比赛。** OfficialLocked 继续锁定。ProjectileExchangeCommand_UNVERIFIED 已拦截。

## v2.9 Official Topic / QoS / Rate Guard

v2.9 建立了官方 topic、QoS、频率、方向的守卫层：

- Official Readiness 评估器：`src/protocol/official/officialReadiness.ts`
- Topic 注册表：`src/protocol/official/topicRegistry.ts`
- 命令频率策略：`src/protocol/official/ratePolicy.ts`
- Readiness 验证脚本：`scripts/protocol/verify-official-readiness.mjs`
- 详细说明：[docs/protocol/V2_9_OFFICIAL_TOPIC_RATE_GUARD.md](docs/protocol/V2_9_OFFICIAL_TOPIC_RATE_GUARD.md)

**⚠️ 当前 OfficialReadinessStatus = LOCKED，canConnectOfficial = false。所有 topic 未确认，不得 official connect。不得用于比赛。** OfficialLocked 继续锁定。

## v3.0 Official Adapter Lab Gate

v3.0 建立了 Official Adapter 的实验室接入门禁结构：

- Official Lab Gate：`src/state/runtime/officialLabGate.ts`
- DryRun MQTT 客户端：`src/protocol/mqtt/dryRunMqttClient.ts`
- Official adapter 工厂：`src/adapters/official/createOfficialAdapterFactory.ts`
- Lab Gate 验证脚本：`scripts/protocol/verify-official-lab-gate.mjs`
- 详细说明：[docs/protocol/V3_0_OFFICIAL_ADAPTER_LAB_GATE.md](docs/protocol/V3_0_OFFICIAL_ADAPTER_LAB_GATE.md)

**⚠️ 当前 Official Lab Gate 默认未启用，dryRunOnly=true。真实 MQTT client 尚未实现。不得用于比赛。** OfficialLocked 继续锁定。

## v3.1 MQTT Client Evaluation

v3.1 评估并建立了真实 MQTT client 的 lab-only 接入脚手架：

- MQTT client 评估文档：[docs/protocol/V3_1_MQTT_CLIENT_EVALUATION.md](docs/protocol/V3_1_MQTT_CLIENT_EVALUATION.md)
- MQTT client 状态评估：`src/protocol/mqtt/realMqttClientStatus.ts`
- MQTT.js adapter：`src/protocol/mqtt/mqttJsClientAdapter.ts`
- MQTT client 评估验证脚本：`scripts/protocol/verify-mqtt-client-evaluation.mjs`

**⚠️ 当前 mqtt.js 未安装，浏览器不支持原生 TCP，需要 WebSocket。真实 MQTT client 尚未启用。不得用于比赛。** OfficialLocked 继续锁定。

## v3.2 Tauri Bridge Feasibility

v3.2 验证并搭建了 Tauri/Rust bridge 的可行性脚手架：

- Tauri bridge 状态评估：`src/platform/tauri/tauriBridgeStatus.ts`
- Tauri bridge 客户端接口：`src/platform/tauri/tauriBridgeClient.ts`
- Tauri bridge scaffold 验证脚本：`scripts/protocol/verify-tauri-bridge-scaffold.mjs`
- 详细说明：[docs/platform/V3_2_TAURI_BRIDGE_FEASIBILITY.md](docs/platform/V3_2_TAURI_BRIDGE_FEASIBILITY.md)

**⚠️ 当前 Tauri 未初始化，浏览器模式不支持原生 TCP/UDP。真实 TCP/UDP 仍未实现。不得用于比赛。** OfficialLocked 继续锁定。

## v3.3 Tauri Minimal Desktop Shell

v3.3 初始化了最小 Tauri v2 桌面壳：

- Tauri 项目结构：`src-tauri/`
- Rust dry-run commands：`src-tauri/src/lib.rs`
- Tauri CLI：`npm run tauri:dev` / `npm run tauri:build`
- Tauri shell 验证脚本：`scripts/platform/verify-tauri-minimal-shell.mjs`
- 详细说明：[docs/platform/V3_3_TAURI_MINIMAL_DESKTOP_SHELL.md](docs/platform/V3_3_TAURI_MINIMAL_DESKTOP_SHELL.md)

**⚠️ 当前 Tauri 已初始化，但 Rust/Cargo 需要手动安装。真实 TCP/UDP 仍未实现。不得用于比赛。** OfficialLocked 继续锁定。

## v3.4 Tauri Network Bridge Dry-run Channels

v3.4 建立了 MQTT TCP、UDP 3334、HEVC 图传的 Rust bridge dry-run channels：

- Rust dry-run commands：`src-tauri/src/lib.rs`（5 个新 commands）
- 网络桥接类型：`src/platform/tauri/networkBridgeTypes.ts`
- 网络桥接验证脚本：`scripts/platform/verify-tauri-network-bridge.mjs`
- 详细说明：[docs/platform/V3_4_TAURI_NETWORK_BRIDGE_DRY_RUN.md](docs/platform/V3_4_TAURI_NETWORK_BRIDGE_DRY_RUN.md)

**⚠️ 当前所有 commands 只返回计划，不打开 socket。真实 TCP/UDP/HEVC 仍未实现。不得用于比赛。** OfficialLocked 继续锁定。

## v3.5 Video Stream State Placeholder

v3.5 建立了 UDP 3334 / HEVC 图传链路的前端数据模型、状态管理、占位 UI：

- 视频流状态定义：`src/state/video/videoStreamState.ts`
- Zustand 状态管理：`src/state/video/useVideoStreamStore.ts`
- Tauri event channel 类型：`src/platform/tauri/video/videoBridgeEvents.ts`
- React hook：`src/platform/tauri/video/useVideoBridgeEvents.ts`
- 占位 UI 面板：`src/components/VideoStreamPanel/VideoStreamPanel.tsx`
- Rust dry-run command：`src-tauri/src/lib.rs`（新增 `dry_run_video_event_payload`）
- 验证脚本：`scripts/platform/verify-video-stream-scaffold.mjs`
- 详细说明：[docs/platform/V3_5_VIDEO_STREAM_STATE_PLACEHOLDER.md](docs/platform/V3_5_VIDEO_STREAM_STATE_PLACEHOLDER.md)

**⚠️ 当前 UDP socket 未打开，HEVC 解码未实现，capability check 只是 hint。不得用于比赛。** OfficialLocked 继续锁定。

## v3.6 Desktop Runtime Guard + Diagnostics

v3.6 建立了桌面运行时安全门禁、Rust UDP/MQTT lab-disabled scaffold、日志与诊断基础：

- NetworkLabGuard：`src-tauri/src/network_guard.rs`
- UDP video lab scaffold：`src-tauri/src/udp_video_lab.rs`
- MQTT TCP lab scaffold：`src-tauri/src/mqtt_tcp_lab.rs`
- Rust commands：`src-tauri/src/lib.rs`（新增 6 个 commands）
- Lab network types：`src/platform/tauri/labNetworkTypes.ts`
- Bridge client 增强：`src/platform/tauri/tauriBridgeClient.ts`
- Diagnostics state：`src/state/diagnostics/diagnosticsState.ts`
- Diagnostics store：`src/state/diagnostics/useDiagnosticsStore.ts`
- Diagnostics panel：`src/components/DiagnosticsPanel/DiagnosticsPanel.tsx`
- QC 脚本：`scripts/qc/desktop-runtime-qc.mjs`
- 详细说明：[docs/platform/V3_6_DESKTOP_RUNTIME_GUARD_DIAGNOSTICS.md](docs/platform/V3_6_DESKTOP_RUNTIME_GUARD_DIAGNOSTICS.md)

**⚠️ 当前所有网络操作 lab-disabled，UDP/MQTT socket 未打开，HEVC 解码未实现。不得用于比赛。** OfficialLocked 继续锁定。

## v3.7 Packaging + Lab Readiness + Diagnostics Export

v3.7 建立了 Tauri 打包环境检查、实验室测试前置清单、诊断导出能力、发布前 QC 汇总：

- Tauri build env QC：`scripts/qc/tauri-build-env-qc.mjs`
- Release sanity QC：`scripts/qc/release-sanity-qc.mjs`
- Full local QC：`scripts/qc/full-local-qc-summary.mjs`
- Diagnostics export：`src/state/diagnostics/diagnosticsExport.ts`
- Diagnostics self-test：`src/state/diagnostics/diagnosticsSelfTest.ts`
- Lab readiness checklist：`docs/qc/LAB_TEST_READINESS_CHECKLIST.md`
- Desktop packaging QC：`docs/qc/DESKTOP_PACKAGING_QC.md`
- Release sanity check：`docs/qc/RELEASE_SANITY_CHECK.md`
- 详细说明：[docs/platform/V3_7_PACKAGING_LAB_READINESS_DIAGNOSTICS.md](docs/platform/V3_7_PACKAGING_LAB_READINESS_DIAGNOSTICS.md)

**⚠️ 当前仍不能用于比赛。所有网络操作 dry-run only。OfficialLocked 继续锁定。**

## v3.8 Gated Rust Networking + Lab Safety Scan

v3.8 开始建立真实 Rust socket 代码路径的"受控实验室骨架"，默认禁止所有真实网络操作：

- NetworkLabGuard 增强：`src-tauri/src/network_guard.rs`（新增 LabNetworkUnlockRequest / LabNetworkDecision）
- Lab env 检查：`src-tauri/src/lab_env.rs`（RMUC_ALLOW_LAB_NETWORK）
- Gated UDP bind：`src-tauri/src/udp_socket_lab_impl.rs`（默认不执行）
- Gated TCP connect：`src-tauri/src/mqtt_tcp_lab_impl.rs`（默认不执行）
- Rust commands：`src-tauri/src/lib.rs`（新增 3 个 evaluation commands）
- Lab network types：`src/platform/tauri/labNetworkTypes.ts`
- Bridge client 增强：`src/platform/tauri/tauriBridgeClient.ts`
- ConfigPanel 增强：新增 Lab env / gate evaluation 按钮
- Network gate safety QC：`scripts/qc/network-gate-safety-qc.mjs`
- 详细说明：[docs/platform/V3_8_GATED_RUST_NETWORKING.md](docs/platform/V3_8_GATED_RUST_NETWORKING.md)

**⚠️ Gated socket code exists but is disabled by default。当前仍不能用于比赛。OfficialLocked 继续锁定。**

## v3.9 Manual Lab Harness + Tauri Build Environment Fix

v3.9 建立了手动实验室网络测试框架和 Tauri 构建环境修复流程：

- Manual lab harness：`docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md`
- Lab test log template：`docs/lab/LAB_TEST_LOG_TEMPLATE.md`
- Lab network rollback plan：`docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md`
- Tauri Ubuntu 22.04 setup：`docs/platform/TAURI_UBUNTU_22_04_SETUP.md`
- Lab env check：`scripts/lab/manual-lab-env-check.mjs`
- Lab preflight：`scripts/lab/manual-lab-preflight.mjs`
- Tauri install hint：`scripts/qc/tauri-env-install-hint.mjs`
- 详细说明：[docs/platform/V3_9_MANUAL_LAB_HARNESS_TAURI_ENV.md](docs/platform/V3_9_MANUAL_LAB_HARNESS_TAURI_ENV.md)

**⚠️ 所有 lab scripts 只做检查，不执行真实网络。当前仍不能用于比赛。OfficialLocked 继续锁定。**

## v4.0 Tauri Runtime Validation + Desktop RC Gate

v4.0 验证了 Tauri 桌面运行环境，建立了 Desktop Release Candidate Gate：

- Tauri runtime validation QC：`scripts/qc/tauri-runtime-validation-qc.mjs`
- Desktop RC gate QC：`scripts/qc/desktop-rc-gate-qc.mjs`
- 详细说明：[docs/platform/V4_0_TAURI_RUNTIME_DESKTOP_RC.md](docs/platform/V4_0_TAURI_RUNTIME_DESKTOP_RC.md)

**⚠️ 当前仍不能用于比赛。OfficialLocked 继续锁定。**

## v4.1 Tauri Runtime Activation + Desktop Build Validation

v4.1 修复了 Tauri/Rust 配置问题，验证了 tauri:build 能在 Ubuntu 22.04 上成功构建：

- Tauri actual build QC：`scripts/qc/tauri-actual-build-qc.mjs`
- 修复：tauri.conf.json 兼容性、icon RGBA 格式、E0255 宏冲突、Cargo.toml crate-type
- 构建产物：.deb / .rpm / .AppImage
- 详细说明：[docs/platform/V4_1_TAURI_RUNTIME_ACTIVATION.md](docs/platform/V4_1_TAURI_RUNTIME_ACTIVATION.md)

**⚠️ 当前仍不能用于比赛。OfficialLocked 继续锁定。所有 commands 仍为 dry-run。**

## v4.2 Official Protocol Confirmation + Official Candidate Schema

v4.2 把现有官方 PDF 抽取、ProtoBuf 字段审计升级成可追溯的 official-candidate 协议确认体系：

- Official confirmation matrix：`docs/official/confirmation/OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md`
- Official-candidate proto：`src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto`
- Verification scripts：`npm run official:matrix`, `npm run official:candidate-proto`, `npm run official:compare-schema`
- 详细说明：[docs/protocol/V4_2_OFFICIAL_PROTOCOL_CONFIRMATION.md](docs/protocol/V4_2_OFFICIAL_PROTOCOL_CONFIRMATION.md)

**⚠️ official-candidate proto 不是官方 .proto 文件，不得用于比赛。当前仍不能用于比赛。OfficialLocked 继续锁定。**

## v4.3 Official-Candidate Codec + Mapper

v4.3 基于 official-candidate proto schema 构建了完整的 encode/decode/normalize/mapper 验证链路：

- Official-candidate codec：`src/protocol/protobuf/official-candidate/`
- Official-candidate normalizer：`src/protocol/official/officialCandidateMessageNormalizer.ts`
- Verification scripts：`npm run official:candidate-codec`, `npm run official:candidate-binary-flow`, `npm run official:candidate-mapper`
- 详细说明：[docs/protocol/V4_3_OFFICIAL_CANDIDATE_CODEC_MAPPER.md](docs/protocol/V4_3_OFFICIAL_CANDIDATE_CODEC_MAPPER.md)

**⚠️ official-candidate codec 不是官方 codec，不得用于比赛。当前仍不能用于比赛。OfficialLocked 继续锁定。**

## v4.4 Official Topic Evidence + Lab Unlock Criteria

v4.4 建立了 topic 证据链管理和 READY_FOR_LAB_TEST 解锁条件代码化：

- Topic evidence register：`docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md`
- Lab unlock criteria：`docs/official/confirmation/READY_FOR_LAB_TEST_CRITERIA.md`
- Unlock criteria report：`getOfficialUnlockCriteriaReport()` in `officialReadiness.ts`
- Verification scripts：`npm run official:topic-evidence`, `npm run official:unlock-criteria`, `npm run official:topic-safety`
- 详细说明：[docs/protocol/V4_4_OFFICIAL_TOPIC_EVIDENCE_UNLOCK_CRITERIA.md](docs/protocol/V4_4_OFFICIAL_TOPIC_EVIDENCE_UNLOCK_CRITERIA.md)

**⚠️ topic 仍未确认，canConnectOfficial 仍 false，不得用于比赛。OfficialLocked 继续锁定。**

## v4.5 Locked Desktop Lab Candidate

v4.5 将项目整理成锁定版桌面实验候选交付包：

- LabCandidateStatus 状态模型：`src/state/release/labCandidateStatus.ts`
- Release manifest：`docs/release/DESKTOP_LAB_CANDIDATE_MANIFEST.md`
- Operator dry-run runbook：`docs/release/OPERATOR_DRY_RUN_RUNBOOK.md`
- Rollback & recovery：`docs/release/LOCKED_CANDIDATE_ROLLBACK_AND_RECOVERY.md`
- Verification scripts：`npm run release:artifact-inventory`, `npm run release:locked-candidate`, `npm run release:locked-summary`
- 详细说明：[docs/release/V4_5_LOCKED_DESKTOP_LAB_CANDIDATE.md](docs/release/V4_5_LOCKED_DESKTOP_LAB_CANDIDATE.md)

**⚠️ Locked Desktop Lab Candidate 不等于 READY_FOR_LAB_TEST，不得用于比赛。OfficialLocked 继续锁定。**

## v4.6 Demo / Review Candidate Polish

v4.6 将项目整理成更适合演示、审查、交接的候选版本：

- ReviewCandidateStatus 状态模型：`src/state/review/reviewCandidateStatus.ts`
- Demo review script：`docs/review/DEMO_REVIEW_SCRIPT.md`
- Reviewer checklist：`docs/review/REVIEWER_CHECKLIST.md`
- Known limitations：`docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md`
- Artifact integrity report：`docs/release/ARTIFACT_INTEGRITY_REPORT.md`
- Verification scripts：`npm run review:demo-candidate`, `npm run review:summary`
- 详细说明：[docs/release/V4_6_DEMO_REVIEW_CANDIDATE.md](docs/release/V4_6_DEMO_REVIEW_CANDIDATE.md)

**⚠️ Demo / Review Candidate 不等于 READY_FOR_LAB_TEST，不得用于比赛。OfficialLocked 继续锁定。**

## v5.0.1 Evidence Gap Closure + v5.1 Entry Gate

v5.0.1 是补丁版本，用来收敛 v5.0.0 后暴露的证据缺口、修正后续压缩路线、建立 v5.1 入口条件检查：

- 证据缺口文档：[docs/official/v5/V5_0_1_EVIDENCE_GAP_CLOSURE.md](docs/official/v5/V5_0_1_EVIDENCE_GAP_CLOSURE.md)
- v5.1 入口检查脚本：`npm run official:v5-1-entry-gate`
- 压缩路线文档：[docs/planning/COMPRESSED_VERSION_ROADMAP.md](docs/planning/COMPRESSED_VERSION_ROADMAP.md)
- UDP 端口统一说明（6001 官方 vs 3334 旧规划）

**⚠️ 证据缺口补丁不等于 READY_FOR_LAB_TEST，不得用于比赛。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.4.6 Operator Feedback Triage + HUD Usability Fix Plan

v5.4.6 是操作手反馈整理与 UI 修改计划版本：

- Operator Feedback Result 模板：`docs/operator/OPERATOR_FEEDBACK_RESULT_V5_4_6.md`
- HUD Usability Issue Register：`docs/operator/HUD_USABILITY_ISSUE_REGISTER_V5_4_6.md`
- HUD Usability Fix Plan：`docs/operator/HUD_USABILITY_FIX_PLAN_V5_4_6.md`
- Preset Feedback Summary：`docs/operator/PRESET_FEEDBACK_SUMMARY_V5_4_6.md`
- Alert Priority Feedback Summary：`docs/operator/ALERT_PRIORITY_FEEDBACK_SUMMARY_V5_4_6.md`
- Feedback Triage 模型：`src/ui/operatorHud/operatorHudFeedbackTriage.ts`
- Issue Register 模型：`src/ui/operatorHud/operatorHudIssueRegister.ts`
- Fix Plan 模型：`src/ui/operatorHud/operatorHudFixPlan.ts`
- 验证脚本：`npm run review:v5-4-6-feedback-triage-docs`, `npm run review:v5-4-6-feedback-triage-models`, `npm run review:v5-4-6-no-real-network-no-fake-feedback`

**⚠️ 不伪造 operator feedback。没有人工反馈时不做 UI 修复。不接真实 MQTT/UDP。不比赛可用。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.4.5 Operator Review / HUD Usability Acceptance

v5.4.5 是操作手 UI 可用性验收版本：

- HUD Usability Acceptance Pack：`docs/operator/HUD_USABILITY_ACCEPTANCE_PACK_V5_4_5.md`
- 5-Minute Demo Script：`docs/operator/OPERATOR_5_MINUTE_DEMO_SCRIPT_V5_4_5.md`
- Scenario Playback Acceptance Checklist：`docs/operator/SCENARIO_PLAYBACK_ACCEPTANCE_CHECKLIST_V5_4_5.md`
- Preset Selection Guide：`docs/operator/PRESET_SELECTION_GUIDE_V5_4_5.md`
- Alert Priority Review Checklist：`docs/operator/ALERT_PRIORITY_REVIEW_CHECKLIST_V5_4_5.md`
- HUD Screenshot Checklist：`docs/operator/HUD_SCREENSHOT_CHECKLIST_V5_4_5.md`
- Operator Feedback Form：`docs/operator/OPERATOR_FEEDBACK_FORM_V5_4_5.md`
- Usability Review 模型：`src/ui/operatorHud/operatorHudUsabilityReview.ts`
- Acceptance Criteria 模型：`src/ui/operatorHud/operatorHudAcceptanceCriteria.ts`
- Feedback Form 模型：`src/ui/operatorHud/operatorHudFeedbackForm.ts`
- 验证脚本：`npm run review:v5-4-5-operator-usability-docs`, `npm run review:v5-4-5-usability-review-models`, `npm run review:v5-4-5-no-real-network`

**⚠️ 所有验收只基于 mock / dry-run 数据。不接真实 MQTT/UDP。不比赛可用。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.4.4 Operator HUD Scenario Playback + Preset Polish

v5.4.4 把 v5.4.3 的动态 HUD 预览升级成"操作手可评审的场景播放与布局预设打磨版本"：

- Scenario Playback 控制模型：`src/ui/operatorHud/operatorHudScenarioPlayback.ts`
- Mock Timeline：`src/ui/operatorHud/operatorHudTimeline.ts`
- Alert Priority：`src/ui/operatorHud/operatorHudAlertPriority.ts`
- Preset Review：`src/ui/operatorHud/operatorHudPresetReview.ts`
- OperatorHudPreview 场景播放 + 预设评审
- 验证脚本：`npm run review:v5-4-4-scenario-playback`, `npm run review:v5-4-4-alert-priority-preset-review`, `npm run review:v5-4-4-no-real-network`

**⚠️ 只使用 mock / dry-run 数据。不接真实 MQTT/UDP。不比赛可用。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.4.3 Operator HUD Data Binding + Mock Match State

v5.4.3 把 v5.4.2 的静态 Operator HUD Layout Preview 升级为"可演示的动态 HUD 预览"：

- Mock Match State 数据模型：`src/ui/operatorHud/operatorHudMockState.ts`
- HUD Data Binding：`src/ui/operatorHud/operatorHudDataBinding.ts`
- Alert Model：`src/ui/operatorHud/operatorHudAlerts.ts`
- Mock Scenarios：`src/ui/operatorHud/operatorHudMockScenarios.ts`
- OperatorHudPreview 动态预览：`src/components/OperatorHudPreview/OperatorHudPreview.tsx`
- 验证脚本：`npm run review:v5-4-3-hud-mock-state`, `npm run review:v5-4-3-hud-data-binding`, `npm run review:v5-4-3-no-real-network`

**⚠️ 只使用 mock / dry-run 数据。不接真实 MQTT/UDP。不比赛可用。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.4.2 Operator HUD Layout Preview

v5.4.2 把当前 UI 从"安全/诊断面板"升级为"操作手 HUD 预览界面"：

- Operator HUD Layout Preview：[docs/ui/OPERATOR_HUD_LAYOUT_PREVIEW_PLAN.md](docs/ui/OPERATOR_HUD_LAYOUT_PREVIEW_PLAN.md)
- Layout Preset Schema：[docs/ui/OPERATOR_HUD_LAYOUT_PRESET_SCHEMA.md](docs/ui/OPERATOR_HUD_LAYOUT_PRESET_SCHEMA.md)
- Frame / Scene Model：[docs/ui/OPERATOR_HUD_FRAME_SCENE_MODEL.md](docs/ui/OPERATOR_HUD_FRAME_SCENE_MODEL.md)
- Diagnostics Replay Preview：[docs/ui/DIAGNOSTICS_REPLAY_PREVIEW_PLAN.md](docs/ui/DIAGNOSTICS_REPLAY_PREVIEW_PLAN.md)
- 南航参考研究：[docs/research/NUAA_RM_UI_DESIGNER_REFERENCE_STUDY.md](docs/research/NUAA_RM_UI_DESIGNER_REFERENCE_STUDY.md)
- Operator HUD 数据模型：`src/ui/operatorHud/`
- OperatorHudPreview 组件：`src/components/OperatorHudPreview/OperatorHudPreview.tsx`
- 验证脚本：`npm run review:v5-4-2-operator-hud-preview`, `npm run review:v5-4-2-no-gpl-copy-no-real-network`

**⚠️ 只借鉴南航交互设计思想，不复制源码。不真实联网。不比赛可用。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.4.1 Handoff / No-Real-Network Wording Fix

v5.4.1 是文档同步补丁，修复 handoff / no-real-network 表述：

- 修复 CLAUDE.md 包含 v5.3.1
- 修复 HANDOFF 包含 no real network
- UI 第一阶段完成（v5.3.1），仍不得默认真实联网
- v5.4.0 Controlled Real Read-Only Lab Execution 已存在，但不得默认真实联网

**⚠️ v5.4.1 只是文档修复，不新增功能。仍不能比赛。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.4.0 Controlled Real Read-Only Lab Execution

v5.4.0 是受控真实只读实验室执行版本（用户已授权）：

- Controlled Real Execution Guide：[docs/lab/v5.4/CONTROLLED_REAL_EXECUTION_GUIDE.md](docs/lab/v5.4/CONTROLLED_REAL_EXECUTION_GUIDE.md)
- Lab Token Setup Guide：[docs/lab/v5.4/LAB_TOKEN_SETUP_GUIDE.md](docs/lab/v5.4/LAB_TOKEN_SETUP_GUIDE.md)
- Manual Execution Checklist：[docs/lab/v5.4/MANUAL_EXECUTION_CHECKLIST.md](docs/lab/v5.4/MANUAL_EXECUTION_CHECKLIST.md)
- Safety Rules：[docs/lab/v5.4/CONTROLLED_REAL_SAFETY_RULES.md](docs/lab/v5.4/CONTROLLED_REAL_SAFETY_RULES.md)
- Authorization Verifier：`src/protocol/official/labAuthorizationVerifier.ts`
- Controlled Real Execution：`src/protocol/official/controlledRealExecution.ts`
- Controlled Real Diagnostics：`src/protocol/official/controlledRealDiagnostics.ts`
- 验证脚本：`npm run lab:v5-4-controlled-real`, `npm run lab:v5-4-authorization`

**⚠️ 用户已授权。Claude Code 不执行真实网络。真实网络必须由用户手动触发。仍不能比赛。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.3.1 Operator Review + UI Freeze Acceptance Pack

v5.3.1 是 UI 验收与操作手交接冻结版本：

- UI Freeze Acceptance Pack：[docs/lab/v5.3.1/UI_FREEZE_ACCEPTANCE_PACK.md](docs/lab/v5.3.1/UI_FREEZE_ACCEPTANCE_PACK.md)
- Operator Review Guide：[docs/operator/OPERATOR_REVIEW_GUIDE_V5_3_1.md](docs/operator/OPERATOR_REVIEW_GUIDE_V5_3_1.md)
- Screenshot Checklist：[docs/review/UI_SCREENSHOT_CHECKLIST_V5_3_1.md](docs/review/UI_SCREENSHOT_CHECKLIST_V5_3_1.md)
- No-Real-Network UI Safety Checklist：[docs/review/NO_REAL_NETWORK_UI_SAFETY_CHECKLIST_V5_3_1.md](docs/review/NO_REAL_NETWORK_UI_SAFETY_CHECKLIST_V5_3_1.md)
- Teammate Handoff Checklist：[docs/team/V5_3_1_TEAMMATE_HANDOFF_CHECKLIST.md](docs/team/V5_3_1_TEAMMATE_HANDOFF_CHECKLIST.md)
- 验证脚本：`npm run review:v5-3-1-ui-freeze-acceptance`, `npm run review:v5-3-1-operator-handoff`, `npm run review:v5-3-1-no-real-network-ui`

**⚠️ UI 第一阶段完成。仍不能比赛。仍不真实联网。v5.4 需要用户明确授权实验室环境。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.3.0 Combined Manual Lab Dry-Run + Controlled Read-Only Candidate

v5.3.0 合并 dry-run UX polish、controlled read-only candidate、safety guard hardening：

- Combined Manual Lab Read-Only Candidate：[docs/lab/v5.3/COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md](docs/lab/v5.3/COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md)
- Dry-Run Preview：`src/protocol/official/labDryRunPreview.ts`
- Controlled Read-Only Lab：`src/protocol/official/controlledReadOnlyLab.ts`
- Controlled Read-Only Diagnostics：`src/protocol/official/controlledReadOnlyDiagnostics.ts`
- Controlled Read-Only Candidate：`src/protocol/official/controlledReadOnlyCandidate.ts`
- 验证脚本：`npm run lab:v5-3-combined-candidate`, `npm run lab:v5-3-dry-run-preview`, `npm run lab:v5-3-controlled-readonly`, `npm run lab:v5-3-no-real-network`

**⚠️ Controlled Read-Only Candidate 不等于真实联网，不得用于比赛。OfficialLocked 继续锁定。canConnectOfficial=false。No real network execution during development.**

## v5.2.1 Manual Lab Authorization Gate

v5.2.1 建立进入真实 manual lab 前必须满足的人工授权门禁、风险确认、回滚确认、会话记录和导出模板：

- Manual Lab Authorization Gate：[docs/lab/v5.2.1/MANUAL_LAB_AUTHORIZATION_GATE.md](docs/lab/v5.2.1/MANUAL_LAB_AUTHORIZATION_GATE.md)
- Manual Lab Authorization Checklist：[docs/lab/authorization/MANUAL_LAB_AUTHORIZATION_CHECKLIST.md](docs/lab/authorization/MANUAL_LAB_AUTHORIZATION_CHECKLIST.md)
- Lab Session Manifest Template：[docs/lab/session/LAB_SESSION_MANIFEST_TEMPLATE.md](docs/lab/session/LAB_SESSION_MANIFEST_TEMPLATE.md)
- Manual Lab Authorization Status：`src/protocol/official/manualLabAuthorization.ts`
- 验证脚本：`npm run lab:v5-2-1-authorization-gate`, `npm run lab:v5-2-1-no-authorization-no-network`, `npm run lab:v5-2-1-session-manifest`

**⚠️ Authorization Gate 不等于真实联网，不得用于比赛。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.2 Manual MQTT + UDP Video Lab Candidate Planning

v5.2 建立 manual lab candidate 的完整计划、runbook、diagnostics schema：

- Manual Lab Planning：[docs/official/v5/V5_2_MANUAL_MQTT_UDP_LAB_CANDIDATE_PLANNING.md](docs/official/v5/V5_2_MANUAL_MQTT_UDP_LAB_CANDIDATE_PLANNING.md)
- MQTT Manual Lab Runbook：[docs/lab/v5.2/MQTT_MANUAL_LAB_RUNBOOK.md](docs/lab/v5.2/MQTT_MANUAL_LAB_RUNBOOK.md)
- UDP 3334 Manual Lab Runbook：[docs/lab/v5.2/UDP_3334_MANUAL_LAB_RUNBOOK.md](docs/lab/v5.2/UDP_3334_MANUAL_LAB_RUNBOOK.md)
- No Real Network Safety Rules：[docs/lab/v5.2/NO_REAL_NETWORK_SAFETY_RULES.md](docs/lab/v5.2/NO_REAL_NETWORK_SAFETY_RULES.md)
- Lab Diagnostics Export Schema：[docs/lab/diagnostics/LAB_DIAGNOSTICS_EXPORT_SCHEMA_V5_2.md](docs/lab/diagnostics/LAB_DIAGNOSTICS_EXPORT_SCHEMA_V5_2.md)
- Manual Lab Readiness：`src/protocol/official/manualLabReadiness.ts`
- Manual Lab Diagnostics：`src/protocol/official/manualLabDiagnostics.ts`

**⚠️ Manual Lab Planning 不等于真实联网，不得用于比赛。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.1 Official Schema Alignment + Readiness UI Candidate

v5.1 基于官方通信协议 PDF 中的 Protobuf message definitions，对齐项目内 official-candidate schema：

- Schema Alignment Report：[docs/official/schema-alignment/OFFICIAL_SCHEMA_ALIGNMENT_REPORT_V5_1.md](docs/official/schema-alignment/OFFICIAL_SCHEMA_ALIGNMENT_REPORT_V5_1.md)
- Official Schema Alignment Status：`src/protocol/official/officialSchemaAlignment.ts`
- Readiness UI 更新：ConfigPanel 新增 v5.1 Schema Alignment 展示
- 验证脚本：`npm run official:v5-1-schema-alignment`, `npm run official:v5-1-readiness-ui`

**⚠️ Schema Alignment 不等于 READY_FOR_LAB_TEST，不得用于比赛。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v5.0 Official Topic / Proto Evidence Patch

v5.0 将官方文档中的协议证据正式纳入项目证据体系：

- 官方资产清单更新：[docs/official/assets/OFFICIAL_ASSET_INVENTORY.md](docs/official/assets/OFFICIAL_ASSET_INVENTORY.md)
- Topic Confirmation Patch：[docs/official/topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md](docs/official/topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md)
- Proto Source Report：[docs/official/proto-source/OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md](docs/official/proto-source/OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md)
- Official Evidence Status：`src/protocol/official/officialEvidenceStatus.ts`
- 验证脚本：`npm run official:topic-patch`, `npm run official:proto-source`, `npm run official:evidence-patch`

**⚠️ 证据补丁不等于 READY_FOR_LAB_TEST，不得用于比赛。OfficialLocked 继续锁定。canConnectOfficial=false。**

## v4.7 Team Handoff Candidate

v4.7 将项目整理成团队交接候选版本：

- 团队交接指南：[docs/team/TEAM_HANDOFF_GUIDE.md](docs/team/TEAM_HANDOFF_GUIDE.md)
- 本地环境配置：[docs/team/LOCAL_SETUP_FOR_TEAMMATES.md](docs/team/LOCAL_SETUP_FOR_TEAMMATES.md)
- 演示流程指南：[docs/team/DEMO_FLOW_FOR_REVIEW.md](docs/team/DEMO_FLOW_FOR_REVIEW.md)
- 已知限制：[docs/team/KNOWN_LIMITATIONS.md](docs/team/KNOWN_LIMITATIONS.md)
- 禁止修改清单：[docs/team/WHAT_NOT_TO_CHANGE.md](docs/team/WHAT_NOT_TO_CHANGE.md)
- UI/UX 冻结说明：[docs/team/UI_UX_FREEZE_NOTES.md](docs/team/UI_UX_FREEZE_NOTES.md)
- 验证脚本：`npm run team:handoff`

**⚠️ 团队交接候选不等于 READY_FOR_LAB_TEST，不得用于比赛。OfficialLocked 继续锁定。**

## Continuation / Handoff

如需继续开发，请参考：[docs/HANDOFF_TO_NEXT_CC_SESSION.md](docs/HANDOFF_TO_NEXT_CC_SESSION.md)

该文档已更新到 v5.2.1，包含：
- 当前版本状态（v5.2.1 Manual Lab Authorization Gate）
- 已完成里程碑摘要（v1.0.0 - v5.2.1）
- 绝对安全规则
- 关键目录结构
- 必跑验证命令（含 official:* / release:* / review:* / team:* / lab:* 脚本）
- 新会话启动指引
- 下一步建议：v5.2.2 Lab Dry-Run UX Polish 或 v5.3.0 Controlled Manual MQTT/UDP Receive Test Candidate（需用户明确授权）
- 压缩路线：[docs/planning/COMPRESSED_VERSION_ROADMAP.md](docs/planning/COMPRESSED_VERSION_ROADMAP.md)
