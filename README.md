# RMUC Custom Client UI

[![CI](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

RoboMaster 2026 University Championship custom client UI — A desktop application built with React + TypeScript + Tauri for real-time match monitoring and control.

> ⚠️ **Project Status: Development Prototype**
>
> This is a UI prototype with protocol scaffolding. **Not ready for competition use.**
> Official MQTT connection is locked pending protocol confirmation. See [docs/PROTOCOL_GAP_REGISTER.md](docs/PROTOCOL_GAP_REGISTER.md) for details.

---

## ✨ Features

- 🎮 **Real-time Match Monitoring** — Game status, robot positions, event stream
- 🤖 **Robot Status Dashboard** — HP, heat, ammo, module status for all units
- 🗺️ **Interactive Map** — Click-to-mark tactical points with MQTT command dispatch
- 🔄 **Multi-Mode Support** — Mock data for development, dev codec for protocol debugging, official mode (locked)
- 🎨 **Customizable UI** — Profile system with import/export, preset templates
- 🔒 **Network Safety Guard** — Rust-based permission system prevents unauthorized connections

---

## 🚀 Quick Start

### Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 22.x |
| npm | 10.x |
| Rust | 1.96+ (desktop only) |

For desktop builds, Tauri requires system dependencies. Ubuntu 22.04 setup: [docs/platform/TAURI_UBUNTU_22_04_SETUP.md](docs/platform/TAURI_UBUNTU_22_04_SETUP.md)

### Installation

```bash
# Clone the repository
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui

# Install dependencies (strict lock file)
npm ci

# Start development server (browser mode)
npm run dev
```

Open http://localhost:5173 in your browser.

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

| Topic | Link |
|-------|------|
| **Start here** — Protocol gaps | [docs/PROTOCOL_GAP_REGISTER.md](docs/PROTOCOL_GAP_REGISTER.md) |
| Official protocol baseline | [docs/OFFICIAL_BASELINE.md](docs/OFFICIAL_BASELINE.md) |
| Topic audit | [docs/OFFICIAL_TOPIC_AUDIT.md](docs/OFFICIAL_TOPIC_AUDIT.md) |
| Local setup for teammates | [docs/team/LOCAL_SETUP_FOR_TEAMMATES.md](docs/team/LOCAL_SETUP_FOR_TEAMMATES.md) |
| Team handoff guide | [docs/team/TEAM_HANDOFF_GUIDE.md](docs/team/TEAM_HANDOFF_GUIDE.md) |
| Known limitations & blockers | [docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md](docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md) |
| Lab network testing (authorization required) | [docs/lab/](docs/lab/) |
| Version roadmap | [docs/planning/COMPRESSED_VERSION_ROADMAP.md](docs/planning/COMPRESSED_VERSION_ROADMAP.md) |

---

## 🔒 Safety Constraints

This project enforces strict constraints pending protocol evidence completion. **Do not bypass these when modifying code:**

- **No real official server connections.** `official_locked` mode does not initiate any real connections.
- **No fabricated evidence.** Protocol verification status and operator feedback must come from real sources — do not fill with fabricated data.
- Any real network operations require authorization flow documented in `docs/lab/`.
- Authorization verification is currently implemented in frontend `src/protocol/official/labAuthorizationVerifier.ts`. Backend guard functions in `src-tauri/src/network_guard.rs` are **not yet wired to any Tauri commands** (only guard state is passed to frontend) — see file header comments.

---

## 🤝 Contributing

We welcome contributions! Before submitting:

1. Read [docs/team/WHAT_NOT_TO_CHANGE.md](docs/team/WHAT_NOT_TO_CHANGE.md) — frozen UI/state contracts
2. Run `npm run verify:all` — all checks must pass
3. Follow commit convention: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`
4. Open a PR with clear description of changes

For major features, open an issue first to discuss the design.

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

**Built with ❤️ for RoboMaster 2026**
