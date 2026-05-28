# RMUC Custom Client UI - Handoff to Next Claude Code Session

> 最后更新：v3.9.0

## Current Version

* 当前最新 tag：v3.9.0
* 当前分支：main
* 远程：origin/main (https://github.com/JFCY2718/rmuc-custom-client-ui.git)
* 工作区预期：clean

## Project Goal

构建 RMUC 自定义客户端 UI：

* Web UI / Mock 模式
* DevOfficial 模式（JSON / Protobuf codec）
* protobuf binary S->C / C->S fake 链路
* OfficialLocked / OfficialReadiness / OfficialLabGate
* Tauri 桌面壳（src-tauri/）
* Rust 网络桥（dry-run + gated scaffold）
* UDP 3334 / HEVC 图传规划
* 诊断 / QC / 发布前检查
* 手动实验室测试框架
* **当前仍不能用于比赛**

## Completed Milestones

| 版本 | 摘要 |
|------|------|
| v1.0.0 | UI 客户端壳基线版 |
| v1.1.0 | GameState 统一状态模型骨架 |
| v1.2.0 | Mock 数据迁移到 GameState |
| v1.3.0 | CommandIntent 命令映射调度骨架 |
| v1.4.0 | MQTT / ProtoBuf 占位层 |
| v1.5.0 | 官方 topic 审计状态 |
| v1.6.0 | ProtoBuf 工作流 scaffold |
| v1.7.0 | GameState 全局状态扩展 |
| v1.8.0 | Dev Protocol Integration（FakeMqttClient） |
| v2.0.0 | Minimal Client Runtime（Mock/DevOfficial/OfficialLocked） |
| v2.0.1 | Runtime QA checklist |
| v2.1.0 | Official Protocol Asset Grounding |
| v2.2.0 | Communication Protocol V1.3.1 提取 |
| v2.3.0 | 37 个 ProtoBuf message 字段审计 |
| v2.4.0 | ProtoBuf 工具链策略（protobufjs） |
| v2.5.0 | Dev proto candidate + local verification |
| v2.6.0 | Dev binary protocol integration |
| v2.7.0 | Dev mapper coverage（13 个消息映射） |
| v2.8.0 | Command binary publish（5 个命令） |
| v2.9.0 | Official topic readiness / rate guard |
| v3.0.0 | Official adapter lab gate |
| v3.1.0 | MQTT client evaluation（lab-disabled） |
| v3.2.0 | Tauri bridge feasibility scaffold |
| v3.3.0 | Tauri minimal desktop shell |
| v3.4.0 | Tauri network bridge dry-run channels |
| v3.5.0 | Video stream state placeholder（UDP 3334 / HEVC） |
| v3.6.0 | Desktop runtime guards + diagnostics |
| v3.7.0 | Packaging / lab readiness / diagnostics export |
| v3.8.0 | Gated Rust networking scaffold（UDP bind / TCP connect） |
| v3.9.0 | Manual lab harness + Tauri env fix guide |

## Absolute Safety Rules

新会话必须遵守：

* 不修改 `src/protocol/topics.ts`，除非有官方来源
* 不解锁 OfficialLocked
* 不替换 PlaceholderProtoCodec 为正式实现
* 不把 dev proto 当 official proto
* 不把 UNKNOWN topic 当 official topic
* 不默认打开 UDP/TCP socket
* 不默认执行 `UdpSocket::bind`
* 不默认执行 `TcpStream::connect`
* 不自动连接官方服务器
* 不做真实 HEVC 解码
* 所有真实网络只能 manual-only，并要求 `RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY`

## Key Directories

```
src/protocol/                — 协议层（topics, protobuf, mqtt, commands）
src/state/runtime/           — 运行时状态（officialLabGate, clientRuntime）
src/state/video/             — 视频流状态（videoStreamState, useVideoStreamStore）
src/state/diagnostics/       — 诊断状态（diagnosticsState, useDiagnosticsStore, export）
src/platform/tauri/          — Tauri bridge（tauriBridgeClient, labNetworkTypes, video）
src-tauri/                   — Rust 后端（lib.rs, network_guard, lab_env, udp/mqtt lab）
scripts/protocol/            — 协议验证脚本
scripts/platform/            — 平台验证脚本
scripts/qc/                  — QC 脚本（desktop-runtime, tauri-env, network-gate, release-sanity）
scripts/lab/                 — 手动实验室脚本（env-check, preflight）
docs/protocol/               — 协议文档
docs/platform/               — 平台文档（Tauri, V3.x 版本说明）
docs/qc/                     — QC 文档（readiness, packaging, release sanity）
docs/lab/                    — 实验室文档（harness, log template, rollback）
```

## Required Verification Commands

```bash
# Protocol 层
npm run protocol:check
npm run protocol:assets
npm run protocol:field-audit
npm run protocol:dev-proto
npm run protocol:dev-binary-flow
npm run protocol:dev-mapper
npm run protocol:dev-command
npm run protocol:readiness
npm run protocol:lab-gate
npm run protocol:mqtt-eval

# Platform 层
npm run platform:tauri-check
npm run platform:tauri-shell
npm run platform:tauri-network
npm run platform:video-scaffold

# QC 层
npm run qc:desktop-runtime
npm run qc:tauri-env
npm run qc:tauri-install-hint
npm run qc:release-sanity
npm run qc:full-local
npm run qc:network-gate

# Lab 层
npm run lab:env-check
npm run lab:preflight

# 构建
npm run build
```

## Next Recommended Sprint

建议下一版：**v4.0.0** 或按实际需要调整。

可选方向：
1. **如果 Tauri 环境就绪** — 手动运行 `tauri:dev` 验证桌面壳
2. **如果官方 topic/proto 就绪** — 进入 official lab candidate
3. **HEVC 解码方案评估** — FFmpeg / 硬件解码器集成
4. **Rust gated socket 手动测试** — 在隔离实验室环境下验证 UDP bind / TCP connect

## New Session Boot Instructions

新会话开始时应该读取：

1. `docs/HANDOFF_TO_NEXT_CC_SESSION.md`（本文件）
2. `CLAUDE.md`
3. `README.md`
4. `package.json`
5. `docs/PROTOCOL_GAP_REGISTER.md`
6. `docs/platform/V3_8_GATED_RUST_NETWORKING.md`
7. `docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md`
8. `src-tauri/src/network_guard.rs`
9. `src-tauri/src/lab_env.rs`

## System Environment Notes

当前系统（Ubuntu 22.04）：
- Node.js v22.22.3 ✅
- npm 10.9.8 ✅
- Rust/Cargo ❌ 未安装
- WebKitGTK ❌ 未安装

如需 Tauri 构建，参考：`docs/platform/TAURI_UBUNTU_22_04_SETUP.md`
运行 `npm run qc:tauri-install-hint` 获取安装建议。
