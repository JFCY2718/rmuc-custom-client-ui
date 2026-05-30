# 团队交接指南

> 版本：v4.7.0
> 最后更新：2026-05-31

## 项目概述

RMUC Custom Client UI 是 RoboMaster 自定义客户端 UI 项目，支持 Mock / DevOfficial / OfficialLocked 三模式运行。

**当前状态：不能用于比赛**

## 能演示什么

1. Mock 模式动态数据
2. DevOfficial JSON 调试
3. DevOfficial protobuf-dev 调试
4. official-candidate codec / mapper
5. Command fake publish
6. Video dry-run panel
7. Diagnostics export
8. Review status panel

## 不能做什么

1. 连接真实官方服务器
2. 打开真实 MQTT
3. 打开真实 UDP/TCP socket
4. 真实 HEVC 解码
5. 比赛使用

## 如何开始

### 1. 克隆项目

```bash
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui
```

### 2. 安装依赖

```bash
npm install
```

### 3. 运行开发模式

```bash
npm run dev
```

浏览器打开 http://localhost:5173

### 4. 构建桌面包

```bash
npm run tauri:build
```

产物在 `src-tauri/target/release/bundle/`

### 5. 运行 QC

```bash
npm run qc:full-local
```

### 6. 导出诊断

在应用中点击 Diagnostics Panel 的 Export 按钮。

## 如何回滚

```bash
git fetch --all --tags
git checkout v4.6.0
```

## 关键文档

- [本地环境配置](LOCAL_SETUP_FOR_TEAMMATES.md)
- [演示流程](DEMO_FLOW_FOR_REVIEW.md)
- [已知限制](KNOWN_LIMITATIONS.md)
- [禁止修改](WHAT_NOT_TO_CHANGE.md)
- [UI/UX 冻结说明](UI_UX_FREEZE_NOTES.md)

## 安全规则

**绝对不能做：**

- 修改 `src/protocol/topics.ts`
- 解锁 OfficialLocked
- 打开真实 socket
- 连接官方服务器
- 把 UNKNOWN topic 当官方 topic
- 把 official-candidate proto 当官方 proto
