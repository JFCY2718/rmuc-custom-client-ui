# No Real Network Safety Rules

> v5.2.0 — Manual Lab Planning
>
> **⚠️ 本文档定义安全规则，防止默认联网。**

## 核心规则

### 1. 默认不开网

- 所有网络操作默认 disabled
- 不得在普通启动路径中打开网络
- 需要人工确认才能启用

### 2. 默认不 bind

- UDP socket 默认不 bind
- 不得自动监听 3334
- 不得自动监听 6001

### 3. 默认不 connect

- MQTT 默认不 connect
- 不得自动连接 192.168.12.1:3333
- 不得自动连接任何 broker

### 4. 默认不 decode

- HEVC 默认不 decode
- 不得自动解码视频流
- 需要真实 UDP 包后再做

### 5. 默认 dry-run

- 所有网络操作默认 dry-run
- dry-run 不执行真实网络
- dry-run 只生成计划和 diagnostics

### 6. 需要 lab token

- 真实网络需要 RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
- 没有 token 不得执行真实网络
- token 必须人工设置

### 7. 需要人工确认

- 真实网络需要用户人工确认
- 不得自动执行
- 不得默认启用

### 8. 普通 UI 不提供一键官方连接

- ConfigPanel 不提供"Connect Official"按钮
- 不得提供一键连接功能
- 只提供 dry-run 和 diagnostics

### 9. 比赛不可用

- canUseInCompetition=false
- 不得声称比赛可用
- 不得在比赛现场默认启用

## 违反后果

违反上述规则可能导致：

1. 连接到错误的 broker
2. 接收到错误的数据
3. 发送出错误的命令
4. 比赛时出问题
5. 需要回滚到安全版本

## 回滚方式

1. 断开所有网络连接
2. 清除 RMUC_ALLOW_LAB_NETWORK
3. 恢复默认配置
4. 导出 diagnostics
5. 回滚到最近的安全 tag
