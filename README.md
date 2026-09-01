# RMUC Custom Client UI

[![CI](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev/)
[![Tauri](https://img.shields.io/badge/Tauri-2.1-FFC131.svg)](https://tauri.app/)

> **RoboMaster 2026 超级对抗赛自定义客户端 UI**  
> A desktop application for real-time match monitoring and robot control — Built with React + TypeScript + Tauri

<details>
<summary>📖 <strong>中文说明</strong> / Chinese Documentation</summary>

## 简介

RoboMaster 2026 超级对抗赛自定义客户端界面 —— 使用 React + TypeScript + Tauri 构建的桌面应用，用于实时比赛监控和机器人控制。

### 快速开始

```bash
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui
npm ci
npm run dev  # 浏览器模式，打开 http://localhost:5173
```

### 核心特性

- 🎮 实时比赛监控 — 比赛状态、机器人位置、事件流
- 🤖 机器人状态面板 — 所有单位的 HP、热量、弹药、模块状态
- 🗺️ 交互式地图 — 点击标记战术点位，MQTT 指令分发
- 🔄 多模式支持 — Mock 模拟数据、协议调试模式、官方模式（锁定中）
- 🎨 可自定义 UI — 方案系统支持导入/导出、预设模板
- 🔒 网络安全防护 — Rust 权限系统防止未授权连接

### 文档

- [使用演示](docs/USAGE_DEMO.md) — 5 分钟快速上手
- [贡献指南](CONTRIBUTING.md) — 开发流程和代码规范
- [架构设计](ARCHITECTURE.md) — 系统架构和技术细节

</details>

> ⚠️ **Project Status: Development Prototype**
>
> This is a UI prototype with protocol scaffolding. **Not ready for competition use.**
> Official MQTT connection is locked pending protocol confirmation. See [docs/PROTOCOL_GAP_REGISTER.md](docs/PROTOCOL_GAP_REGISTER.md) for details.

---

## ✨ Features

### 🎮 Real-time Match Monitoring
Track game status, match phase countdown, economy points, and event stream — all updating in real time.

### 🤖 Robot Status Dashboard
Complete overview of all units on the field:
- **HP & Armor** — Health bars with damage indicators
- **Heat & Ammo** — Shooter heat limits and projectile counts
- **Power & Energy** — Chassis power consumption and capacitor status
- **Module Status** — Gimbal, friction wheel, laser sight states

### 🗺️ Interactive Tactical Map
- **Click-to-mark** — Drop tactical markers on the map
- **MQTT dispatch** — Sends map click commands via protocol layer
- **Position tracking** — Real-time robot position overlay

### 🔄 Three Data Source Modes

| Mode | Use Case | Network |
|------|----------|---------|
| **Mock** | Development with simulated dynamic data | Offline |
| **DevOfficial** | Protocol debugging with message injection | Offline |
| **OfficialLocked** | Real connection placeholder (pending protocol confirmation) | Locked |

### 🎨 Customizable UI System
- **Live preview** — Adjust spacing, opacity, border radius in real time
- **Profile system** — Save, load, import, export configurations
- **Preset templates** — Quick-switch between operator and commander layouts

### 🔒 Network Safety Guard
Rust-based permission system ensures no unauthorized connections:
- All real network operations require lab authorization
- Frontend verification + backend guard (wiring in progress)
- Protocol evidence tracking prevents fabricated data

---

## 🚀 Quick Start

### ⚡ One-Command Launch

```bash
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git && cd rmuc-custom-client-ui && npm ci && npm run dev
```

Open http://localhost:5173 — you'll see the UI customizer with live mock data.

**Try this first:**
1. Switch data source mode: `Mock` → `DevOfficial` → see protocol debugging panel
2. Adjust UI layout: drag sliders to change spacing, opacity, border radius
3. Save your config: name it and click "Save Current Profile"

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
