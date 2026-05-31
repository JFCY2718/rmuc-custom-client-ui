# v5.2.0 Manual MQTT + UDP Video Lab Candidate Planning

> v5.2.0 — Manual Lab Candidate Planning
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 1. 本版本范围

- ✅ v5.2.0 只做 manual lab candidate planning
- ❌ 本版本不真实连接 MQTT
- ❌ 本版本不真实打开 UDP
- ❌ 本版本不真实解码 HEVC
- ❌ 本版本不改变 canConnectOfficial=false
- ❌ 本版本不改变 canOpenNetworkSockets=false
- ❌ 本版本不让 READY_FOR_LAB_TEST 通过
- ❌ 本版本不比赛可用

## 2. 官方文档证据基础

| 证据 | 状态 | 说明 |
|------|------|------|
| topic rule | CONFIRMED_BY_OFFICIAL_DOC | topic = instruction name |
| MQTT server | CONFIRMED_BY_OFFICIAL_DOC | 192.168.12.1 |
| MQTT port | CONFIRMED_BY_OFFICIAL_DOC | 3333 |
| MQTT transport | DOC_EXAMPLE_CONFIRMED | TCP example confirmed, real broker lab-unverified |
| client IP | CONFIRMED_BY_OFFICIAL_DOC | 192.168.12.2 |
| UDP video port | CONFIRMED_BY_OFFICIAL_DOC | 3334 |
| HEVC | DOC_CONFIRMED | doc-confirmed |
| UDP packet header | DOC_CONFIRMED | 8 bytes header |
| 6001 | SOURCE_UNKNOWN | 不得作为官方端口 |
| official standalone .proto | NOT_FOUND | 只有 PDF message definitions |
| real MQTT / UDP / HEVC | LAB_UNVERIFIED | 需要实验室验证 |

## 3. Manual Lab Only 原则

- 所有真实网络必须人工确认
- 所有真实网络必须在授权实验室环境
- 所有真实网络必须通过 lab token
- 所有真实网络必须默认 disabled
- 所有真实网络必须有 dry-run 预演
- 所有真实网络必须有 diagnostics export
- 所有真实网络必须可回滚
- 任何时候不得默认在普通启动路径中打开网络

## 4. MQTT Lab Plan

未来真实联调的人工步骤（不实现真实连接自动执行）：

1. 检查当前网络环境是否连接到赛事引擎实验室网络
2. 确认本机 IP 是否可设置为 192.168.12.2 或等价授权配置
3. 确认 broker 地址 192.168.12.1:3333 是否可达
4. 只读 subscribe 优先，不先 publish
5. 订阅低风险 server-to-client topic，例如 GameStatus
6. 记录 topic、QoS、payload size、decode result、timestamp
7. 导出 diagnostics
8. 人工确认后再考虑 publish client-to-server topic
9. 任何失败都不得自动重试轰炸 broker
10. 任何异常都必须关闭连接并保留日志

## 5. UDP 3334 Lab Plan

未来真实 UDP 收包步骤（不实现默认 bind）：

1. 确认授权实验室环境
2. 确认 UDP 3334 来源
3. 手动开启 receive-only mode
4. 收到包后只解析前 8 字节包头
5. 记录 frame_id、slice_id、frame_total_bytes、packet_size、timestamp
6. 不直接解码 HEVC
7. 只做 packet capture summary
8. 导出 diagnostics
9. 若没有包，记录 timeout，不自动重试
10. 不监听 6001

## 6. HEVC 延后原则

- v5.2 不做 HEVC 解码
- v5.2 只准备 video packet diagnostics
- HEVC decode/display 留到 v5.3
- 没有真实 UDP 包之前，不做解码器集成

## 7. v5.2 交付物

- lab readiness model
- manual lab runbooks
- dry-run UI
- diagnostics export schema
- QC scripts
- no-real-network guards

## 8. v5.3 入口条件

进入 v5.3 前必须满足：

- [ ] MQTT dry-run plan 完成
- [ ] UDP dry-run plan 完成
- [ ] diagnostics schema 完成
- [ ] 用户人工确认有授权实验室环境
- [ ] 才能进入真实 manual lab candidate
- [ ] HEVC 仍需等真实 UDP 包后再做

## 9. 安全声明

**v5.2.0 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不默认监听 UDP 3334 或 6001
- ❌ 不默认连接 192.168.12.1:3333
