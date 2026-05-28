# Lab Test Readiness Checklist

> 最后更新：v3.7.0

## 当前状态：仍不能用于比赛

**所有网络操作 lab-disabled / dry-run。OfficialLocked 继续锁定。**

## Lab Test 前必须确认

| # | 检查项 | 当前状态 | 备注 |
|---|--------|----------|------|
| 1 | 官方 topic / QoS / frequency 已确认 | ❌ 未确认 | 所有 topic 为 UNVERIFIED |
| 2 | 官方 .proto 或严格复核 schema 已确认 | ❌ 未确认 | dev proto 不是官方 |
| 3 | OfficialReadiness 不再 LOCKED 的条件明确 | ❌ 仍 LOCKED | canConnectOfficial=false |
| 4 | OfficialLabGate 手动开启且 dryRunOnly 策略明确 | ⚠️ 默认未启用 | 需手动配置 |
| 5 | Rust/Cargo/WebKitGTK 环境可用 | ⚠️ 需检查 | 系统依赖 |
| 6 | Tauri build 可通过 | ⚠️ 需手动验证 | 依赖 Rust 环境 |
| 7 | MQTT 3333 网络路径确认 | ❌ 未确认 | 不连接真实 broker |
| 8 | UDP 3334 网络路径确认 | ❌ 未确认 | 不打开真实 socket |
| 9 | HEVC 解码方案确认 | ❌ 未确认 | 不解码真实 HEVC |
| 10 | 日志与诊断导出可用 | ✅ 已建立 | DiagnosticsPanel + export |

## 手动测试步骤

### 1. Mock 模式
- 切换到 Mock 数据源
- 确认 UI 正常渲染
- 确认 GameState 更新正常

### 2. DevOfficial JSON
- 切换到 DevOfficial 模式
- 使用 JSON codec
- 确认 ProtocolDebugPanel 显示正常

### 3. DevOfficial Protobuf
- 切换 codec mode 到 protobuf
- 确认 encode/decode 正常
- 确认 mapper 覆盖率

### 4. Command fake publish
- 发送 MapClickCmd
- 确认 fake publish 成功
- 确认 ProjectileExchangeCommand 被拦截

### 5. Video dry-run
- Apply UDP 3334 Dry-run Plan
- Check HEVC Decode Capability
- Simulate Dry-run Frame Event
- 确认所有操作为 dry-run

### 6. Diagnostics export
- Add Demo Diagnostics
- Export Diagnostics JSON
- Copy Diagnostics Summary
- 确认导出内容正确

### 7. OfficialLocked 检查
- 确认 OfficialReadiness = LOCKED
- 确认 canConnectOfficial = false
- 确认 OfficialLabGate 默认未启用

## v3.8 Gated Socket Code

v3.8 新增了 gated 的 Rust socket 代码路径：

- `src-tauri/src/udp_socket_lab_impl.rs` — Gated UDP bind（默认不执行）
- `src-tauri/src/mqtt_tcp_lab_impl.rs` — Gated TCP connect（默认不执行）
- `src-tauri/src/lab_env.rs` — RMUC_ALLOW_LAB_NETWORK 环境变量检查
- `npm run qc:network-gate` — 网络门禁安全 QC

**gated socket code exists but is disabled by default。**

## v3.9 Manual Lab Harness

v3.9 新增了手动实验室测试框架：

- `docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md` — 手动测试手册
- `docs/lab/LAB_TEST_LOG_TEMPLATE.md` — 测试日志模板
- `docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md` — 回滚计划
- `docs/platform/TAURI_UBUNTU_22_04_SETUP.md` — Tauri 环境修复指南
- `npm run lab:env-check` — 检查 lab 环境变量
- `npm run lab:preflight` — 实验室预检
- `npm run qc:tauri-install-hint` — Tauri 安装提示

**手动网络测试要求：**
- RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
- 隔离实验室网络
- 测试日志已开启
- 回滚计划已准备
- Diagnostics export 已保存

## 明确禁止

- **不得在 topic/proto/mapper 未确认时连接官方服务器**
- **不得在未通过 gate 时打开真实网络**
- **不得在 OfficialLocked 时发送真实命令**
- **不得修改 src/protocol/topics.ts**
- **不得修改 OfficialLocked 默认锁定逻辑**
