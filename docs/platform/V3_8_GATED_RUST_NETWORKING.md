# v3.8 Gated Rust Networking + Lab Safety Scan

> 最后更新：v3.8.0

## v3.8 做了什么

v3.8 开始建立真实 Rust socket 代码路径的"受控实验室骨架"，但所有真实 bind/connect 默认禁止，必须被 NetworkLabGuard、环境变量、显式配置、capability、QC 扫描共同限制。

### 具体交付

#### A. Rust lab network gate policy

1. **network_guard.rs 增强** — 新增 LabNetworkUnlockRequest / LabNetworkDecision / evaluate_lab_network_unlock
2. **lab_env.rs** — RMUC_ALLOW_LAB_NETWORK 环境变量检查

#### B. Gated UDP socket scaffold

3. **udp_socket_lab_impl.rs** — 第一个包含真实 UdpSocket 代码路径的文件（默认不执行）
4. **udp_video_lab.rs 更新** — 增加对 gated 实现的引用

#### C. Gated MQTT TCP scaffold

5. **mqtt_tcp_lab_impl.rs** — 第一个包含真实 TcpStream connect 代码路径的文件（默认不执行）
6. **mqtt_tcp_lab.rs 更新** — 增加对 gated 实现的引用

#### D. Tauri command 层

7. **lib.rs 增强** — 新增 3 个 Tauri commands（只暴露 evaluation，不暴露真实执行）

#### E. 前端类型与 bridge client

8. **labNetworkTypes.ts 增强** — 新增 7 个 TS 类型
9. **tauriBridgeClient.ts 增强** — 新增 3 个方法
10. **ConfigPanel.tsx 增强** — 新增 Lab env / gate evaluation 按钮

#### F. 安全扫描脚本

11. **network-gate-safety-qc.mjs** — 网络门禁安全 QC
12. **desktop-runtime-qc.mjs 更新** — 适配 v3.8 gated scaffold

#### G. 文档

13. **V3_8_GATED_RUST_NETWORKING.md** — 本文档
14. **package.json 更新** — 新增 qc:network-gate 脚本

## 为什么开始写 gated socket 代码但默认不执行

1. **渐进式开发** — 先建立代码路径，再逐步启用
2. **安全第一** — 多层门禁确保默认安全
3. **实验室验证** — 为后续手动 lab 测试做准备
4. **代码审查** — 先写代码，再审查安全性

## RMUC_ALLOW_LAB_NETWORK 的作用

环境变量 `RMUC_ALLOW_LAB_NETWORK` 是实验室网络操作的必要条件之一：

- 只有值严格等于 `I_UNDERSTAND_THIS_IS_LAB_ONLY` 才返回 true
- 默认 false（未设置或值不匹配）
- 不在日志中输出实际值，只输出 present/valid
- 是 LabNetworkUnlockRequest 的必要检查项之一

## I_UNDERSTAND_THIS_IS_LAB_ONLY token 的意义

这个 token 的意义：

1. **显式确认** — 操作者必须明确知道自己在做实验室操作
2. **防止误操作** — 不会意外触发真实网络操作
3. **审计追踪** — 环境变量设置可被系统审计
4. **安全边界** — 与 acknowledged_risk / dry_run_only 共同构成多层防护

## UDP bind gate 的限制

`evaluate_gated_udp_bind_request` 的限制：

- 默认 dry_run_only=true → blocked
- acknowledged_risk=false → blocked
- env token 缺失 → blocked
- 即使 evaluation passed，也不实际打开 socket
- UI 只调用 evaluation，不提供真实 bind 按钮

## MQTT TCP connect gate 的限制

`evaluate_gated_mqtt_tcp_connect_request` 的限制：

- 默认 dry_run_only=true → blocked
- acknowledged_risk=false → blocked
- env token 缺失 → blocked
- 即使 evaluation passed，也不实际连接
- UI 只调用 evaluation，不提供真实 connect 按钮

## 为什么仍不 publish/subscribe

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNVERIFIED
3. **Proto 未确认** — 没有官方 .proto 文件
4. **安全第一** — 先验证连接安全性，再考虑协议交互

## 为什么仍不 receive UDP video

1. **HEVC 解码未实现** — 接收数据也无法解码
2. **Official Locked** — 不连接官方视频流
3. **安全第一** — 先验证 bind 安全性，再考虑 receive

## network-gate-safety-qc 如何使用

```bash
npm run qc:network-gate
```

**检查项：**
- 关键文件存在性
- udp_socket_lab_impl.rs 包含 gating 关键字
- mqtt_tcp_lab_impl.rs 包含 gating 关键字
- lib.rs 不包含直接无条件 socket 调用
- ConfigPanel 不包含真实连接按钮

## 下一步 v3.9

v3.9 可选择：

1. **如果实验室条件具备，可以做 manual lab-only UDP bind smoke test**
2. **先做 Tauri build 环境修复**
3. **HEVC 解码方案评估**

## 当前仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNVERIFIED
3. **Proto 未确认** — 没有官方 .proto 文件
4. **Rust socket 代码 gated** — 默认不执行
5. **HEVC 解码未实现** — 只做规划
6. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口
