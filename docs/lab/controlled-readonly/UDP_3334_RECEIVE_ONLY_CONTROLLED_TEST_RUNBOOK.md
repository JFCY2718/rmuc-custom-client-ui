# UDP 3334 Receive-Only Controlled Test Runbook

> v5.3.0 — Combined Manual Lab Dry-Run + Controlled Read-Only Candidate
>
> **⚠️ 本 runbook 不执行真实 bind。只做规划和 dry-run。真实测试需要用户明确授权后由人工触发。**

## 目的

为未来真实 UDP 3334 收包提供标准化流程。

## 前置条件

- [ ] 授权实验室环境
- [ ] UDP 3334 视频流来源确认
- [ ] 用户人工确认授权语句
- [ ] rollback plan 已准备
- [ ] dry-run 预检查通过
- [ ] lab token 有效

## 授权语句

用户必须提供：

> 我确认当前处于授权实验室环境，可以进行 manual lab-only MQTT/UDP receive 测试。允许在人工触发、dry-run 预检查通过、网络门禁开启的前提下，进行一次受控的 MQTT 只读订阅和 UDP 3334 receive-only 测试。不得 publish 控制指令，不得启用 HEVC 解码，不得用于比赛。

## 禁止事项

- ❌ 不得默认 bind
- ❌ 不得监听 6001
- ❌ 不得自动重试
- ❌ 不得在比赛现场默认启用
- ❌ 不得绕过 lab token
- ❌ 不得 HEVC 解码
- ❌ 不得用于比赛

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
- port: 3334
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
