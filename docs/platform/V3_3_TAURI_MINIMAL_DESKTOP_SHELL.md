# v3.3 Tauri Minimal Desktop Shell Init

> 最后更新：v3.3.0

## v3.3 做了什么

v3.3 在现有 Vite/React 项目上初始化了最小 Tauri v2 桌面壳，建立 Rust command dry-run 能力，为后续 raw TCP/UDP/MQTT/HEVC 桥接做基础。本版本不接真实 MQTT、不接真实 UDP、不解锁 Official、不实现图传。

### 具体交付

1. **src-tauri/** — Tauri 项目结构初始化
2. **src-tauri/Cargo.toml** — Rust 项目配置
3. **src-tauri/tauri.conf.json** — Tauri 应用配置
4. **src-tauri/src/lib.rs** — Rust dry-run commands
5. **src-tauri/src/main.rs** — Rust 入口
6. **src-tauri/capabilities/default.json** — 权限配置
7. **@tauri-apps/api** — 前端 API 依赖
8. **@tauri-apps/cli** — CLI 工具依赖
9. **tauriBridgeClient.ts 增强** — 支持动态 Tauri API 调用
10. **tauriBridgeStatus.ts 增强** — 运行时 Tauri 环境检测
11. **ConfigPanel.tsx 增强** — 添加 Tauri Bridge Ping 和 Network Plan 按钮
12. **verify-tauri-minimal-shell.mjs** — Tauri shell 验证脚本
13. **V3_3_TAURI_MINIMAL_DESKTOP_SHELL.md** — 本文档

## 如何初始化 Tauri

### 自动初始化（推荐）

```bash
# 安装依赖
npm install @tauri-apps/api
npm install -D @tauri-apps/cli

# 初始化 Tauri（非交互式）
npx tauri init --ci --app-name rmuc-custom-client-ui --window-title "RMUC Custom Client UI"
```

### 手动初始化

如果自动初始化失败，手动创建以下文件：

1. `src-tauri/Cargo.toml` — Rust 项目配置
2. `src-tauri/tauri.conf.json` — Tauri 应用配置
3. `src-tauri/src/main.rs` — Rust 入口
4. `src-tauri/src/lib.rs` — Rust 库和 commands
5. `src-tauri/capabilities/default.json` — 权限配置
6. `src-tauri/build.rs` — 构建脚本

## Rust dry-run commands 列表

### tauri_bridge_ping

```rust
#[tauri::command]
pub fn tauri_bridge_ping() -> BridgePingResponse {
    BridgePingResponse {
        ok: true,
        message: "Tauri bridge ping successful (dry-run only, no network connection)".to_string(),
        dry_run: true,
        official_locked: true,
    }
}
```

**用途：** 测试 Tauri bridge 连接
**返回：** ping 结果，dry-run only

### get_bridge_network_plan

```rust
#[tauri::command]
pub fn get_bridge_network_plan() -> NetworkPlanResponse {
    NetworkPlanResponse {
        ok: true,
        transport: "tauri-bridge".to_string(),
        notes: vec![
            "Dry-run only, no network connection".to_string(),
            "Raw TCP/UDP planned for future Tauri bridge".to_string(),
            "Official still locked".to_string(),
            "MQTT TCP bridge: planned for 192.168.12.1:3333".to_string(),
            "UDP HEVC bridge: planned for port 3334".to_string(),
        ],
        dry_run: true,
    }
}
```

**用途：** 获取网络计划
**返回：** 传输方式和说明

## 前端如何通过 safe dynamic invoke 调用

### 安全检测

```typescript
// 检测是否在 Tauri 环境
function detectTauriEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  return "__TAURI_INTERNALS__" in window;
}
```

### 动态 import

```typescript
// 安全调用 Tauri invoke
async function safeInvoke(cmd: string, args?: Record<string, unknown>) {
  try {
    if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
      const { invoke } = await import("@tauri-apps/api/core");
      return await invoke(cmd, args);
    }
  } catch {
    // Tauri API 不可用
  }
  return null;
}
```

### 使用示例

```typescript
import { createTauriBridgeClient } from "./platform/tauri/tauriBridgeClient";

const client = createTauriBridgeClient();

// 浏览器模式：返回 fallback 结果
// Tauri 模式：调用 Rust command
const pingResult = await client.dryRunPing();
const networkPlan = await client.getNetworkPlan();
```

## 为什么当前不连接真实网络

1. **安全考虑** — 默认不连接任何外部服务
2. **readiness 限制** — OfficialReadiness 要求 canConnectOfficial=true
3. **lab gate 限制** — OfficialLabGate 要求 enabled=true + dryRunOnly=false
4. **topic 未确认** — 所有 topic 为 UNKNOWN
5. **proto 未确认** — 没有官方 .proto 文件
6. **Rust commands 未实现** — 当前只有 dry-run commands

## Linux/Ubuntu 环境注意事项

### 系统依赖

```bash
# Ubuntu/Debian
sudo apt update
sudo apt install -y \
  libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

### Rust 安装

```bash
# 安装 Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# 配置环境变量
source $HOME/.cargo/env

# 验证安装
rustc --version
cargo --version
```

### 常见问题

1. **WebKit2GTK 缺失** — 需要安装 `libwebkit2gtk-4.1-dev`
2. **OpenSSL 缺失** — 需要安装 `libssl-dev`
3. **AppIndicator 缺失** — 需要安装 `libayatana-appindicator3-dev`

## 后续 v3.4

v3.4 计划：Tauri UDP/MQTT bridge dry-run channels 或 UDP/HEVC scaffold

- 实现 Rust 后端 MQTT TCP 连接命令（dry-run）
- 实现 Rust 后端 UDP 监听命令（dry-run）
- 确认官方 broker 的 WebSocket 支持
- 如果支持 WebSocket，可能不需要 Tauri bridge
- 评估 HEVC 解码方案

## 当前仍不能用于比赛

1. **Official Locked** — OfficialReadiness 要求 canConnectOfficial=true
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — 没有官方 .proto 文件
4. **Rust commands 未实现** — 当前只有 dry-run commands
5. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口
