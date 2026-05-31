# v5.0.1 Evidence Gap Closure

> v5.0.0 补丁版本 — 证据缺口收敛 + v5.1 入口条件检查
>
> **⚠️ v5.0.2 correction note: v5.0.1 对 topic/QoS/frequency/UDP port 判断过度保守或错误。**
> **详见：[V5_0_2_EVIDENCE_CORRECTION_PATCH.md](V5_0_2_EVIDENCE_CORRECTION_PATCH.md)**
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 1. 当前 v5.0.0 证据状态

**⚠️ v5.0.2 correction note: 以下表格中的 topic/QoS/frequency/UDP port 判断已被纠正。**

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

**v5.0.2 纠正后：topic rule = CONFIRMED_BY_OFFICIAL_DOC，QoS/frequency = CONFIRMED_BY_OFFICIAL_DOC，UDP 3334 = CONFIRMED_BY_OFFICIAL_DOC，6001 = SOURCE_UNKNOWN。**

## 2. v5.1 入口条件

**⚠️ v5.0.2 correction note: v5.1 入口条件已调整。**

### 条件 A：官方资料补齐

进入 v5.1.0 前必须满足以下所有条件：

- [x] 官方 topic rule 明确（CONFIRMED_BY_OFFICIAL_DOC：topic 为对应指令名）
- [ ] 官方 .proto 文件获得，或官方确认 PDF 派生 schema 可用于实现
- [x] QoS / frequency 明确（CONFIRMED_BY_OFFICIAL_DOC：指令概览表给出）
- [x] broker transport 明确（DOC_EXAMPLE_CONFIRMED：示例代码使用 TCP MQTT）
- [x] UDP / HEVC 端口与编码格式明确（CONFIRMED_BY_OFFICIAL_DOC：3334 / HEVC）

### 条件 B：人工决定进入"受限 v5.1"

如果用户明确确认，即使官方 .proto 未获得，也可以进入 v5.1.0，但必须满足：

- [ ] 用户明确确认：只做 schema alignment / readiness UI，不做真实联网
- [ ] canConnectOfficial 仍 false
- [ ] network socket 仍 false
- [ ] 不进入 MQTT manual lab

### v5.0.2 结论

**可以进入 v5.1.0 schema alignment / readiness UI only，但不能进入真实 MQTT / UDP / HEVC lab network。**

## 3. v5.1 禁止事项

v5.1.0 不得：

- ❌ 真实连接 MQTT
- ❌ 默认连接 192.168.12.1
- ❌ 默认监听 UDP
- ❌ 修改 topics.ts 为真实 topic
- ❌ 解锁 Official
- ❌ 声称比赛可用

## 4. UDP 端口统一说明

**⚠️ v5.0.2 correction note: v5.0.1 对 UDP 端口判断错误。**

### 端口来源分析

| 端口 | 来源 | 可信度 | 说明 |
|------|------|--------|------|
| 3334 | 通信协议 V1.3.1 自定义客户端协议 | 高（官方文档） | 官方通信协议明确指定 |
| 6001 | 来源不明 | 无 | 当前没有可追溯官方证据 |

### 统一结论（v5.0.2 纠正后）

- **官方证据**：UDP HEVC 视频流端口为 **3334**
- **6001**：SOURCE_UNKNOWN，不得作为官方端口
- **v5.0.2 决定**：以官方证据 3334 为准，6001 标记为 SOURCE_UNKNOWN

### 安全要求

- ❌ 未经官方证据和实验室验证，不允许任何代码默认监听任一端口
- ❌ 不允许自动 bind UDP socket
- ❌ 不允许自动接收 UDP 数据

## 5. 后续路线建议

**⚠️ v5.0.2 correction note: 后续路线已调整。**

### 进入 v5.1.0（可以）

进入 v5.1.0 Official Schema Alignment + Readiness Candidate：
- 对齐 official-candidate schema 与官方 PDF message definitions
- 更新 readiness UI
- 仍不真实联网

### 进入 v5.2+（需要人工确认）

进入 v5.2.0 Manual MQTT + UDP Video Manual Lab Candidate：
- 需要人工确认
- 需要实验室验证
- canConnectOfficial 仍 false（除非人工确认）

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
