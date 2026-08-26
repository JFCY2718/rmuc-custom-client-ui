# Compressed Version Roadmap

> v5.4.6 — 压缩后推荐路线
>
> **⚠️ 本路线基于 v5.4.6 Operator Feedback Triage + HUD Usability Fix Plan 完成后进行调整。**
>
> **⚠️ v5.3.1 UI Freeze 已完成。v5.4.6 反馈整理与修复计划已建立。不接真实 MQTT/UDP。不比赛可用。不伪造反馈。**

## 背景

v5.0.2 证据纠偏后，以下证据状态已明确：

- **MQTT topic rule**：CONFIRMED_BY_OFFICIAL_DOC（topic 为对应指令名）
- **QoS / frequency**：CONFIRMED_BY_OFFICIAL_DOC（指令概览表给出）
- **broker transport**：DOC_EXAMPLE_CONFIRMED（示例代码使用 TCP MQTT）
- **官方 .proto 文件**：NOT_FOUND（只有 PDF message definitions）
- **UDP 端口**：3334 = CONFIRMED_BY_OFFICIAL_DOC
- **HEVC 编码**：DOC_CONFIRMED_HEVC / LAB_UNVERIFIED

因此，v5.1 可以进入 schema alignment / readiness UI only，但不能进入真实联网。

## 压缩后路线

| 新版本 | 合并原计划 | 实际允许范围 | 是否真实联网 |
|--------|-----------|-------------|-------------|
| v5.0.0 | 原 v5.0 + 部分 v5.1 | Official evidence patch + evidence status model | 否 |
| v5.0.1 | 证据缺口收敛 | v5.1 入口条件检查 + 端口统一 + 路线校准 | 否 |
| v5.0.2 | 证据纠偏 | 证据状态纠正 + v5.1 入口调整 | 否 |
| v5.1.0 | 原 v5.1 + 部分 v5.2 前置 | Official schema alignment + readiness UI candidate | 否 |
| v5.2.0 | 原 v5.2 + v5.3 | Manual MQTT lab candidate + UDP video lab candidate | 仅 manual lab-only |
| v5.2.1 | 授权门禁 | Manual lab authorization gate | 否 |
| v5.3.0 | 原 v5.2.2 + v5.3 + v5.3.1 | Combined manual lab dry-run + controlled read-only candidate | 否（仅 dry-run） |
| v5.3.1 | Operator review | UI freeze acceptance pack + operator review | 否（UI 冻结） |
| v5.4.0 | 原 v5.4 | Controlled real read-only lab execution | 仅 manual lab-only |
| v6.0.0 | 原 v6.0 + v6.1 | Competition readiness gate + field hardening | 人工确认后 |
| v6.1.0 | 原 v6.2 + v6.3 | Fault recovery/logging + operator training | 人工确认后 |
| v7.0.0 | 原 v6.4 + v7.0 | Pre-competition freeze + competition candidate | 最终人工确认 |

## 当前状态

**v5.4.6 已完成：** Operator Feedback Triage + HUD Usability Fix Plan（反馈整理与修复计划）

**v5.4.5 已完成：** Operator Review / HUD Usability Acceptance（操作手可用性验收）

**v5.4.4 已完成：** Operator HUD Scenario Playback + Preset Polish（场景播放 + 预设评审）

**v5.4.3 已完成：** Operator HUD Data Binding + Mock Match State（动态 HUD 预览）

**v5.4.2 已完成：** Operator HUD Layout Preview（操作手 HUD 预览界面）

**v5.4.1 已完成：** Handoff / No-Real-Network Wording Fix（文档同步补丁）

**v5.4.0 已完成：** Controlled Real Read-Only Lab Execution（用户已授权）

**v5.3.1 已完成：** Operator Review + UI Freeze Acceptance Pack（UI 第一阶段完成）

**下一步：** 收集真实 operator feedback 后，进入 v5.4.7 HUD Usability Fixes。如果有授权实验室 diagnostics，进入 v5.5 Diagnostics Replay Hardening / HEVC Packet Preparation。自动化流程不执行真实网络（真实网络操作必须由人工手动执行）。

