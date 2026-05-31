# Controlled Read-Only Failure Modes

> v5.3.0 — Combined Manual Lab Dry-Run + Controlled Read-Only Candidate
>
> **⚠️ 本文档记录可能的失败模式和处理方式。**

## MQTT 失败模式

### 连接失败

- **症状**: 无法连接到 192.168.12.1:3333
- **原因**: broker 不可达、网络配置错误、端口错误
- **处理**: 记录日志，不自动重试，导出 diagnostics

### Subscribe 失败

- **症状**: subscribe 返回错误
- **原因**: topic 不存在、权限不足、broker 拒绝
- **处理**: 记录日志，关闭连接，导出 diagnostics

### Decode 失败

- **症状**: protobuf decode 返回错误
- **原因**: schema 不匹配、payload 损坏
- **处理**: 记录日志，保留原始 payload，导出 diagnostics

### Publish 失败（v5.3 不允许）

- **症状**: publish 返回错误
- **原因**: v5.3 不允许 publish
- **处理**: 不应该发生，如果发生则立即停止

## UDP 失败模式

### Bind 失败

- **症状**: 无法 bind 到 3334
- **原因**: 端口被占用、权限不足
- **处理**: 记录日志，不自动重试，导出 diagnostics

### 收包超时

- **症状**: 没有收到任何包
- **原因**: 视频流来源不可用、网络配置错误
- **处理**: 记录 timeout，不自动重试，导出 diagnostics

### 包头解析失败

- **症状**: 包头小于 8 字节
- **原因**: 包格式错误、数据损坏
- **处理**: 记录日志，保留原始包，导出 diagnostics

### 6001 端口

- **症状**: 收到 6001 端口的数据
- **原因**: SOURCE_UNKNOWN
- **处理**: 记录日志，不处理，导出 diagnostics

## HEVC 失败模式

### Decode 失败（v5.3 不允许）

- **症状**: HEVC decode 返回错误
- **原因**: v5.3 不允许 HEVC decode
- **处理**: 不应该发生，如果发生则立即停止

## 安全违规

### 意外 Publish

- **症状**: 代码尝试 publish
- **原因**: 代码错误
- **处理**: 立即停止，记录日志，导出 diagnostics

### 意外 HEVC Decode

- **症状**: 代码尝试解码 HEVC
- **原因**: 代码错误
- **处理**: 立即停止，记录日志，导出 diagnostics

### 意外 Competition Use

- **症状**: 代码尝试用于比赛
- **原因**: 代码错误
- **处理**: 立即停止，记录日志，导出 diagnostics
