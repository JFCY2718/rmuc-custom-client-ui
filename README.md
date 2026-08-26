# RMUC 自定义客户端 UI

[![CI](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml)

RoboMaster 2026 超级对抗赛自定义客户端界面 —— React + TypeScript + Vite，通过 Tauri 打包为桌面应用。

> ⚠️ **项目状态：UI 原型 + 协议骨架，不能用于比赛。**
>
> Mock / DevOfficial / OfficialLocked 三模式运行框架已具备，但**官方真实连接未开放**：
> topic 表未经确认、ProtoBuf 编解码为占位实现、officialMessageMapper 未做真实字段映射。
> 详见 [docs/PROTOCOL_GAP_REGISTER.md](docs/PROTOCOL_GAP_REGISTER.md)。

---

## 快速开始

### 环境要求

| 依赖 | 版本 |
|------|------|
| Node.js | 22.x |
| npm | 10.x |
| Rust | 1.96+（仅桌面端需要） |

桌面端还需要 Tauri 的系统依赖，Ubuntu 22.04 安装步骤见
[docs/platform/TAURI_UBUNTU_22_04_SETUP.md](docs/platform/TAURI_UBUNTU_22_04_SETUP.md)。

### 运行

```bash
npm ci          # 安装依赖（严格按 package-lock.json）
npm run dev     # 浏览器开发模式，默认 http://localhost:5173
```

桌面端（需要 Rust 与 Tauri 系统依赖）：

```bash
npm run tauri:dev     # 桌面开发模式
npm run tauri:build   # 打包桌面应用
```

### 校验

```bash
npm run lint        # ESLint
npx tsc -b          # 类型检查（strict）
npm test            # 单元测试（vitest）
npm run build       # 类型检查 + 生产构建
npm run verify:all  # 运行 scripts/ 下全部 verify-*.mjs 协议/发布校验
```

以上全部由 CI 在每次 push 与 PR 时执行，另加 Tauri 后端的
`cargo fmt --check` / `cargo clippy -D warnings` / `cargo check`。
单个校验脚本也可以直接 `node scripts/<路径>` 运行。

---

## 运行模式

客户端有三种数据源模式，定义在
[`src/state/runtime/clientRuntime.ts`](src/state/runtime/clientRuntime.ts)：

| 模式 | 说明 | 是否联网 |
|------|------|----------|
| `mock` | 使用 Mock 数据生成器模拟比赛动态数据 | 否 |
| `dev_official` | FakeMqttClient + DevJsonProtoCodec，可注入消息调试协议链路 | 否 |
| `official_locked` | 真实官方连接的占位模式，topic/proto/mapper 未确认时**默认锁定** | 否 |

默认状态为 `mock`，且 `officialConnectionAllowed: false`。
任何真实网络连接都需要显式的实验室授权流程，见 `docs/lab/`。

---

## 目录结构

```
src/
  adapters/        数据源适配器（mock / devOfficial / officialMqttProto）
  commands/        内部指令抽象 CommandIntent
  components/      UI 组件（ConfigPanel / CommandArea / DiagnosticsPanel / ...）
  pages/           页面（TacticalDashboard / UiCustomizer）
  platform/tauri/  前端侧的 Tauri 桥接客户端与类型
  protocol/
    commands/      指令映射、频率限制
    mqtt/          MqttClientLike 抽象与各实现
    official/      官方协议状态、消息映射、实验室授权与诊断
    protobuf/      ProtoCodec 抽象、dev / official-candidate 编解码
  state/           zustand store 与状态模型
  ui/operatorHud/  操作手 HUD 的布局、告警、场景回放模型
src-tauri/         Rust 后端：网络守卫、MQTT/UDP 实验室通道
scripts/           协议证据与发布校验脚本
docs/              设计、协议、实验室、发布、评审文档
```

---

## 文档索引

| 主题 | 入口 |
|------|------|
| 协议差距清单（先看这个） | [docs/PROTOCOL_GAP_REGISTER.md](docs/PROTOCOL_GAP_REGISTER.md) |
| 官方协议核对基线 | [docs/OFFICIAL_BASELINE.md](docs/OFFICIAL_BASELINE.md) |
| Topic 审计 | [docs/OFFICIAL_TOPIC_AUDIT.md](docs/OFFICIAL_TOPIC_AUDIT.md) |
| 新人本地环境 | [docs/team/LOCAL_SETUP_FOR_TEAMMATES.md](docs/team/LOCAL_SETUP_FOR_TEAMMATES.md) |
| 团队交接 | [docs/team/TEAM_HANDOFF_GUIDE.md](docs/team/TEAM_HANDOFF_GUIDE.md) |
| 已知限制与阻塞项 | [docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md](docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md) |
| 不要改动的部分 | [docs/team/WHAT_NOT_TO_CHANGE.md](docs/team/WHAT_NOT_TO_CHANGE.md) |
| 实验室网络测试（需授权） | [docs/lab/](docs/lab/) |
| 版本路线图 | [docs/planning/COMPRESSED_VERSION_ROADMAP.md](docs/planning/COMPRESSED_VERSION_ROADMAP.md) |

---

## 安全约束

本项目在协议证据补齐前遵守以下硬性约束，修改代码时请勿绕过：

- **不连接真实官方服务器**。`official_locked` 模式不发起任何真实连接。
- **不伪造证据**。协议核对状态、操作手反馈等必须来自真实来源，不得用编造数据填充。
- 任何真实网络行为需要走 `docs/lab/` 下的授权与回滚流程。授权校验目前实现在前端
  `src/protocol/official/labAuthorizationVerifier.ts`；`src-tauri/src/network_guard.rs`
  里的后端侧判定函数**尚未接入任何 Tauri command**（只有门禁状态被透传给前端），
  详见该文件头部注释。

---

## 许可与第三方材料

源码与自撰文档以 [MIT](LICENSE) 许可发布。

仓库内 `docs/official/assets/pdfs/` 下的 RoboMaster / DJI 官方协议手册**并非本项目作品**，
版权归 DJI 大疆创新所有，仅作为协议核对的参考材料存放，不适用本仓库的 MIT 许可。
