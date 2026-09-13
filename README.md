<div align="center">

# RMUC Custom Client UI

### RoboMaster 2026 超级对抗赛自定义客户端

[![CI](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react&logoColor=black)](https://react.dev/)
[![Tauri](https://img.shields.io/badge/Tauri-2.1-FFC131.svg?logo=tauri&logoColor=black)](https://tauri.app/)

Real-time match monitoring and robot control for RoboMaster 2026

Built with React + TypeScript + Tauri

<br>

[![中文](https://img.shields.io/badge/🇨🇳_中文-0B0E14?style=for-the-badge)](#中文)
[![English](https://img.shields.io/badge/🇬🇧_English-1E293B?style=for-the-badge)](#english)

</div>

---

## 中文

> **开发原型** — 尚未准备用于比赛。官方 MQTT 连接已锁定，等待协议确认。

### 简介

RoboMaster 2026 超级对抗赛自定义客户端，用于实时监控比赛状态、追踪机器人、发送战术指令。

**核心功能：**
- 实时比赛状态（阶段、倒计时、经济、事件）
- 机器人状态监控（HP、热量、弹药、能量）
- 交互式地图，点击标记战术点位
- 三种数据源：模拟数据、协议调试、官方连接（锁定中）
- 可自定义 UI 布局和配色
- 基于 Rust 的安全防护

默认进入视频/战术双视图操作台，可选择机器人、镜像地图、放置本地标记，
并在桌面版连接本地 HEVC 视频。设置中可进入原开发工作台。
操作与验证说明见 [Operator Station](docs/development/OPERATOR_STATION.md)。

### 快速开始

**安装运行：**

```bash
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui
npm ci
npm run dev
```

浏览器打开 http://localhost:5173

**桌面应用：**

```bash
npm run tauri:dev
```

**第一次使用？** 查看 [使用演示指南](docs/USAGE_DEMO.md)

### 数据源模式

| 模式 | 说明 | 状态 |
|------|------|------|
| **Mock** | 模拟动态数据，离线开发 | 可用 |
| **DevOfficial** | 协议调试，手动注入消息 | 可用 |
| **official_locked** | 官方 MQTT 连接 | 锁定，等待协议确认 |

### 文档

**入门：**
- [使用演示](docs/USAGE_DEMO.md) — 5 分钟快速上手
- [架构设计](ARCHITECTURE.md) — 系统设计和数据流
- [贡献指南](CONTRIBUTING.md#中文) — 开发工作流

**协议：**
- [协议缺口登记](docs/PROTOCOL_GAP_REGISTER.md) — 为什么官方模式被锁定
- [官方基线](docs/OFFICIAL_BASELINE.md) — V2.0.0 协议文档
- [Topic 审计](docs/OFFICIAL_TOPIC_AUDIT.md) — MQTT topic 验证状态

**团队：**
- [本地配置指南](docs/team/LOCAL_SETUP_FOR_TEAMMATES.md)
- [团队交接指南](docs/team/TEAM_HANDOFF_GUIDE.md)
- [不要改动的内容](docs/team/WHAT_NOT_TO_CHANGE.md)

### 贡献

欢迎贡献！请先阅读 [贡献指南](CONTRIBUTING.md#中文)。

**基本流程：**

```bash
# Fork 并克隆仓库
git clone https://github.com/YOUR_USERNAME/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui

# 创建功能分支
git checkout -b feat/your-feature

# 验证代码
npm run verify:all

# 提交（遵循 Conventional Commits）
git commit -m "feat: 你的功能描述"

# 推送并创建 PR
git push origin feat/your-feature
```

### 技术栈

- **前端：** React 19 + TypeScript 5.5 + Zustand
- **桌面：** Tauri 2.1
- **协议：** MQTT + Protobuf
- **构建：** Vite 6 + ESBuild

### 许可证

MIT License - 详见 [LICENSE](LICENSE)

---
---

## English

> **Development Prototype** — Not ready for competition. Official MQTT connection locked, awaiting protocol confirmation.

### Overview

Custom desktop client for RoboMaster 2026 Super Match, providing real-time match monitoring, robot tracking, and tactical command distribution.

**Core Features:**
- Real-time match state (stage, countdown, economy, events)
- Robot status monitoring (HP, heat, ammo, energy)
- Interactive map for tactical waypoint marking
- Three data sources: mock data, protocol debugging, official connection (locked)
- Customizable UI layout and colors
- Rust-based security protection

### Quick Start

**Installation:**

```bash
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui
npm ci
npm run dev
```

Open http://localhost:5173 in your browser.

**Desktop App:**

```bash
npm run tauri:dev
```

**First time?** See [Usage Demo Guide](docs/USAGE_DEMO.md)

### Data Source Modes

| Mode | Description | Status |
|------|-------------|--------|
| **Mock** | Simulated dynamic data, offline development | Available |
| **DevOfficial** | Protocol debugging, manual message injection | Available |
| **official_locked** | Official MQTT connection | Locked, awaiting protocol confirmation |

### Documentation

**Getting Started:**
- [Usage Demo](docs/USAGE_DEMO.md) — 5-minute quick start
- [Architecture](ARCHITECTURE.md) — System design and data flow
- [Contributing](CONTRIBUTING.md#english) — Development workflow

**Protocol:**
- [Protocol Gap Register](docs/PROTOCOL_GAP_REGISTER.md) — Why official mode is locked
- [Official Baseline](docs/OFFICIAL_BASELINE.md) — V2.0.0 protocol docs
- [Topic Audit](docs/OFFICIAL_TOPIC_AUDIT.md) — MQTT topic verification status

**Team:**
- [Local Setup Guide](docs/team/LOCAL_SETUP_FOR_TEAMMATES.md)
- [Team Handoff Guide](docs/team/TEAM_HANDOFF_GUIDE.md)
- [What Not to Change](docs/team/WHAT_NOT_TO_CHANGE.md)

### Contributing

Contributions are welcome! Please read the [Contributing Guide](CONTRIBUTING.md#english) first.

**Basic Workflow:**

```bash
# Fork and clone
git clone https://github.com/YOUR_USERNAME/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui

# Create feature branch
git checkout -b feat/your-feature

# Verify code
npm run verify:all

# Commit (follow Conventional Commits)
git commit -m "feat: your feature description"

# Push and create PR
git push origin feat/your-feature
```

### Tech Stack

- **Frontend:** React 19 + TypeScript 5.5 + Zustand
- **Desktop:** Tauri 2.1
- **Protocol:** MQTT + Protobuf
- **Build:** Vite 6 + ESBuild

### License

MIT License - see [LICENSE](LICENSE)

---

<div align="center">

**[⭐ Star this repo](https://github.com/JFCY2718/rmuc-custom-client-ui)** • **[Report Bug](https://github.com/JFCY2718/rmuc-custom-client-ui/issues)** • **[Request Feature](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions)**

</div>
