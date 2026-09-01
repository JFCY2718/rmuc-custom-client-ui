<div align="center">

# RMUC Custom Client UI

### RoboMaster 2026 超级对抗赛自定义客户端

[![CI](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react&logoColor=black)](https://react.dev/)
[![Tauri](https://img.shields.io/badge/Tauri-2.1-FFC131.svg?logo=tauri&logoColor=black)](https://tauri.app/)

**Real-time match monitoring and robot control for RoboMaster 2026**

Built with React + TypeScript + Tauri

<br>

[![中文](https://img.shields.io/badge/🇨🇳_中文-0B0E14?style=for-the-badge)](#中文)
[![English](https://img.shields.io/badge/🇬🇧_English-1E293B?style=for-the-badge)](#english)

</div>

---

## 中文

> ⚠️ **开发原型** — 尚未准备用于比赛。官方 MQTT 连接已锁定，等待协议确认。详见[协议缺口登记](docs/PROTOCOL_GAP_REGISTER.md)。

### 这是什么？

为 RoboMaster 2026 超级对抗赛参赛队伍打造的桌面应用，用于实时监控比赛状态、追踪机器人、发送战术指令。

**核心能力：**
- 🎮 实时比赛状态（阶段、倒计时、经济、事件流）
- 🤖 机器人仪表盘（所有单位的 HP、热量、弹药、能量）
- 🗺️ 交互式地图，点击标记战术指令
- 🔄 三种模式：模拟数据、协议调试、官方连接（锁定中）
- 🎨 可自定义 UI，支持方案导入导出
- 🔒 基于 Rust 的网络安全防护

---

### 🎯 数据源模式

| 模式 | 用途 | 网络 |
|------|------|------|
| **Mock** | 使用模拟动态数据开发 | 离线 |
| **DevOfficial** | 协议调试，可注入消息 | 离线 |
| **OfficialLocked** | 真实连接占位（等待协议确认） | 锁定 |

---

### 快速开始

**30 秒试用：**

```bash
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git && cd rmuc-custom-client-ui && npm ci && npm run dev
```

然后打开 http://localhost:5173

**桌面应用：**

```bash
npm run tauri:dev  # 原生窗口，性能更好
```

**第一次使用？** → 查看 [5 分钟快速上手指南](docs/USAGE_DEMO.md)

---

### 功能特性

| 功能 | 说明 |
|------|------|
| 🎮 **实时比赛状态** | 实时显示比赛阶段、倒计时、经济、事件流 |
| 🤖 **机器人仪表盘** | 所有单位（基地、哨兵、无人机、步兵）的 HP、热量、弹药、能量、模块状态 |
| 🗺️ **交互式地图** | 点击标记战术点位，通过 MQTT 向机器人分发指令 |
| 🔄 **三种数据模式** | **Mock**（模拟数据）、**DevOfficial**（协议调试）、**OfficialLocked**（等待确认） |
| 🎨 **UI 自定义** | 调整间距、透明度、圆角 — 保存并分享配置方案给队友 |
| 🔍 **协议调试器** | 注入测试消息、检查 normalizer 输出、验证编解码器行为 |
| 🔒 **网络安全** | 基于 Rust 的权限系统，防止未授权的官方连接 |
| 🚀 **桌面 & 浏览器** | 浏览器开发模式或 Tauri 原生应用 |

---

### 使用场景

<table>
<tr>
<td width="33%" valign="top">

**🎮 操作手**

实时监控你的机器人：
- HP 和热量警告
- 弹药计数
- 能量模块状态
- 自定义 HUD 布局

</td>
<td width="33%" valign="top">

**🗺️ 指挥**

战术全局视图：
- 全队状态
- 带单位位置的地图
- 事件流
- 点击标记指令

</td>
<td width="33%" valign="top">

**🔧 开发者**

协议测试：
- DevOfficial 模式
- 消息注入
- Normalizer 调试
- 安全实验室流程

</td>
</tr>
</table>

---

### 文档

#### 🚀 入门指南
| 文档 | 说明 |
|------|------|
| [📖 使用演示](docs/USAGE_DEMO.md) | **从这里开始** — 5 分钟快速上手 |
| [🏗️ 架构设计](ARCHITECTURE.md) | 系统设计、数据流、抽象层 |
| [🤝 贡献指南](CONTRIBUTING.md) | 开发工作流和代码规范 |

#### 🔌 协议与集成
| 文档 | 说明 |
|------|------|
| [⚠️ 协议缺口](docs/PROTOCOL_GAP_REGISTER.md) | **重要** — 为什么官方模式被锁定 |
| [📋 官方基线](docs/OFFICIAL_BASELINE.md) | V2.0.0 协议基线 |
| [🔍 Topic 审计](docs/OFFICIAL_TOPIC_AUDIT.md) | MQTT topic 验证状态 |

#### 👥 团队资源
| 文档 | 说明 |
|------|------|
| [💻 本地配置](docs/team/LOCAL_SETUP_FOR_TEAMMATES.md) | 队友环境配置指南 |
| [📦 团队交接](docs/team/TEAM_HANDOFF_GUIDE.md) | 知识转移指南 |
| [🚫 不要改动](docs/team/WHAT_NOT_TO_CHANGE.md) | 冻结的接口契约 |

---

### 贡献

我们欢迎贡献！请遵循以下步骤：

**开始之前：**
1. 📖 阅读 [CONTRIBUTING.md](CONTRIBUTING.md#中文) 了解工作流和规范
2. 🚫 查看 [不要改动的内容](docs/team/WHAT_NOT_TO_CHANGE.md) 了解冻结的契约
3. 💬 对于重大功能，请先开 issue 讨论

**开发工作流：**

```bash
# Fork 并克隆
git clone https://github.com/YOUR_USERNAME/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui

# 创建功能分支
git checkout -b feat/your-feature-name

# 做出更改并验证
npm run verify:all  # 必须通过

# 按规范提交
git commit -m "feat: 添加你的功能"

# 推送并开 PR
git push origin feat/your-feature-name
```

**提交规范：** `feat:` `fix:` `docs:` `test:` `refactor:` `chore:`

---

### 学习资源

**RoboMaster 新手？**
- [RoboMaster 官网](https://www.robomaster.com/) — 比赛规则
- [DJI 开发者](https://developer.dji.com/robomaster) — SDK 和协议

**技术栈新手？**
- [React 19 文档](https://react.dev/)
- [TypeScript 手册](https://www.typescriptlang.org/docs/)
- [Tauri 文档](https://tauri.app/v2/)
- [Zustand 状态管理](https://zustand-demo.pmnd.rs/)

**项目概念：**
- [协议层设计](ARCHITECTURE.md#protocol-layer)
- [适配器模式](ARCHITECTURE.md#adapter-layer)
- [安全防护系统](docs/lab/)

---

### 支持

**🐛 发现 Bug？** → [提交 Issue](https://github.com/JFCY2718/rmuc-custom-client-ui/issues/new)

**💡 功能建议？** → [开启讨论](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions)

**📖 需要帮助？** → 查看 [使用演示](docs/USAGE_DEMO.md) 或 [已知限制](docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md)

---

### 许可证

MIT License - 详见 [LICENSE](LICENSE)

---

<div align="center">

**用 ❤️ 为 RoboMaster 2026 打造**

[⭐ Star 本仓库](https://github.com/JFCY2718/rmuc-custom-client-ui) · [报告 Bug](https://github.com/JFCY2718/rmuc-custom-client-ui/issues) · [讨论区](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions)

</div>

---
---

## English

> ⚠️ **Development Prototype** — Not ready for competition use. Official MQTT connection locked pending protocol confirmation. See [Protocol Gaps](docs/PROTOCOL_GAP_REGISTER.md) for details.

### What is this?

A desktop application for RoboMaster 2026 University Championship teams to monitor match status, track robots, and send tactical commands in real time.

**Key capabilities:**
- 🎮 Live match status (game phase, countdown, economy, events)
- 🤖 Robot dashboard (HP, heat, ammo, power for all units)
- 🗺️ Interactive map with click-to-mark tactical commands
- 🔄 Three modes: Mock data, Protocol debugging, Official connection (locked)
- 🎨 Customizable UI with profile import/export
- 🔒 Rust-based network safety guard

---

### 🎯 Data Source Modes

| Mode | Use Case | Network |
|------|----------|---------|
| **Mock** | Development with simulated dynamic data | Offline |
| **DevOfficial** | Protocol debugging with message injection | Offline |
| **OfficialLocked** | Real connection placeholder (pending protocol confirmation) | Locked |

---

### Quick Start

**Try in 30 seconds:**

```bash
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git && cd rmuc-custom-client-ui && npm ci && npm run dev
```

Then open http://localhost:5173

**Desktop app:**

```bash
npm run tauri:dev  # Native window with better performance
```

**First time?** → Check out the [5-minute walkthrough](docs/USAGE_DEMO.md)

---

### Features

| Feature | Description |
|---------|-------------|
| 🎮 **Real-time Match Status** | Live game phase, countdown, economy, and event stream |
| 🤖 **Robot Dashboard** | HP, heat, ammo, power, and module status for all units (base, sentry, drones, infantry) |
| 🗺️ **Interactive Map** | Click to mark tactical points, dispatches MQTT commands to robots |
| 🔄 **Three Data Modes** | **Mock** (simulated), **DevOfficial** (protocol debugging), **OfficialLocked** (pending confirmation) |
| 🎨 **UI Customization** | Adjust spacing, opacity, border radius — save and share profiles with teammates |
| 🔍 **Protocol Debugger** | Inject test messages, inspect normalizer output, verify codec behavior |
| 🔒 **Network Safety** | Rust-based permission system prevents unauthorized official connections |
| 🚀 **Desktop & Web** | Run in browser (dev) or as native app (Tauri) |

---

### Use Cases

<table>
<tr>
<td width="33%" valign="top">

**🎮 For Operators**

Monitor your robot in real time:
- HP and heat warnings
- Ammo count
- Power module status
- Custom HUD layouts

</td>
<td width="33%" valign="top">

**🗺️ For Commanders**

Tactical overview:
- Full team status
- Map with unit positions
- Event stream
- Click-to-mark commands

</td>
<td width="33%" valign="top">

**🔧 For Developers**

Protocol testing:
- DevOfficial mode
- Message injection
- Normalizer debugging
- Safe lab procedures

</td>
</tr>
</table>

---

### Documentation

#### 🚀 Getting Started
| Document | Description |
|----------|-------------|
| [📖 Usage Demo](docs/USAGE_DEMO.md) | **Start here** — 5-minute walkthrough |
| [🏗️ Architecture](ARCHITECTURE.md) | System design, data flow, abstractions |
| [🤝 Contributing](CONTRIBUTING.md) | Development workflow and code standards |

#### 🔌 Protocol & Integration
| Document | Description |
|----------|-------------|
| [⚠️ Protocol Gaps](docs/PROTOCOL_GAP_REGISTER.md) | **Critical** — Why official mode is locked |
| [📋 Official Baseline](docs/OFFICIAL_BASELINE.md) | V2.0.0 protocol baseline |
| [🔍 Topic Audit](docs/OFFICIAL_TOPIC_AUDIT.md) | MQTT topic verification status |

#### 👥 Team Resources
| Document | Description |
|----------|-------------|
| [💻 Local Setup](docs/team/LOCAL_SETUP_FOR_TEAMMATES.md) | Environment setup for teammates |
| [📦 Team Handoff](docs/team/TEAM_HANDOFF_GUIDE.md) | Knowledge transfer guide |
| [🚫 What Not to Change](docs/team/WHAT_NOT_TO_CHANGE.md) | Frozen contracts |

---

### Contributing

We welcome contributions! Please follow these steps:

**Before You Start:**
1. 📖 Read [CONTRIBUTING.md](CONTRIBUTING.md) for workflow and standards
2. 🚫 Check [What Not to Change](docs/team/WHAT_NOT_TO_CHANGE.md) for frozen contracts
3. 💬 For major features, open an issue first

**Development Workflow:**

```bash
# Fork and clone
git clone https://github.com/YOUR_USERNAME/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui

# Create feature branch
git checkout -b feat/your-feature-name

# Make changes and verify
npm run verify:all  # Must pass

# Commit with convention
git commit -m "feat: add your feature"

# Push and open PR
git push origin feat/your-feature-name
```

**Commit Convention:** `feat:` `fix:` `docs:` `test:` `refactor:` `chore:`

---

### Learning Resources

**New to RoboMaster?**
- [RoboMaster Official](https://www.robomaster.com/) — Competition rules
- [DJI Developer](https://developer.dji.com/robomaster) — SDK and protocol

**New to the Tech Stack?**
- [React 19 Docs](https://react.dev/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Tauri Docs](https://tauri.app/v2/)
- [Zustand State Management](https://zustand-demo.pmnd.rs/)

**Project Concepts:**
- [Protocol Layer Design](ARCHITECTURE.md#protocol-layer)
- [Adapter Pattern](ARCHITECTURE.md#adapter-layer)
- [Safety Guard System](docs/lab/)

---

### Support

**🐛 Found a Bug?** → [Open an issue](https://github.com/JFCY2718/rmuc-custom-client-ui/issues/new)

**💡 Feature Request?** → [Start a discussion](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions)

**📖 Need Help?** → Check [Usage Demo](docs/USAGE_DEMO.md) or [Known Limitations](docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md)

---

### License

MIT License - see [LICENSE](LICENSE) for details

---

<div align="center">

**Built with ❤️ for RoboMaster 2026**

[⭐ Star this repo](https://github.com/JFCY2718/rmuc-custom-client-ui) · [Report Bug](https://github.com/JFCY2718/rmuc-custom-client-ui/issues) · [Discussions](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions)

</div>

---
---

## 中文

> ⚠️ **开发原型** — 尚未准备用于比赛。官方 MQTT 连接已锁定，等待协议确认。详见[协议缺口登记](docs/PROTOCOL_GAP_REGISTER.md)。

### 这是什么？

为 RoboMaster 2026 超级对抗赛参赛队伍打造的桌面应用，用于实时监控比赛状态、追踪机器人、发送战术指令。

**核心能力：**
- 🎮 实时比赛状态（阶段、倒计时、经济、事件流）
- 🤖 机器人仪表盘（所有单位的 HP、热量、弹药、能量）
- 🗺️ 交互式地图，点击标记战术指令
- 🔄 三种模式：模拟数据、协议调试、官方连接（锁定中）
- 🎨 可自定义 UI，支持方案导入导出
- 🔒 基于 Rust 的网络安全防护

### 快速开始

**30 秒试用：**

```bash
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git && cd rmuc-custom-client-ui && npm ci && npm run dev
```

然后打开 http://localhost:5173

**桌面应用：**

```bash
npm run tauri:dev  # 原生窗口，性能更好
```

**第一次使用？** → 查看 [5 分钟快速上手指南](docs/USAGE_DEMO.md)

---

### 功能特性

| 功能 | 说明 |
|------|------|
| 🎮 **实时比赛状态** | 实时显示比赛阶段、倒计时、经济、事件流 |
| 🤖 **机器人仪表盘** | 所有单位（基地、哨兵、无人机、步兵）的 HP、热量、弹药、能量、模块状态 |
| 🗺️ **交互式地图** | 点击标记战术点位，通过 MQTT 向机器人分发指令 |
| 🔄 **三种数据模式** | **Mock**（模拟数据）、**DevOfficial**（协议调试）、**OfficialLocked**（等待确认） |
| 🎨 **UI 自定义** | 调整间距、透明度、圆角 — 保存并分享配置方案给队友 |
| 🔍 **协议调试器** | 注入测试消息、检查 normalizer 输出、验证编解码器行为 |
| 🔒 **网络安全** | 基于 Rust 的权限系统，防止未授权的官方连接 |
| 🚀 **桌面 & 浏览器** | 浏览器开发模式或 Tauri 原生应用 |

---

### 使用场景

<table>
<tr>
<td width="33%" valign="top">

**🎮 操作手**

实时监控你的机器人：
- HP 和热量警告
- 弹药计数
- 能量模块状态
- 自定义 HUD 布局

</td>
<td width="33%" valign="top">

**🗺️ 指挥**

战术全局视图：
- 全队状态
- 带单位位置的地图
- 事件流
- 点击标记指令

</td>
<td width="33%" valign="top">

**🔧 开发者**

协议测试：
- DevOfficial 模式
- 消息注入
- Normalizer 调试
- 安全实验室流程

</td>
</tr>
</table>

---

### 文档

#### 🚀 入门指南
| 文档 | 说明 |
|------|------|
| [📖 使用演示](docs/USAGE_DEMO.md) | **从这里开始** — 5 分钟快速上手 |
| [🏗️ 架构设计](ARCHITECTURE.md) | 系统设计、数据流、抽象层 |
| [🤝 贡献指南](CONTRIBUTING.md) | 开发工作流和代码规范 |

#### 🔌 协议与集成
| 文档 | 说明 |
|------|------|
| [⚠️ 协议缺口](docs/PROTOCOL_GAP_REGISTER.md) | **重要** — 为什么官方模式被锁定 |
| [📋 官方基线](docs/OFFICIAL_BASELINE.md) | V2.0.0 协议基线 |
| [🔍 Topic 审计](docs/OFFICIAL_TOPIC_AUDIT.md) | MQTT topic 验证状态 |

#### 👥 团队资源
| 文档 | 说明 |
|------|------|
| [💻 本地配置](docs/team/LOCAL_SETUP_FOR_TEAMMATES.md) | 队友环境配置指南 |
| [📦 团队交接](docs/team/TEAM_HANDOFF_GUIDE.md) | 知识转移指南 |
| [🚫 不要改动](docs/team/WHAT_NOT_TO_CHANGE.md) | 冻结的接口契约 |

---

### 贡献

我们欢迎贡献！请遵循以下步骤：

**开始之前：**
1. 📖 阅读 [贡献指南](CONTRIBUTING.md) 了解工作流和规范
2. 🚫 查看 [不要改动的内容](docs/team/WHAT_NOT_TO_CHANGE.md) 了解冻结的契约
3. 💬 对于重大功能，请先开 issue 讨论

**开发工作流：**

```bash
# Fork 并克隆
git clone https://github.com/YOUR_USERNAME/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui

# 创建功能分支
git checkout -b feat/your-feature-name

# 做出更改并验证
npm run verify:all  # 必须通过

# 按规范提交
git commit -m "feat: 添加你的功能"

# 推送并开 PR
git push origin feat/your-feature-name
```

**提交规范：** `feat:` `fix:` `docs:` `test:` `refactor:` `chore:`

---

### 学习资源

**RoboMaster 新手？**
- [RoboMaster 官网](https://www.robomaster.com/) — 比赛规则
- [DJI 开发者](https://developer.dji.com/robomaster) — SDK 和协议

**技术栈新手？**
- [React 19 文档](https://react.dev/)
- [TypeScript 手册](https://www.typescriptlang.org/docs/)
- [Tauri 文档](https://tauri.app/v2/)
- [Zustand 状态管理](https://zustand-demo.pmnd.rs/)

**项目概念：**
- [协议层设计](ARCHITECTURE.md#protocol-layer)
- [适配器模式](ARCHITECTURE.md#adapter-layer)
- [安全防护系统](docs/lab/)

---

### 支持

**🐛 发现 Bug？** → [提交 Issue](https://github.com/JFCY2718/rmuc-custom-client-ui/issues/new)

**💡 功能建议？** → [开启讨论](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions)

**📖 需要帮助？** → 查看 [使用演示](docs/USAGE_DEMO.md) 或 [已知限制](docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md)

---

### 许可证

MIT License - 详见 [LICENSE](LICENSE)

---

<div align="center">

**用 ❤️ 为 RoboMaster 2026 打造**

[⭐ Star 本仓库](https://github.com/JFCY2718/rmuc-custom-client-ui) · [报告 Bug](https://github.com/JFCY2718/rmuc-custom-client-ui/issues) · [讨论区](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions)

</div>

Full walkthrough: [docs/USAGE_DEMO.md](docs/USAGE_DEMO.md)

---

### 📋 Prerequisites

| Tool | Version | Required For |
|------|---------|--------------|
| Node.js | 22.x | All modes |
| npm | 10.x | All modes |
| Rust | 1.96+ | Desktop builds only |

For desktop builds, Tauri requires system dependencies. Ubuntu 22.04 setup: [docs/platform/TAURI_UBUNTU_22_04_SETUP.md](docs/platform/TAURI_UBUNTU_22_04_SETUP.md)

### 🔧 Standard Installation

```bash
# Clone the repository
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui

# Install dependencies (strict lock file)
npm ci

# Start development server (browser mode)
npm run dev
```

### Desktop Mode

```bash
# Development (hot reload)
npm run tauri:dev

# Production build
npm run tauri:build
```

### Verification

```bash
npm run lint          # ESLint
npx tsc -b            # TypeScript strict type check
npm test              # Unit tests (vitest)
npm run build         # Type check + production build
npm run verify:all    # Run all protocol/release verification scripts
```

All checks run automatically in CI on every push and PR, plus Rust backend checks (`cargo fmt --check`, `cargo clippy -D warnings`, `cargo check`).

---

## 🎯 Use Cases

### For Operators 操作手
- Real-time robot status monitoring during matches
- Quick access to critical metrics (HP, ammo, heat)
- Custom HUD layouts for different robot roles

### For Commanders 指挥
- Full team overview on tactical map
- Event stream monitoring for strategic decisions
- Command dispatch with map markers

### For Developers 开发者
- Protocol debugging with DevOfficial mode
- Message injection for testing normalizers
- Lab-safe network testing procedures

---

## 🎯 Data Source Modes

Defined in [`src/state/runtime/clientRuntime.ts`](src/state/runtime/clientRuntime.ts):

| Mode | Description | Network |
|------|-------------|---------|
| `mock` | Simulated match data with dynamic state generation | No |
| `dev_official` | FakeMqttClient + DevJsonProtoCodec for protocol debugging | No |
| `official_locked` | Real official connection placeholder — **locked by default** pending topic/proto/mapper confirmation | No |

Default mode is `mock` with `officialConnectionAllowed: false`. Any real network operations require explicit lab authorization (see `docs/lab/`).

---

## 📁 Project Structure

```
src/
├── adapters/           # Data source adapters (mock / devOfficial / officialMqttProto)
├── components/         # React components (ConfigPanel / VideoStreamPanel / ...)
├── protocol/           # Protocol layer
│   ├── mqtt/           # MQTT client abstractions & implementations
│   ├── official/       # Official protocol status, message mappers, lab authorization
│   └── protobuf/       # ProtoCodec abstraction, dev / official-candidate codecs
├── state/              # Zustand stores & state models
└── ui/operatorHud/     # Operator HUD layout, alerts, scenario replay

src-tauri/              # Rust backend: network guard, MQTT/UDP lab channels
scripts/                # Protocol evidence & release verification scripts
docs/                   # Design docs, protocol specs, lab procedures, review notes
```

---

## 📚 Documentation

### 🚀 Getting Started
| Document | Description |
|----------|-------------|
| [📖 Usage Demo](docs/USAGE_DEMO.md) | **Start here** — 5-minute walkthrough with examples |
| [🏗️ Architecture](ARCHITECTURE.md) | System design, data flow, abstractions |
| [🤝 Contributing](CONTRIBUTING.md) | Development workflow and code standards |

### 🔌 Protocol & Integration
| Document | Description |
|----------|-------------|
| [⚠️ Protocol Gaps](docs/PROTOCOL_GAP_REGISTER.md) | **Critical** — Why official mode is locked |
| [📋 Official Baseline](docs/OFFICIAL_BASELINE.md) | V2.0.0 protocol baseline |
| [🔍 Topic Audit](docs/OFFICIAL_TOPIC_AUDIT.md) | MQTT topic verification status |

### 👥 Team Resources
| Document | Description |
|----------|-------------|
| [💻 Local Setup](docs/team/LOCAL_SETUP_FOR_TEAMMATES.md) | Environment setup for teammates |
| [📦 Team Handoff](docs/team/TEAM_HANDOFF_GUIDE.md) | Knowledge transfer guide |
| [🚫 What Not to Change](docs/team/WHAT_NOT_TO_CHANGE.md) | Frozen contracts |

### 🧪 Testing & Lab
| Document | Description |
|----------|-------------|
| [🔬 Lab Procedures](docs/lab/) | Network testing authorization flow |
| [⚡ Known Limitations](docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md) | Current blockers and workarounds |
| [🗺️ Version Roadmap](docs/planning/COMPRESSED_VERSION_ROADMAP.md) | Feature timeline |

---

## 🔒 Safety Constraints

This project enforces strict constraints pending protocol evidence completion. **Do not bypass these when modifying code:**

- **No real official server connections.** `official_locked` mode does not initiate any real connections.
- **No fabricated evidence.** Protocol verification status and operator feedback must come from real sources — do not fill with fabricated data.
- Any real network operations require authorization flow documented in `docs/lab/`.
- Authorization verification is currently implemented in frontend `src/protocol/official/labAuthorizationVerifier.ts`. Backend guard functions in `src-tauri/src/network_guard.rs` are **not yet wired to any Tauri commands** (only guard state is passed to frontend) — see file header comments.

---

## 🤝 Contributing

We welcome contributions! Please follow these steps:

### Before You Start
1. 📖 Read [CONTRIBUTING.md](CONTRIBUTING.md) — Development workflow and standards
2. 🚫 Check [docs/team/WHAT_NOT_TO_CHANGE.md](docs/team/WHAT_NOT_TO_CHANGE.md) — Frozen contracts
3. 💬 For major features, open an issue first to discuss the design

### Development Workflow
```bash
# 1. Fork and clone
git clone https://github.com/YOUR_USERNAME/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui

# 2. Create feature branch
git checkout -b feat/your-feature-name

# 3. Make changes and verify
npm run verify:all  # Must pass before submitting

# 4. Commit with convention
git commit -m "feat: add your feature description"

# 5. Push and open PR
git push origin feat/your-feature-name
```

### Commit Convention
- `feat:` — New features
- `fix:` — Bug fixes
- `docs:` — Documentation updates
- `test:` — Test additions or fixes
- `refactor:` — Code restructuring
- `chore:` — Maintenance tasks

### What We Look For
- ✅ All checks pass (`npm run verify:all`)
- ✅ Clear PR description with context
- ✅ No breaking changes to frozen contracts
- ✅ Tests for new features (when applicable)

---

## 🎓 Learning Resources

### New to RoboMaster?
- [RoboMaster Official Site](https://www.robomaster.com/) — Competition rules and specifications
- [DJI Developer](https://developer.dji.com/robomaster) — Official SDK and protocol documentation

### New to the Tech Stack?
- [React 19 Docs](https://react.dev/) — UI framework we use
- [TypeScript Handbook](https://www.typescriptlang.org/docs/) — Type system guide
- [Tauri Docs](https://tauri.app/v2/) — Desktop app framework
- [Zustand](https://zustand-demo.pmnd.rs/) — State management library

### Project-Specific Concepts
- [Protocol Layer Design](ARCHITECTURE.md#protocol-layer) — How we handle MQTT + Protobuf
- [Adapter Pattern](ARCHITECTURE.md#adapter-layer) — Multi-source data abstraction
- [Safety Guard System](docs/lab/) — Network operation authorization

---

## 📄 License

Source code and authored documentation are released under [MIT License](LICENSE).

**Note:** RoboMaster / DJI official protocol manuals in `docs/official/assets/pdfs/` are **not works of this project**. Copyright © DJI Innovations. They are stored as reference materials for protocol verification and are not covered by this repository's MIT license.

---

## 🙏 Acknowledgments

- RoboMaster 2026 competition for protocol specifications
- Tauri for cross-platform desktop framework
- Open source community for React, TypeScript, Vite, and all dependencies

---

## 📞 Support & Community

### 🐛 Found a Bug?
[Open an issue](https://github.com/JFCY2718/rmuc-custom-client-ui/issues/new) with:
- Steps to reproduce
- Expected vs actual behavior
- Screenshots (if UI-related)
- Console logs (if applicable)

### 💡 Have a Feature Request?
[Start a discussion](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions) to:
- Propose new features
- Share use cases
- Get feedback from maintainers

### 📖 Need Help?
- Check [docs/USAGE_DEMO.md](docs/USAGE_DEMO.md) for common workflows
- Review [docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md](docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md) for known issues
- Search [existing issues](https://github.com/JFCY2718/rmuc-custom-client-ui/issues) for similar problems

---

**Built with ❤️ for RoboMaster 2026**

---

<div align="center">

**Star ⭐ this repo if you find it helpful!**

[Report Bug](https://github.com/JFCY2718/rmuc-custom-client-ui/issues) · [Request Feature](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions) · [View Docs](docs/)

</div>
