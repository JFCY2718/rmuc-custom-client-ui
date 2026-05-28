# Manual Lab Network Test Harness

> 最后更新：v3.9.0

## 当前状态

**默认不触网，不能用于比赛。** 所有网络操作 dry-run / lab-disabled。

## 本文档用途

本文档只用于未来实验室手动测试。不是比赛操作手册。

## 前置条件（必须全部满足）

1. **官方 topic / QoS / frequency 已确认**
   - 所有 topic 从 UNVERIFIED → CONFIRMED
   - QoS 级别已确认
   - 消息频率已确认

2. **官方 proto / codec / mapper 已确认或实验范围明确**
   - 官方 .proto 文件已获取
   - 或实验范围已明确限定

3. **OfficialReadiness 与 OfficialLabGate 结论已记录**
   - OfficialReadiness 状态已记录
   - OfficialLabGate 配置已审查
   - 风险已确认

4. **设备处于隔离实验室网络**
   - 不在比赛现场
   - 不在生产网络
   - 网络环境可控

5. **操作者明确设置环境变量**
   ```bash
   export RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
   ```

6. **测试日志已开启**
   - 使用 LAB_TEST_LOG_TEMPLATE.md 记录
   - 保存 diagnostics export

## 手动测试分类

### A. UDP bind smoke test

**目的：** 验证 UDP socket 能否在受控环境下 bind 到指定端口。

**前置：** RMUC_ALLOW_LAB_NETWORK 有效

**步骤：**
1. 确认环境变量已设置
2. 运行 `npm run lab:env-check` 确认 token 有效
3. 通过 Tauri evaluateGatedUdpBindRequest 进行评估
4. 记录结果到 test log

**注意：** 本版本不提供自动 bind 命令。

### B. MQTT TCP connect smoke test

**目的：** 验证 TCP 能否在受控环境下连接到指定 host:port。

**前置：** RMUC_ALLOW_LAB_NETWORK 有效

**步骤：**
1. 确认环境变量已设置
2. 运行 `npm run lab:env-check` 确认 token 有效
3. 通过 Tauri evaluateGatedMqttTcpConnectRequest 进行评估
4. 记录结果到 test log

**注意：** 本版本不提供自动 connect 命令。

### C. UDP video receive future test

**目的：** 未来验证 UDP 视频流接收。

**状态：** 未实现。需要 HEVC 解码器。

### D. HEVC decode future test

**目的：** 未来验证 HEVC 解码。

**状态：** 未实现。需要 FFmpeg 或硬件解码器。

## 明确禁止

- **不得在比赛现场直接运行**
- **不得在未知网络运行**
- **不得在 topic/proto 未确认时连接官方服务器**
- **不得绕过 gate**
- **不得自动设置 RMUC_ALLOW_LAB_NETWORK**
- **不得在 npm 脚本中自动 bind UDP 或 connect TCP**