## 重点说明

### 为什么 v5.1 不能合并 manual MQTT / UDP

1. **官方 .proto 未获取** — 只有 PDF message definitions，没有独立 .proto 文件
2. **真实 MQTT 未验证** — 需要连接实际赛事引擎验证
3. **真实 UDP 未验证** — 需要实验室收包验证
4. **真实 HEVC 未验证** — 需要实验室解码显示验证

### v5.0.2 纠偏后的证据状态

1. **topic rule**：CONFIRMED_BY_OFFICIAL_DOC（topic 为对应指令名）
2. **QoS / frequency**：CONFIRMED_BY_OFFICIAL_DOC（指令概览表给出）
3. **broker transport**：DOC_EXAMPLE_CONFIRMED（示例代码使用 TCP MQTT）
4. **UDP 3334**：CONFIRMED_BY_OFFICIAL_DOC
5. **HEVC**：DOC_CONFIRMED_HEVC / LAB_UNVERIFIED

### 合并版本的原则

- ✅ 减少 tag 数量
- ✅ 保持安全 QC
- ✅ 每个版本都必须跑最小安全 QC
- ✅ 每个进入 lab 的版本必须手动确认

### 合并版本的限制

- ❌ 不能减少安全 QC
- ❌ 不能跳过手动确认
- ❌ 不能默认联网
- ❌ 不能声称比赛可用

## 版本详细说明

### v5.1.0：Official Schema Alignment + Readiness Candidate

**范围：**
- 对齐 official-candidate schema 与官方文档证据
- 更新 readiness UI
- 仍不真实联网

**前提条件：**
- 官方 topic 字符串确认（或人工确认进入受限 v5.1）
- 官方 .proto 文件获取（或人工确认使用 PDF 派生 schema）

**禁止：**
- ❌ 真实连接 MQTT
- ❌ 默认连接 192.168.12.1
- ❌ 默认监听 UDP
- ❌ 修改 topics.ts 为真实 topic

### v5.2.0：Manual MQTT Lab Candidate + UDP Video Lab Candidate

**范围：**
- 手动 MQTT 连接候选
- UDP 视频接收候选
- 仅 manual lab-only

**前提条件：**
- topic rule 已确认（✅ CONFIRMED_BY_OFFICIAL_DOC）
- QoS / frequency 已确认（✅ CONFIRMED_BY_OFFICIAL_DOC）
- broker transport 已确认（✅ DOC_EXAMPLE_CONFIRMED）
- UDP 端口已确认（✅ 3334 CONFIRMED_BY_OFFICIAL_DOC）
- 人工确认进入 lab

**安全要求：**
- ❌ 不默认联网
- ❌ 需要 RMUC_ALLOW_LAB_NETWORK 环境变量
- ❌ 需要 OfficialLabGate 手动开启
- ❌ 需要 rollback plan

### v5.3.0：HEVC Display Candidate + Integrated Lab Release

**范围：**
- HEVC 解码候选
- 集成实验室测试包

**前提条件：**
- UDP 视频接收验证通过
- HEVC 解码方案确认
- 人工确认进入 lab

### v6.0.0：Competition Readiness Gate + Field Hardening

**范围：**
- 比赛准备门禁
- 现场测试加固

**前提条件：**
- 所有实验室测试通过
- 人工确认进入比赛准备

### v6.1.0：Fault Recovery/Logging + Operator Training

**范围：**
- 故障恢复/日志
- 操作员培训

### v7.0.0：Pre-Competition Freeze + Competition Candidate

**范围：**
- 赛前冻结
- 比赛候选

**前提条件：**
- 所有测试通过
- 最终人工确认

## 安全声明

**每个版本都必须：**

1. 运行最小安全 QC
2. 保持 canConnectOfficial=false（除非人工确认）
3. 保持 canUseInCompetition=false（除非人工确认）
4. 保持 canOpenNetworkSockets=false（除非人工确认）
5. 不默认联网
6. 不声称比赛可用（除非人工确认）
