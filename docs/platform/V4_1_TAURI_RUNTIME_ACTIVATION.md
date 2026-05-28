# v4.1 Tauri Runtime Activation + Desktop Build Validation

> 最后更新：v4.1.0

## v4.1 做了什么

v4.1 验证了 Tauri 桌面端能在当前 Ubuntu 环境真正构建，修复了 Tauri/Rust 配置问题。

### 具体交付

#### A. Rust/Tauri 配置修复

1. **tauri.conf.json** — 移除不兼容的 `app.title` 字段，移除不存在的 icon 引用
2. **Cargo.toml** — 移除 `staticlib` crate-type（不需要）
3. **lib.rs** — 将命令函数重构到独立 `commands.rs` 模块，修复 E0255 宏冲突
4. **commands.rs** — 新建模块，包含所有 17 个 dry-run Tauri commands
5. **icons/** — 创建 RGBA 占位图标

#### B. Tauri Build 验证

6. **cargo check** — 通过（仅 dead_code warnings）
7. **tauri:build** — 通过，生成 3 个包

#### C. QC 脚本

8. **tauri-actual-build-qc.mjs** — Tauri 实际构建验证脚本

#### D. 文档

9. **V4_1_TAURI_RUNTIME_ACTIVATION.md** — 本文档

## Rust/Cargo/WebKitGTK 当前状态

| 组件 | 版本 | 状态 |
|------|------|------|
| Node.js | v22.22.3 | ✅ |
| npm | 10.9.8 | ✅ |
| Rust | 1.96.0 | ✅ 已安装 |
| Cargo | 1.96.0 | ✅ 已安装 |
| pkg-config | 0.29.2 | ✅ |
| webkit2gtk-4.1 | 2.50.4 | ✅ |
| javascriptcoregtk-4.1 | 2.50.4 | ✅ |

## cargo check 结果

**通过。** 9 个 dead_code warnings（未使用的结构体和函数），无错误。

Warnings 来自 `network_guard.rs` 和 `udp_video_lab.rs` / `mqtt_tcp_lab.rs` 中定义但未被 Tauri command 直接调用的辅助结构体和函数。这些是安全评估逻辑的一部分，不影响构建。

## tauri:build 结果

**通过。** 生成了 3 个 Linux 包：

| 包类型 | 路径 |
|--------|------|
| .deb | `src-tauri/target/release/bundle/deb/RMUC Custom Client UI_0.1.0_amd64.deb` |
| .rpm | `src-tauri/target/release/bundle/rpm/RMUC Custom Client UI-0.1.0-1.x86_64.rpm` |
| .AppImage | `src-tauri/target/release/bundle/appimage/RMUC Custom Client UI_0.1.0_amd64.AppImage` |

构建耗时约 67 秒（release profile）。

## 修复的配置问题

### 1. tauri.conf.json `app.title` 字段

Tauri v2.11 的 `app` 对象不支持 `title` 字段。窗口标题通过 `app.windows[0].title` 设置。

### 2. Icon 不是 RGBA 格式

Tauri 要求 PNG icon 为 RGBA 格式（color type 6）。原始 RGB 格式会导致 `generate_context!()` 失败。

### 3. E0255 宏冲突

将命令函数从 `lib.rs` 移到独立的 `commands.rs` 模块，解决了 `#[tauri::command]` proc macro 生成的宏名冲突。原因：当命令和 `generate_handler!` 在同一文件时，宏作用域冲突。

### 4. Cargo.toml crate-type

移除 `staticlib`，只保留 `["lib", "cdylib"]`。`staticlib` 用于 iOS，桌面 Linux 不需要。

## 当前仍不连接真实 MQTT / UDP

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNVERIFIED
3. **Proto 未确认** — 没有官方 .proto 文件
4. **所有 commands 仍为 dry-run** — 不打开 socket

## 当前仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNVERIFIED
3. **Proto 未确认** — 没有官方 .proto 文件
4. **Rust socket 代码 gated** — 默认不执行
5. **HEVC 解码未实现** — 只做规划
6. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口

## 下一步 v4.2

### A. Official Protocol Confirmation + Official Candidate Schema

- 获取官方 .proto 文件
- 确认 MQTT topic 字符串
- 实现真实 ProtoBuf codec
- 开始 official lab candidate

### B. 继续完善桌面端

- 验证 tauri:dev 开发模式
- 优化 icon（替换占位图标）
- 测试 Tauri event channel
