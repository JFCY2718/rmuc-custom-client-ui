# Tauri Ubuntu 22.04 Setup Guide

> 最后更新：v3.9.0

## 适用范围

本文档适用于 Ubuntu 22.04 LTS (Jammy Jellyfish)。

## 前置检查

```bash
# 检查 Rust
rustc --version
cargo --version

# 检查系统依赖
pkg-config --version
pkg-config --modversion webkit2gtk-4.1
pkg-config --modversion javascriptcoregtk-4.1

# 检查 OS
lsb_release -a
```

## 1. 安装 Rust

使用 rustup 安装 Rust：

```bash
# 请人工确认后执行
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

安装后重新打开终端，或执行：

```bash
source $HOME/.cargo/env
```

验证：

```bash
rustc --version
cargo --version
```

## 2. 安装 Tauri Linux 依赖

```bash
# 请人工确认后执行
sudo apt update
sudo apt install -y \
  build-essential \
  curl \
  wget \
  file \
  pkg-config \
  libssl-dev \
  libgtk-3-dev \
  libwebkit2gtk-4.1-dev \
  libjavascriptcoregtk-4.1-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

验证：

```bash
pkg-config --modversion webkit2gtk-4.1
pkg-config --modversion javascriptcoregtk-4.1
```

## 3. 验证构建环境

```bash
# 运行 QC 脚本
npm run qc:tauri-env

# 运行 Tauri shell 验证
npm run platform:tauri-shell

# 运行前端 build
npm run build
```

## 4. 尝试 Tauri 开发模式

```bash
# 启动 Tauri 开发模式
npm run tauri:dev
```

如果失败，请记录错误信息。

## 5. 如果 tauri:dev 失败

1. 记录完整错误输出
2. 运行 `npm run qc:tauri-env` 检查环境
3. 运行 `npm run qc:tauri-install-hint` 获取建议
4. 将错误信息贴回给开发者分析

## 常见问题

### webkit2gtk-4.1 not found

```bash
sudo apt install libwebkit2gtk-4.1-dev
```

### javascriptcoregtk-4.1 not found

```bash
sudo apt install libjavascriptcoregtk-4.1-dev
```

### Rust not found after installation

重新打开终端，或执行：

```bash
source $HOME/.cargo/env
```

### pkg-config not found

```bash
sudo apt install pkg-config
```
