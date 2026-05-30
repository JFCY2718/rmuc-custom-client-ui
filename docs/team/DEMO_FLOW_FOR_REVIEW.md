# 演示流程指南

> 版本：v4.7.0

## 演示准备

1. 确保已安装依赖：`npm install`
2. 启动开发模式：`npm run dev`
3. 浏览器打开 http://localhost:5173

## 演示步骤

### 第 1 步：安全状态展示

打开应用后，首先展示顶部/配置区的安全状态：

- canUseInCompetition = false
- canConnectOfficial = false
- canOpenNetworkSockets = false
- OfficialLocked = locked

### 第 2 步：Mock 模式

默认进入 Mock 模式，展示动态数据：

- 游戏状态实时更新
- 机器人状态卡片
- 事件时间线
- 小地图

### 第 3 步：DevOfficial JSON 调试

在 ConfigPanel 中切换到 DevOfficial JSON 模式：

- 展示 JSON 格式的游戏状态
- 展示 ProtocolDebugPanel 的调试信息

### 第 4 步：DevOfficial protobuf-dev 调试

切换到 DevOfficial protobuf-dev 模式：

- 展示 Protobuf 编码/解码
- 展示二进制数据流

### 第 5 步：official-candidate codec

切换到 official-candidate codec 模式：

- 展示 official-candidate proto 编码
- 说明这不是官方 codec

### 第 6 步：Command fake publish

测试命令发送：

- 展示 CommandArea 组件
- 展示 fake publish 功能
- 说明这是 dry-run

### 第 7 步：Video dry-run

打开 Video Stream Panel：

- 展示 dry-run 模式
- 展示 UDP 3334 状态（未连接）
- 展示 HEVC 解码状态（未实现）

### 第 8 步：Diagnostics export

导出诊断数据：

- 点击 DiagnosticsPanel 的 Export 按钮
- 展示导出的 JSON 文件

### 第 9 步：Review Status Panel

打开 Review Status Panel：

- 展示 ReviewCandidateReport
- 展示安全警告
- 展示可演示项目列表

### 第 10 步：Official locked 检查

最后强调：

- Official remains locked
- 不能用于比赛
- 不能连接真实服务器

## 禁止演示

**绝对不能演示：**

1. 真实连接官方服务器
2. 真实 MQTT 连接
3. 真实 UDP 连接
4. 真实 HEVC 解码
5. 比赛模式

## 演示时间

完整演示约 15-20 分钟。

## 演示后

1. 强调当前版本限制
2. 说明后续版本计划
3. 回答问题
