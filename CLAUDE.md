# RMUC Custom Client UI

RoboMaster 自定义客户端 UI — 当前仍不能用于比赛。

## 项目目标

构建 RMUC 自定义客户端 UI，支持 Mock / DevOfficial / OfficialLocked 三模式运行，
包含 Tauri 桌面壳、Rust 网络桥、UDP 3334 / HEVC 图传规划、诊断与 QC 体系。

## 绝对安全规则

以下规则不可违反：

- 不修改 `src/protocol/topics.ts`，除非有官方来源
- 不解锁 OfficialLocked（canConnectOfficial 必须为 false）
- 不替换 PlaceholderProtoCodec 为正式实现
- 不把 dev proto 当 official proto
- 不把 UNKNOWN topic 当 official topic
- 不默认打开 UDP/TCP socket
- 不默认执行 `UdpSocket::bind` 或 `TcpStream::connect`
- 不自动连接官方服务器
- 不做真实 HEVC 解码
- 所有真实网络只能 manual-only，要求 `RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY`

## 必跑验证命令

每次版本发布前必须全部通过：

```bash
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
npm run platform:tauri-check
npm run platform:tauri-shell
npm run platform:tauri-network
npm run platform:video-scaffold
npm run qc:desktop-runtime
npm run qc:tauri-env
npm run qc:tauri-install-hint
npm run qc:release-sanity
npm run qc:full-local
npm run qc:network-gate
npm run official:matrix
npm run official:candidate-proto
npm run official:compare-schema
npm run official:candidate-codec
npm run official:candidate-binary-flow
npm run official:candidate-mapper
npm run official:topic-evidence
npm run official:unlock-criteria
npm run official:topic-safety
npm run release:artifact-inventory
npm run release:locked-candidate
npm run release:locked-summary
npm run release:artifact-integrity
npm run release:verify-artifact-integrity
npm run review:demo-candidate
npm run review:summary
npm run team:handoff
npm run lab:env-check
npm run lab:preflight
npm run build
```

## Git / Tag 工作流

- 分支：main，与 origin/main 同步
- 工作区必须干净才能 commit
- Tag 格式：`vX.Y.Z`（annotated）
- Commit 前必须通过所有验证命令
- 不修改已发布的 tag

## 当前最新版本

v5.4.6 — Operator Feedback Triage + HUD Usability Fix Plan

## 版本历史（近八版）

* v5.3.1 — Operator Review + UI Freeze Acceptance Pack。UI 第一阶段完成。No real network execution。
* v5.4.0 — Controlled Real Read-Only Lab Execution（用户已授权）。仍不得默认真实联网。canConnectOfficial=false。
* v5.4.1 — 文档同步补丁，修复 handoff / no-real-network 表述。
* v5.4.2 — Operator HUD Layout Preview。操作手 HUD 预览界面。南航项目只做交互参考，不复制源码。不真实联网。不比赛可用。
* v5.4.3 — Operator HUD Data Binding + Mock Match State。动态 HUD 预览，mock 数据绑定。不接真实 MQTT/UDP。不比赛可用。
* v5.4.4 — Operator HUD Scenario Playback + Preset Polish。场景播放控制、时间线、告警优先级、预设评审。不接真实 MQTT/UDP。不比赛可用。
* v5.4.5 — Operator Review / HUD Usability Acceptance。操作手可用性验收、演示脚本、反馈表单。不接真实 MQTT/UDP。不比赛可用。
* v5.4.6 — Operator Feedback Triage + HUD Usability Fix Plan。反馈整理、问题登记、修复计划。不接真实 MQTT/UDP。不比赛可用。不伪造反馈。

## 安全边界

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* OfficialLocked=true
* 不默认真实联网
* 不默认执行 UdpSocket::bind 或 TcpStream::connect
* 不做真实 HEVC 解码
* READY_FOR_LAB_TEST 仍不得通过

## 交接文档

完整交接文档：`docs/HANDOFF_TO_NEXT_CC_SESSION.md`

## 关键路径

- 协议层：`src/protocol/`
- 运行时状态：`src/state/runtime/`
- 视频状态：`src/state/video/`
- 诊断状态：`src/state/diagnostics/`
- Tauri bridge：`src/platform/tauri/`
- Rust 后端：`src-tauri/src/`
- QC 脚本：`scripts/qc/`
- Lab 脚本：`scripts/lab/`
- 文档：`docs/`
