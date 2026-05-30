# 本地环境配置指南

> 版本：v4.7.0

## 系统要求

- Ubuntu 22.04（推荐）
- 至少 8GB RAM
- 至少 20GB 磁盘空间

## 安装步骤

### 1. Node.js

```bash
# 使用 nvm 安装
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 22
nvm use 22
```

验证：
```bash
node --version  # 应显示 v22.x.x
npm --version   # 应显示 10.x.x
```

### 2. Rust

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source $HOME/.cargo/env
```

验证：
```bash
rustc --version  # 应显示 1.96.0 或更高
cargo --version
```

### 3. Tauri 依赖（Ubuntu 22.04）

```bash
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

验证：
```bash
pkg-config --modversion webkit2gtk-4.1  # 应显示 2.x.x
```

### 4. 克隆并安装项目

```bash
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui
npm install
```

### 5. 验证构建

```bash
# 前端构建
npm run build

# Tauri 桌面构建
npm run tauri:build
```

## 常见问题

### Q: Rust/Cargo 找不到

```bash
source $HOME/.cargo/env
```

### Q: webkit2gtk 缺失

```bash
sudo apt install libwebkit2gtk-4.1-dev
```

### Q: npm install 失败

```bash
rm -rf node_modules package-lock.json
npm install
```

### Q: tauri:build 失败

1. 确认 Rust 已安装：`rustc --version`
2. 确认 webkit2gtk 已安装：`pkg-config --modversion webkit2gtk-4.1`
3. 查看错误日志，通常缺失依赖会明确提示

## 开发模式

```bash
npm run dev
```

浏览器打开 http://localhost:5173

## 桌面开发模式

```bash
npm run tauri:dev
```

## 运行 QC

```bash
npm run qc:full-local
```

## 注意事项

- 不要修改 `src/protocol/topics.ts`
- 不要解锁 OfficialLocked
- 不要打开真实 socket
- 所有网络操作只能 manual lab-only
