# 已知限制

> 版本：v4.7.0

## 协议层限制

### Topic 未确认

- 当前 topic 字符串来自 PDF 抽取，未经官方确认
- 可能与真实 topic 不同
- 不得将 UNKNOWN topic 当作官方 topic

### Proto 未官方确认

- official-candidate proto 是基于 PDF 抽取构建的候选版本
- 不是官方 .proto 文件
- 字段可能不完整或不正确
- 不得用于比赛

### Mapper 未验证

- official-candidate mapper 基于候选 proto
- 字段映射可能不正确
- 需要官方验证

## 网络层限制

### 不真实联网

- 当前所有网络操作都是 dry-run
- 不打开真实 socket
- 不连接真实服务器

### 不真实 UDP

- UDP 3334 视频接收未实现
- 不绑定真实 UDP socket
- 不接收真实视频流

### 不真实 HEVC

- HEVC 解码未实现
- 不解析真实视频数据
- 需要外部解码器

## 平台层限制

### Tauri 桌面

- 需要手动安装 Rust/Cargo
- 需要手动安装 webkit2gtk
- 构建环境配置复杂

### 浏览器模式

- 不支持原生 TCP/UDP
- 需要 Tauri 桌面模式才能测试网络

## 功能限制

### 不比赛可用

- 当前版本不能用于比赛
- 所有安全门禁仍锁定
- 需要官方确认后才能解锁

### 不自动连接

- 所有网络操作需要手动触发
- 需要设置 lab token
- 需要人工确认

## 文档限制

- 部分文档可能过时
- 需要持续更新
- 需要人工审核

## 后续版本计划

1. v5.0.0: 官方 topic/proto 证据入库
2. v5.1.0: Official schema import
3. v5.2.0: Official MQTT manual lab
4. v5.3.0: UDP video manual lab
5. v5.4.0: HEVC decode candidate
6. v5.5.0: Integrated manual lab test
7. v6.0.0: Competition readiness gate
