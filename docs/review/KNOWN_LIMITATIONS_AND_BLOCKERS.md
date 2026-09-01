# Known Limitations and Blockers

> v5.5 — 当前已知限制和阻断项
>
> v5.5 变化：topic 字符串、QoS、frequency、broker 地址、UDP 图传端口均已由
> 官方 V2.0.0（20260626）PDF 确认，不再是阻断项。剩余阻断项集中在 proto
> 字段定义与真实链路实现上。

## 当前限制

| # | 限制 | 影响 | 状态 |
|---|------|------|------|
| 1 | official-candidate proto 不是官方 .proto | 字段号可能不正确 | **阻断** |
| 2 | V2.0.0 修订过的 5 条消息字段未重新核对 | 这些消息解码可能错误 | **阻断** |
| 3 | ProjectileExchangeCommand_UNVERIFIED 来源未知 | 该指令不得发送 | 风险 |
| 4 | real MQTT 未启用 | 不能接收真实比赛数据 | **阻断** |
| 5 | real UDP 3334 未启用 | 不能接收视频流 | **阻断** |
| 6 | HEVC 未真实解码 | 不能显示视频 | **阻断** |
| 7 | 指令 ACK / NACK 未实现 | 无法确认指令是否被服务器接受 | **阻断** |
| 8 | publish 失败被吞掉 | 发送失败对调用方不可见 | 风险 |
| 9 | OfficialLocked 仍锁定 | 不能进行官方连接 | **阻断** |
| 10 | 当前不能用于比赛 | 上述阻断项未清 | **阻断** |

## 已解除的限制（v5.5）

以下曾是阻断项，已由官方 V2.0.0 PDF 确认解除。详见
`docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md`：

| 原限制 | 现状 | 依据 |
|--------|------|------|
| topic 仍 UNKNOWN | **已确认**：topic = 消息名 | V2.0.0 §2 正文（p.44）+ 附录三示例代码（p.82-83） |
| QoS 未确认 | **已确认**：全部消息 QoS = 1 | V2.0.0 表 2-1 |
| frequency 未确认 | **已确认**：逐条频率见证据登记表 | V2.0.0 表 2-1 |
| broker 地址未确认 | **已确认**：`192.168.12.1:3333`，客户端 `192.168.12.2` | V2.0.0 §2 正文 |
| UDP 图传端口存疑 | **已确认**：3334（6001 = SOURCE_UNKNOWN） | V2.0.0 §2 正文 |

⚠️ **注意**：topic 名字确认 ≠ 可以真实连接。`allowedInOfficial` 在
`topicRegistry.ts` 中仍恒为 `false`，因为下面的阻断项还没清。

## 阻断原因详情

### 1. official-candidate proto 不是官方 .proto

基于 PDF 字段审计推导，字段号为 candidate-only 推导值。
不得放入 `official/` 目录，不得用于比赛。
官方不以独立文件形式发布 `.proto`，只能从 PDF §2.2 正文逐条誊录字段。

### 2. V2.0.0 修订过的 5 条消息字段未重新核对

官方 V2.0.0 changelog 点名修改了以下消息的字段定义，本仓库的
official-candidate schema 是基于更早版本推导的，**这 5 条必须重新核对**：

- `GameStatus`
- `SentryStatusSync`
- `SentryCtrlCommand`
- `AirSupportStatusSync`
- `AirSupportCommand`

（V1.3.1 还把 `MapClickInfoNotify` 拆分为 `MapClickInfo` + `MapClickCmd`，
本仓库已按拆分后的形态处理。）

### 3. ProjectileExchangeCommand_UNVERIFIED 来源未知

此指令**不在**官方 V2.0.0 指令表（§2.2.1–2.2.36，共 36 条）中，
无法确认它是否真实存在。`commandDispatcher` 对其硬编码拒绝发送。

### 4-5. real MQTT / UDP 未启用

传输层参数已确认（broker `192.168.12.1:3333`、UDP `3334`、QoS 1），
但仍未启用真实连接——等待 proto 字段核对完成与实验室授权流程。

### 6. HEVC 未真实解码

视频流协议已确认（UDP 3334，60fps，1920x1080，HEVC/H.265，无重传，
每包前 8 字节为帧编号 2B + 分片序号 2B + 总字节数 4B 大端头，
单包最大 1400B / 负载 1392B），但解码未实现。

### 7. 指令 ACK / NACK 未实现

发送指令后没有回执处理机制，无法判断服务器是否接受了指令。

### 8. publish 失败被吞掉

`CommandDispatcher.dispatch()` 捕获注入的 `publish` 抛出的异常后只记日志，
仍返回 `ok: true`——真实发送失败对调用方不可见。
已有特征测试记录此行为（`commandDispatcher.test.ts`）。

### 9. OfficialLocked 仍锁定

`canConnectOfficial` 硬编码为 `false`，`allowedInOfficial` 恒为 `false`。

## 下一步需要的外部条件

1. ~~官方 topic 字符串~~ — **已获得**（V2.0.0 PDF）
2. ~~QoS / frequency 确认~~ — **已获得**（V2.0.0 表 2-1）
3. ~~broker 地址和 transport~~ — **已获得**（MQTT TCP `192.168.12.1:3333`）
4. **官方 .proto 字段逐条誊录** — 需人工从 V2.0.0 PDF §2.2 抄录 36 条消息的
   字段名/类型/字段号，官方不提供可下载的 `.proto` 文件
5. **实验室授权与真实链路联调** — 需要真实裁判系统环境
