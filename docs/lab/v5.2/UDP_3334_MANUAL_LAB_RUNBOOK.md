# UDP 3334 Manual Lab Runbook

> v5.2.0 — Manual Lab Planning
>
> **⚠️ 本 runbook 不执行真实 bind。只做规划和 dry-run。**

## 目的

为未来真实 UDP 3334 收包提供标准化流程。

## 前置条件

- [ ] 授权实验室环境
- [ ] UDP 3334 视频流来源确认
- [ ] 用户人工确认
- [ ] rollback plan 已准备

## 禁止事项

- ❌ 不得默认 bind
- ❌ 不得监听 6001
- ❌ 不得自动重试
- ❌ 不得在比赛现场默认启用
- ❌ 不得绕过 lab token

## Dry-run 步骤

1. 检查网络环境
2. 确认 UDP 3334 来源
3. 确认端口可用性
4. 生成 dry-run diagnostics
5. 导出报告

## 未来人工真实 UDP Receive 步骤

1. 设置 RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
2. 确认 UDP 3334 来源
3. 手动开启 receive-only mode
4. 收到包后只解析前 8 字节包头
5. 记录 frame_id、slice_id、frame_total_bytes、packet_size、timestamp
6. 不直接解码 HEVC
7. 只做 packet capture summary
8. 导出 diagnostics

## 只解析包头

- 前 8 字节：
  - frame_id (4 bytes)
  - slice_id (2 bytes)
  - frame_total_bytes (2 bytes)
- 不解码 HEVC
- 只做 packet capture summary

## 不监听 6001

- 6001 = SOURCE_UNKNOWN
- 不得作为官方端口
- 不得监听

## Timeout 处理

- 若没有包，记录 timeout
- 不自动重试
- 导出 diagnostics

## Diagnostics 字段

- sessionId
- timestamp
- port
- bindAttempted
- packetsReceived
- headerParsed
- frameId
- sliceId
- frameTotalBytes
- errors

## 回滚方式

1. 关闭 UDP socket
2. 清除 RMUC_ALLOW_LAB_NETWORK
3. 恢复默认配置
4. 导出 diagnostics
