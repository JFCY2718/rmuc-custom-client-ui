# Desktop Packaging QC

> 最后更新：v3.7.0

## Ubuntu / Linux 桌面打包前置项

### 系统依赖

```bash
# 基础构建工具
sudo apt install build-essential curl wget file

# WebKitGTK (Tauri 2.x 需要 4.1)
sudo apt install libwebkit2gtk-4.1-dev

# JavaScriptCoreGTK
sudo apt install libjavascriptcoregtk-4.1-dev

# 其他依赖
sudo apt install libssl-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev
```

### Rust / Cargo 检查

```bash
# 安装 Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# 检查版本
rustc --version
cargo --version
```

### WebKitGTK / JavaScriptCoreGTK 检查

```bash
pkg-config --modversion webkit2gtk-4.1
pkg-config --modversion javascriptcoregtk-4.1
```

## QC 脚本

```bash
# 运行 Tauri 环境 QC
npm run qc:tauri-env

# 运行桌面运行时 QC
npm run qc:desktop-runtime

# 运行 release sanity QC
npm run qc:release-sanity

# 运行完整本地 QC
npm run qc:full-local
```

## 构建步骤

```bash
# 1. 前端构建
npm run build

# 2. Tauri shell 验证
npm run platform:tauri-shell

# 3. Tauri 环境 QC
npm run qc:tauri-env

# 4. (手动) Tauri 开发模式
npm run tauri:dev

# 5. (手动) Tauri 构建
npm run tauri:build
```

## 当前如果缺少系统依赖

- 只记录 warning，不破坏版本
- QC 脚本输出 WARNING 而非 FAIL
- tauri:dev / tauri:build 可能失败，这是预期的
- 前端 build (npm run build) 不受影响
