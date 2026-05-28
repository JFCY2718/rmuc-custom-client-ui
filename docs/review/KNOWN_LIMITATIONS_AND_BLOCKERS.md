# Known Limitations and Blockers

> v4.6.0 — 当前已知限制和阻断项

## 当前限制

| # | 限制 | 影响 | 状态 |
|---|------|------|------|
| 1 | topic 仍 UNKNOWN | 不能连接官方 MQTT broker | 阻断 |
| 2 | QoS / frequency 未确认 | 不能正确配置 MQTT 客户端 | 阻断 |
| 3 | official-candidate proto 不是官方 .proto | 字段号可能不正确 | 风险 |
| 4 | real MQTT 未启用 | 不能接收真实比赛数据 | 阻断 |
| 5 | real UDP 3334 未启用 | 不能接收视频流 | 阻断 |
| 6 | HEVC 未真实解码 | 不能显示视频 | 阻断 |
| 7 | OfficialLocked 仍锁定 | 不能进行官方连接 | 阻断 |
| 8 | 当前不能用于比赛 | 缺少官方认证 | 阻断 |

## 阻断原因详情

### 1. topic 仍 UNKNOWN

PDF V1.3.1 未提供任何 MQTT topic 字符串。所有 topic 证据为 NONE。
message name ≠ MQTT topic，不能假设 topic 和 message name 相同。

### 2. QoS / frequency 未确认

PDF 未指定 MQTT QoS 级别和消息频率。当前使用保守默认值（QoS 1, 300ms）。

### 3. official-candidate proto 不是官方 .proto

基于 PDF 字段审计推导，字段号为 candidate-only 推导值。
不得放入 official/ 目录，不得用于比赛。

### 4-5. real MQTT / UDP 未启用

需要 topic 确认、QoS 确认、broker 地址确认后才能启用。

### 6. HEVC 未真实解码

视频流协议已规划（UDP 3334 / port 6001），但解码未实现。

### 7. OfficialLocked 仍锁定

canConnectOfficial 硬编码为 false，所有 topic 未确认。

## 下一步需要的外部条件

1. **官方 topic 字符串** — 来自官方 .proto、官方文档、或官方确认
2. **官方 .proto 文件** — 从 RoboMaster 官方获取
3. **QoS / frequency 确认** — 官方文档或测试确认
4. **broker 地址和 transport** — MQTT TCP / WebSocket 确认
