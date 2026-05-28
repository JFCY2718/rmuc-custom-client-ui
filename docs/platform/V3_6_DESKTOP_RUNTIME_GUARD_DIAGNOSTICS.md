# v3.6 Desktop Runtime Guard + Diagnostics

> 最后更新：v3.6.0

## v3.6 做了什么

v3.6 合并了原计划中的 3 个阶段，建立了桌面运行时安全门禁、Rust UDP/MQTT 网络 lab-disabled scaffold、Tauri 环境检查、日志与诊断基础。

### 具体交付

#### A. Rust 网络 lab-disabled scaffold

1. **network_guard.rs** — NetworkLabGuardState，默认全部禁用
2. **udp_video_lab.rs** — UDP 3334 lab scaffold，socket_opened=false
3. **mqtt_tcp_lab.rs** — MQTT TCP lab scaffold，tcp_connected=false
4. **lib.rs 增强** — 新增 6 个 Tauri commands

#### B. 前端 bridge client 扩展

5. **labNetworkTypes.ts** — TS 类型定义
6. **tauriBridgeClient.ts 增强** — 新增 6 个方法
7. **VideoStreamPanel.tsx 增强** — 新增 2 个按钮
8. **ConfigPanel.tsx 增强** — 新增 Desktop Runtime Diagnostics 区域

#### C. 日志与诊断基础

9. **diagnosticsState.ts** — 诊断事件类型定义
10. **useDiagnosticsStore.ts** — Zustand 状态管理
11. **DiagnosticsPanel.tsx** — 诊断面板 UI
12. **ConfigPanel 集成** — DiagnosticsPanel 折叠区域

#### D. 桌面 QC 脚本

13. **desktop-runtime-qc.mjs** — 桌面运行时 QC 脚本
14. **package.json** — 新增 `qc:desktop-runtime` 脚本

#### E. 文档

15. **V3_6_DESKTOP_RUNTIME_GUARD_DIAGNOSTICS.md** — 本文档
16. **PROTOCOL_GAP_REGISTER.md** — 更新 v3.6 状态
17. **README.md** — 更新 v3.6 说明

## NetworkLabGuard 的作用

NetworkLabGuard 是 Rust 层的网络安全门禁：

```rust
NetworkLabGuardState {
    enabled: false,           // 默认未启用
    dry_run_only: true,       // 默认 dry-run only
    allow_udp_bind: false,    // 默认不允许 UDP bind
    allow_mqtt_tcp_connect: false,  // 默认不允许 MQTT TCP connect
    allow_hevc_decode: false, // 默认不允许 HEVC 解码
    reason: "Default guard: all network operations disabled",
}
```

**作用：**
- 防止真实 socket 操作
- 控制 UDP/MQTT/HEVC 的实验室权限
- 提供统一的安全评估接口

## UDP video lab scaffold 的边界

UDP video lab scaffold 提供：

- `get_udp_video_lab_plan()` — 返回计划，不打开 socket
- `simulate_udp_video_status()` — 返回模拟状态
- `simulate_udp_packet_stats()` — 返回模拟统计（全零）

**边界：**
- socket_opened = false
- bind_allowed = false
- receive_allowed = false
- dry_run_only = true
- 不调用 UdpSocket::bind / recv_from / send_to

## MQTT TCP lab scaffold 的边界

MQTT TCP lab scaffold 提供：

- `get_mqtt_tcp_lab_plan()` — 返回计划，不连接
- `simulate_mqtt_tcp_status()` — 返回模拟状态

**边界：**
- tcp_connected = false
- connect_allowed = false
- dry_run_only = true
- 不调用 TcpStream::connect

## 为什么现在仍不 bind UDP / 不 connect TCP

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — 没有官方 .proto 文件
4. **安全第一** — 先建立门禁，再考虑实现
5. **渐进式开发** — 先验证架构安全性

## DiagnosticsPanel 的用途

DiagnosticsPanel 提供：

- 诊断事件列表（info/warning/error/success）
- 事件分类（runtime/protocol/tauri/mqtt/udp/video/official-lock/build）
- 最多保留 100 条事件
- Clear 和 Add Demo 按钮

**用途：**
- 记录运行时状态
- 追踪协议层事件
- 调试 Tauri 桥接问题
- 监控网络操作状态

## desktop-runtime-qc 如何使用

```bash
npm run qc:desktop-runtime
```

**检查项：**
- src-tauri/ 结构完整性
- Rust/Cargo 可用性（warning only）
- lib.rs 不包含真实 UdpSocket::bind
- mqtt_tcp_lab.rs 不包含 TcpStream::connect
- DiagnosticsPanel 集成状态

## Rust/Cargo/WebKitGTK 环境注意事项

- **Rust/Cargo** — 需要手动安装（https://rustup.rs）
- **WebKitGTK** — Linux 需要 `libwebkit2gtk-4.1-dev`
- **系统依赖** — 不同平台依赖不同
- **QC 脚本** — 如果 Rust/Cargo 不可用，只记录 warning，不失败

## 下一步 v3.7

v3.7 可选择：

1. **Rust gated socket lab implementation** — 在门禁控制下实现真实 UDP/TCP socket
2. **Tauri build / packaging QC** — 验证 Tauri 构建和打包流程
3. **HEVC 解码方案评估** — FFmpeg / 硬件解码器集成评估

## 当前仍不能用于比赛

1. **Official Locked** — OfficialReadiness 要求 canConnectOfficial=true
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — 没有官方 .proto 文件
4. **Rust commands 只有 dry-run** — 不连接真实网络
5. **HEVC 解码未实现** — 只做规划
6. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口
7. **视频流未接入** — 不接收真实 UDP 视频流
8. **所有网络操作 lab-disabled** — 需要显式启用门禁
