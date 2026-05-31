# v5.4.0 Controlled Real Read-Only Lab Execution Guide

> v5.4.0 — 受控真实只读实验室执行指南
>
> **⚠️ 真实网络操作必须由用户手动执行。Claude Code 不执行真实网络。**

## 1. 前置条件

- [x] 用户已提供授权语句 ✅
- [ ] RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY 已设置
- [ ] 本机 IP = 192.168.12.2
- [ ] broker 192.168.12.1:3333 可达
- [ ] UDP 3334 视频流来源确认
- [ ] dry-run preflight 检查通过
- [ ] rollback plan 已准备

## 2. 授权状态

用户已提供授权语句：

> 我确认当前处于授权实验室环境，可以进行 manual lab-only MQTT/UDP receive 测试。允许在人工触发、dry-run 预检查通过、网络门禁开启的前提下，进行一次受控的 MQTT 只读订阅和 UDP 3334 receive-only 测试。不得 publish 控制指令，不得启用 HEVC 解码，不得用于比赛。

## 3. MQTT 只读 Subscribe 执行步骤

**必须由用户手动执行：**

1. 设置环境变量：
   ```bash
   export RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
   ```

2. 确认本机 IP：
   ```bash
   ip addr show | grep 192.168.12.2
   ```

3. 确认 broker 可达：
   ```bash
   ping -c 3 192.168.12.1
   ```

4. 执行 dry-run preflight：
   ```bash
   npm run lab:preflight
   ```

5. **用户手动触发 MQTT connect**（在 Tauri 桌面版中）
   - 打开客户端
   - 找到 MQTT Lab Control 区域
   - 点击 "Connect to Broker (Manual)"
   - 确认连接成功

6. **用户手动触发 subscribe GameStatus**
   - 点击 "Subscribe GameStatus (Read-Only)"
   - 确认订阅成功

7. 记录结果：
   - topic: GameStatus
   - QoS: 1
   - payload bytes: 记录实际值
   - decode result: 记录实际值
   - timestamp: 记录实际值

8. 导出 diagnostics：
   - 点击 "Export Diagnostics JSON"

9. **用户手动断开连接**
   - 点击 "Disconnect"

## 4. UDP 3334 Receive-Only 执行步骤

**必须由用户手动执行：**

1. 确认 UDP 3334 视频流来源

2. 执行 dry-run preflight：
   ```bash
   npm run lab:preflight
   ```

3. **用户手动触发 UDP bind 3334**
   - 打开客户端
   - 找到 UDP Lab Control 区域
   - 点击 "Bind UDP 3334 (Receive-Only)"
   - 确认 bind 成功

4. 收到包后只解析前 8 字节包头：
   - frame_id (4 bytes)
   - slice_id (2 bytes)
   - frame_total_bytes (2 bytes)

5. 记录结果：
   - frame_id: 记录实际值
   - slice_id: 记录实际值
   - frame_total_bytes: 记录实际值
   - packet_size: 记录实际值
   - timestamp: 记录实际值

6. **不解码 HEVC**

7. 导出 diagnostics

8. **用户手动关闭 socket**
   - 点击 "Close UDP Socket"

## 5. 禁止事项

- ❌ 不得 publish 控制指令
- ❌ 不得启用 HEVC 解码
- ❌ 不得用于比赛
- ❌ 不得自动重试轰炸 broker
- ❌ 不得监听 6001
- ❌ 不得绕过 lab token

## 6. 失败处理

- 连接失败：记录日志，不自动重试，导出 diagnostics
- subscribe 失败：记录日志，关闭连接，导出 diagnostics
- bind 失败：记录日志，不自动重试，导出 diagnostics
- 收包超时：记录 timeout，不自动重试，导出 diagnostics

## 7. 回滚方式

1. 断开 MQTT 连接
2. 关闭 UDP socket
3. 清除 RMUC_ALLOW_LAB_NETWORK
4. 恢复默认配置
5. 导出 diagnostics

## 8. Diagnostics 字段

### MQTT

- sessionId
- timestamp
- server: 192.168.12.1
- port: 3333
- topic: GameStatus
- qos: 1
- connected
- subscribed
- published: false (永远)
- payloadBytes
- decodeResult
- errors

### UDP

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

### Safety

- canConnectOfficial: false
- canOpenNetworkSockets: false
- canUseInCompetition: false
- officialLocked: true
- labVerified: false
