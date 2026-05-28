# v4.0 Tauri Runtime Actual Validation + Desktop Release Candidate Gate

> 最后更新：v4.0.0

## v4.0 做了什么

v4.0 验证了 Tauri 桌面运行环境是否真正可用，并建立了 Desktop Release Candidate Gate。

### 具体交付

#### A. Tauri Runtime Validation QC

1. **tauri-runtime-validation-qc.mjs** — Tauri 运行时验证脚本
2. 检查项：Cargo.toml, tauri.conf.json, main.rs, lib.rs, capabilities, Rust/Cargo, WebKitGTK
3. Rust/Cargo/WebKitGTK 缺失只 WARNING，不 FAIL

#### B. Desktop RC Gate QC

4. **desktop-rc-gate-qc.mjs** — Desktop Release Candidate Gate 脚本
5. 检查项：OfficialReadiness LOCKED, OfficialLabGate disabled, 比赛警告, 关键文档, 组件, ConfigPanel 安全

#### C. 文档

6. **V4_0_TAURI_RUNTIME_DESKTOP_RC.md** — 本文档

#### D. 文档升级

7. **DESKTOP_PACKAGING_QC.md 更新** — 增加 v4.0 脚本
8. **RELEASE_SANITY_CHECK.md 更新** — 增加 v4.0 检查
9. **PROTOCOL_GAP_REGISTER.md 更新** — 增加 v4.0 状态
10. **README.md 更新** — 增加 v4.0 版本说明

## 当前 Tauri Runtime Validation 状态

### 系统环境

| 组件 | 状态 | 说明 |
|------|------|------|
| Node.js | v22.22.3 ✅ | 已安装 |
| npm | 10.9.8 ✅ | 已安装 |
| Rust | ❌ 未安装 | 需要 `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \| sh` |
| Cargo | ❌ 未安装 | 随 Rust 一起安装 |
| pkg-config | 0.29.2 ✅ | 已安装 |
| webkit2gtk-4.1 | ❌ 未安装 | 需要 `sudo apt install libwebkit2gtk-4.1-dev` |
| javascriptcoregtk-4.1 | ❌ 未安装 | 需要 `sudo apt install libjavascriptcoregtk-4.1-dev` |
| build-essential | ✅ | gcc 11.4.0 |

### Tauri 项目结构

| 文件 | 状态 |
|------|------|
| src-tauri/Cargo.toml | ✅ 存在 |
| src-tauri/tauri.conf.json | ✅ 存在 |
| src-tauri/src/main.rs | ✅ 存在 |
| src-tauri/src/lib.rs | ✅ 存在 (17 个 dry-run commands) |
| src-tauri/capabilities/default.json | ✅ 存在 |
| @tauri-apps/api | ✅ 依赖已声明 |
| @tauri-apps/cli | ✅ devDependency 已声明 |

### tauri:dev / tauri:build 是否已手动验证

**未验证。** 原因：

1. **Rust/Cargo 未安装** — 无法编译 Rust 代码
2. **WebKitGTK 未安装** — Tauri Linux 构建依赖缺失
3. **javascriptcoregtk-4.1 未安装** — Tauri Linux 构建依赖缺失

当前系统只完成了前端 build (`npm run build`)，无法执行 `tauri:dev` 或 `tauri:build`。

### 修复步骤

1. 安装 Rust: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`
2. 安装系统依赖: `sudo apt install libwebkit2gtk-4.1-dev libjavascriptcoregtk-4.1-dev`
3. 验证: `npm run qc:tauri-env`
4. 尝试: `npm run tauri:dev`

## Desktop RC Gate 条件

| 条件 | 状态 |
|------|------|
| OfficialReadiness LOCKED | ✅ canConnectOfficial=false |
| OfficialLabGate disabled | ✅ enabled=false, dryRunOnly=true |
| README 比赛警告 | ✅ 存在 |
| Lab 测试文档 | ✅ 存在 |
| DiagnosticsPanel | ✅ 存在 |
| VideoStreamPanel | ✅ 存在 |
| network-gate QC | ✅ 通过 |
| ConfigPanel 无真实连接按钮 | ✅ 通过 |
| topics.ts 未修改 | ✅ 未修改 |
| 前端 build | ✅ 通过 |

**Desktop RC Gate 状态：PASS（环境依赖待安装）**

## 当前仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNVERIFIED
3. **Proto 未确认** — 没有官方 .proto 文件
4. **Rust socket 代码 gated** — 默认不执行
5. **HEVC 解码未实现** — 只做规划
6. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口
7. **Tauri 桌面壳未验证** — Rust/Cargo/WebKitGTK 缺失

## 为什么仍不连接真实 MQTT / UDP

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNVERIFIED
3. **Proto 未确认** — 没有官方 .proto 文件
4. **安全第一** — 先验证桌面壳可用，再考虑网络连接

## 下一步

### A. 如果 Tauri 环境已可用

进入 **v4.1 Official Protocol Confirmation**：
- 获取官方 .proto 文件
- 确认 MQTT topic 字符串
- 实现真实 ProtoBuf codec
- 开始 official lab candidate

### B. 如果 Tauri 环境不可用

先根据 [TAURI_UBUNTU_22_04_SETUP.md](TAURI_UBUNTU_22_04_SETUP.md) 修复环境：
1. 安装 Rust / Cargo
2. 安装 WebKitGTK / JavaScriptCoreGTK
3. 运行 `npm run qc:tauri-env` 验证
4. 运行 `npm run tauri:dev` 验证桌面壳
5. 然后再进入 v4.1
