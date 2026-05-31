# v5.0.1 Evidence Gap Closure

> v5.0.0 补丁版本 — 证据缺口收敛 + v5.1 入口条件检查
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 1. 当前 v5.0.0 证据状态

| 项目 | v5.0.0 状态 | 是否阻塞 v5.1 | 说明 |
|------|-------------|---------------|------|
| MQTT topic 字符串 | TODO_VERIFY | 是 | 文档只确认消息存在，不确认真实 topic 字符串 |
| 官方 .proto 文件 | 未获取 | 是 | 当前 schema 为 PDF 派生，不是官方原始 .proto |
| QoS 级别 | TODO_VERIFY | 是 | 未确认 |
| 消息频率 | TODO_VERIFY | 是 | 未确认 |
| broker transport | TODO_VERIFY | 是 | TCP / WebSocket 未确认 |
| UDP / HEVC | LAB_UNVERIFIED | 是 | 文档确认存在，但未实测 |
| UDP 端口 | 6001 evidence / 旧规划可能存在 3334 | 是 | 需要统一并记录来源 |
| canConnectOfficial | false | 否 | 必须保持 |
| canUseInCompetition | false | 否 | 必须保持 |
| canOpenNetworkSockets | false | 否 | 必须保持 |

## 2. v5.1 入口条件

### 条件 A：官方资料补齐

进入 v5.1.0 前必须满足以下所有条件：

- [ ] 官方 topic 字符串明确
- [ ] 官方 .proto 文件获得，或官方确认 PDF 派生 schema 可用于实现
- [ ] QoS / frequency 明确
- [ ] broker transport 明确
- [ ] UDP / HEVC 端口与编码格式明确

### 条件 B：人工决定进入"受限 v5.1"

如果用户明确确认，即使 topic/QoS/frequency 未补齐，也可以进入 v5.1.0，但必须满足：

- [ ] 用户明确确认：只做 schema alignment / readiness UI，不做真实联网
- [ ] canConnectOfficial 仍 false
- [ ] network socket 仍 false
- [ ] 不进入 MQTT manual lab

### 不满足条件时

如果两个条件都不满足：

- ❌ 不进入 v5.1.0
- ⏸️ 继续停留在 v5.0.x 补证据

## 3. v5.1 禁止事项

v5.1.0 不得：

- ❌ 真实连接 MQTT
- ❌ 默认连接 192.168.12.1
- ❌ 默认监听 UDP
- ❌ 修改 topics.ts 为真实 topic
- ❌ 解锁 Official
- ❌ 声称比赛可用

## 4. UDP 端口统一说明

### 端口来源分析

| 端口 | 来源 | 可信度 | 说明 |
|------|------|--------|------|
| 6001 | PDF V1.3.1 Section 2.3 | 高（官方文档） | 官方通信协议明确指定 |
| 3334 | 早期项目规划 | 低（推测） | 项目早期规划，非官方来源 |

### 统一结论

- **官方证据**：UDP HEVC 视频流端口为 **6001**
- **旧规划**：项目早期使用 3334，但无官方依据
- **v5.0.1 决定**：以官方证据 6001 为准，3334 标记为 deprecated

### 安全要求

- ❌ 未经官方证据和实验室验证，不允许任何代码默认监听任一端口
- ❌ 不允许自动 bind UDP socket
- ❌ 不允许自动接收 UDP 数据

## 5. 后续路线建议

### 如果证据补齐

进入 v5.1.0 Official Schema Alignment + Readiness Candidate：
- 对齐 official-candidate schema 与官方 .proto
- 更新 readiness UI
- 仍不真实联网

### 如果证据未补齐

进入 v5.0.2 Official Evidence Supplement：
- 继续补充官方证据
- 更新 evidence status
- 等待官方资料

### 如果用户要求合并路线

v5.1.0 只能合并"schema alignment + readiness UI"，不能合并 manual MQTT / UDP 实验室联网。

## 6. 安全声明

**v5.0.1 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不把 UNKNOWN topic 当作官方 topic
- ❌ 不把 PDF 派生 schema 当作官方 .proto
- ❌ 不默认监听 UDP 6001 或 3334
