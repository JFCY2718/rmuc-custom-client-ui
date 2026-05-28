# v3.1 MQTT Client Dependency Evaluation

> 最后更新：v3.1.0

## v3.1 做了什么

v3.1 评估并建立了真实 MQTT client 的 lab-only 接入脚手架，为后续官方实验室环境连接做准备。本版本仍然不连接真实官方服务器，不解锁 Official，不默认启用真实 MQTT。

### 具体交付

1. **V3_1_MQTT_CLIENT_EVALUATION.md** — MQTT.js 依赖评估文档
2. **realMqttClientStatus.ts** — 真实 MQTT client 状态评估
3. **mqttJsClientAdapter.ts** — lab-disabled MQTT.js adapter
4. **createOfficialAdapterFactory.ts 增强** — 新增 mqttjs-lab-disabled 模式
5. **ConfigPanel.tsx 增强** — 显示 MQTT client evaluation 摘要
6. **verify-mqtt-client-evaluation.mjs** — MQTT client 评估验证脚本
7. **文档更新** — PROTOCOL_GAP_REGISTER、README

## MQTT.js / mqtt 依赖评估

### 候选库

- **mqtt.js** (npm: `mqtt`)
- Node.js 与浏览器均有支持
- 生态成熟，文档完善

### 优点

1. **跨平台支持** — Node.js 和浏览器均可使用
2. **WebSocket 支持** — 浏览器端可通过 WebSocket 连接
3. **完整的 MQTT 协议支持** — MQTT 3.1.1 / 5.0
4. **活跃维护** — 社区活跃，问题修复及时

### 风险

1. **浏览器端限制** — 浏览器端通常需要 MQTT over WebSocket，不能直接原生 TCP 连接 broker
2. **官方 broker 兼容性** — 如果官方 broker (192.168.12.1:3333) 不提供 WebSocket，浏览器端无法直接连接
3. **打包体积** — mqtt.js 会增加前端 bundle 大小
4. **安全限制** — 浏览器的 WebSocket 安全策略可能限制连接

### 对当前项目的影响

1. **纯 Vite 浏览器模式** — 当前项目是纯 Vite 前端应用，可能无法直接连官方 192.168.12.1:3333 原生 MQTT/TCP
2. **WebSocket 依赖** — 如果官方 broker 不提供 WebSocket，需要 Tauri/Node 后端桥接
3. **lab-only scaffold** — 当前只建立 lab-only scaffold，不触网

### 结论

v3.1 可以引入或准备 MQTT.js adapter，但默认 disabled。真实连接需后续 lab gate + transport 确认。

**当前决策：不安装 mqtt npm 包，只创建接口和文档。**

原因：
1. 当前项目是纯 Vite 浏览器应用
2. 官方 broker 可能不支持 WebSocket
3. 安装 mqtt 包会增加 bundle 大小但无法直接使用
4. 需要先确认官方 broker 的 WebSocket 支持情况

推迟到以下阶段：
- 确认官方 broker 支持 WebSocket → 直接在浏览器端使用 mqtt.js
- 确认官方 broker 不支持 WebSocket → 需要 Tauri/Node bridge

## 为什么当前 Vite 前端不能假设能直连官方 3333

1. **浏览器安全限制** — 浏览器只能通过 WebSocket 连接，不能直接 TCP
2. **官方 broker 配置未知** — 192.168.12.1:3333 是否支持 WebSocket 未确认
3. **CORS/同源策略** — 浏览器可能阻止跨域 WebSocket 连接
4. **协议版本** — 官方 broker 可能使用特定 MQTT 版本或扩展

## 为什么后续可能需要 Tauri bridge / Node bridge

如果官方 broker 不支持 WebSocket：
1. **Tauri bridge** — 使用 Tauri 的 Rust 后端建立原生 TCP 连接，前端通过 IPC 通信
2. **Node bridge** — 使用 Node.js 后端建立原生 TCP 连接，前端通过 WebSocket 或 HTTP 通信
3. **混合方案** — 部分功能在前端，部分在后端

## mqttJsClientAdapter 为什么默认 disabled

1. **安全考虑** — 默认不连接任何外部服务
2. **readiness 限制** — OfficialReadiness 要求 canConnectOfficial=true
3. **lab gate 限制** — OfficialLabGate 要求 enabled=true + dryRunOnly=false
4. **transport 未知** — 需要确认官方 broker 的 WebSocket 支持

## protocol:mqtt-eval 如何验证

`npm run protocol:mqtt-eval` 运行验证：

1. 检查 realMqttClientStatus evaluation
2. 验证 rawTcpSupportedInBrowser=false
3. 验证 websocketRequiredInBrowser=true
4. 验证 MqttJsClientAdapter 默认不能 connect
5. 验证 dryRunOnly=true 时不触网
6. 验证 createOfficialAdapterFactory("mqttjs-lab-disabled") 不产生可真实连接 adapter

## 下一步：v3.2

v3.2 计划：UDP/HEVC 图传链路骨架，或 Tauri bridge 可行性验证

- 评估 Tauri bridge 可行性
- 确认官方 broker 的 WebSocket 支持
- 如果支持 WebSocket，安装 mqtt.js 并实现真实连接
- 如果不支持 WebSocket，实现 Tauri bridge
