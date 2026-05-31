# MQTT Read-Only Controlled Test Runbook

> v5.3.0 — Combined Manual Lab Dry-Run + Controlled Read-Only Candidate
>
> **⚠️ 本 runbook 不执行真实连接。只做规划和 dry-run。真实测试需要用户明确授权后由人工触发。**

## 目的

为未来真实 MQTT 只读 subscribe 提供标准化流程。

## 前置条件

- [ ] 授权实验室环境
- [ ] 赛事引擎可达
- [ ] 本机 IP 可设置为 192.168.12.2
- [ ] broker 192.168.12.1:3333 可达
- [ ] 用户人工确认授权语句
- [ ] rollback plan 已准备
- [ ] dry-run 预检查通过
- [ ] lab token 有效

## 授权语句

用户必须提供：

> 我确认当前处于授权实验室环境，可以进行 manual lab-only MQTT/UDP receive 测试。允许在人工触发、dry-run 预检查通过、网络门禁开启的前提下，进行一次受控的 MQTT 只读订阅和 UDP 3334 receive-only 测试。不得 publish 控制指令，不得启用 HEVC 解码，不得用于比赛。

## 禁止事项

- ❌ 不得默认连接
- ❌ 不得自动重试
- ❌ 不得轰炸 broker
- ❌ 不得在比赛现场默认启用
- ❌ 不得绕过 lab token
- ❌ 不得 publish 控制指令
- ❌ 不得启用 HEVC 解码
- ❌ 不得用于比赛

## Dry-run 步骤

1. 检查网络环境
2. 确认 broker 可达性（ping）
3. 确认 topic 列表
4. 确认 QoS 配置
5. 生成 dry-run diagnostics
6. 导出报告

## 未来人工真实连接步骤

1. 设置 RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
2. 确认本机 IP = 192.168.12.2
3. 确认 broker = 192.168.12.1:3333
4. 只读 subscribe GameStatus
5. 记录 topic、QoS、payload bytes、decode result、timestamp
6. 导出 diagnostics
7. 人工确认后再考虑 publish（v5.3 不允许 publish）

## 只读 Subscribe 优先

- 先订阅 GameStatus（低风险）
- 不先 publish
- v5.3 不允许 publish

## Publish 禁止

- v5.3 不允许 publish
- 除非用户人工确认且进入 v5.4+

## 失败处理

- 连接失败：记录日志，不自动重试
- subscribe 失败：记录日志，关闭连接
- decode 失败：记录日志，保留原始 payload
- 任何异常：关闭连接，保留日志

## Diagnostics 字段

- sessionId
- timestamp
- server: 192.168.12.1
- port: 3333
- topic
- qos
- connected
- subscribed
- published: false (v5.3)
- payloadBytes
- decodeResult
- errors

## 回滚方式

1. 断开 MQTT 连接
2. 清除 RMUC_ALLOW_LAB_NETWORK
3. 恢复默认配置
4. 导出 diagnostics
