# MQTT Manual Lab Runbook

> v5.2.0 — Manual Lab Planning
>
> **⚠️ 本 runbook 不执行真实连接。只做规划和 dry-run。**

## 目的

为未来真实 MQTT 联调提供标准化流程。

## 前置条件

- [ ] 授权实验室环境
- [ ] 赛事引擎可达
- [ ] 本机 IP 可设置为 192.168.12.2
- [ ] broker 192.168.12.1:3333 可达
- [ ] 用户人工确认
- [ ] rollback plan 已准备

## 禁止事项

- ❌ 不得默认连接
- ❌ 不得自动重试
- ❌ 不得轰炸 broker
- ❌ 不得在比赛现场默认启用
- ❌ 不得绕过 lab token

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
5. 记录 topic、QoS、payload、decode、timestamp
6. 导出 diagnostics
7. 人工确认后再 publish

## 只读 Subscribe 优先

- 先订阅 GameStatus（低风险）
- 不先 publish
- 人工确认后再考虑 publish

## Publish 禁止

- 除非用户人工确认
- 否则禁止 publish

## 失败处理

- 连接失败：记录日志，不自动重试
- subscribe 失败：记录日志，关闭连接
- decode 失败：记录日志，保留原始 payload
- 任何异常：关闭连接，保留日志

## Diagnostics 字段

- sessionId
- timestamp
- server
- port
- topic
- qos
- connected
- subscribed
- published
- payloadBytes
- decodeResult
- errors

## 回滚方式

1. 断开 MQTT 连接
2. 清除 RMUC_ALLOW_LAB_NETWORK
3. 恢复默认配置
4. 导出 diagnostics
