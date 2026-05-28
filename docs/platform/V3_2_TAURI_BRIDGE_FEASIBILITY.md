# v3.2 Tauri Bridge Feasibility Scaffold

> 最后更新：v3.2.0

## v3.2 做了什么

v3.2 验证并搭建了 Tauri/Rust bridge 的可行性脚手架，为后续真实 MQTT TCP、UDP 3334 图传、HEVC 解码链路提供桌面端后端基础。本版本只做 Tauri bridge 脚手架和 dry-run command，不连接真实服务器，不接真实 UDP 图传，不解锁 Official。

### 具体交付

1. **tauriBridgeStatus.ts** — Tauri bridge 状态评估
2. **tauriBridgeClient.ts** — Tauri bridge 客户端接口和浏览器 fallback
3. **verify-tauri-bridge-scaffold.mjs** — Tauri bridge scaffold 验证脚本
4. **ConfigPanel.tsx 增强** — 添加 Tauri Bridge Feasibility 摘要
5. **V3_2_TAURI_BRIDGE_FEASIBILITY.md** — 本文档
6. **文档更新** — PROTOCOL_GAP_REGISTER、README

## 为什么需要 Tauri/Rust bridge

1. **浏览器安全限制** — 浏览器只能通过 WebSocket 连接，不能直接 TCP/UDP
2. **官方 MQTT broker** — 192.168.12.1:3333 可能不支持 WebSocket
3. **UDP 图传** — UDP 3334 HEVC 视频流需要原生 UDP socket
4. **性能要求** — HEVC 解码需要高性能后端支持

## 浏览器模式为什么不适合 raw TCP/UDP

1. **Same-Origin Policy** — 浏览器限制跨域网络请求
2. **WebSocket Only** — 浏览器只能使用 WebSocket，不能直接 TCP
3. **No UDP** — 浏览器不支持原生 UDP socket
4. **CORS 限制** — 跨域 WebSocket 连接可能被阻止
5. **性能瓶颈** — 浏览器环境不适合高吞吐量视频流处理

## Tauri command / invoke 的后续作用

Tauri 的 command/invoke 机制允许前端调用 Rust 后端函数：

```rust
// Rust 后端
#[tauri::command]
fn mqtt_connect(host: String, port: u16) -> Result<String, String> {
    // 原生 TCP 连接
}

#[tauri::command]
fn udp_listen(port: u16) -> Result<Vec<u8>, String> {
    // 原生 UDP 监听
}
```

```typescript
// 前端调用
import { invoke } from '@tauri-apps/api/core';

const result = await invoke('mqtt_connect', { host: '192.168.12.1', port: 3333 });
```

## capabilities/permissions 为什么必须最小化

Tauri v2 使用 capabilities 系统控制权限：

1. **最小权限原则** — 只授予必要的权限
2. **安全隔离** — 前端不能直接访问文件系统或网络
3. **审计追踪** — 权限变更需要明确记录
4. **比赛安全** — 防止意外的网络连接或数据泄露

示例 capability：
```json
{
  "identifier": "mqtt-bridge",
  "description": "MQTT bridge for lab testing",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "mqtt:allow-connect",
    "mqtt:allow-publish"
  ]
}
```

## 当前只做 scaffold，不初始化完整 Tauri

原因：
1. **Tauri 初始化需要 Rust 工具链** — 需要安装 Rust 和系统依赖
2. **交互式命令** — `cargo tauri init` 需要交互式输入
3. **构建环境** — 需要确认所有开发者的构建环境一致
4. **渐进式迁移** — 先建立接口，再逐步实现

## 下一步：v3.3

v3.3 计划：初始化 Tauri 最小桌面壳或继续做 UDP/HEVC dry-run scaffold

- 评估是否初始化 Tauri 最小桌面壳
- 实现 Rust 后端 MQTT TCP 连接命令（dry-run）
- 实现 Rust 后端 UDP 监听命令（dry-run）
- 确认官方 broker 的 WebSocket 支持
- 如果支持 WebSocket，可能不需要 Tauri bridge
