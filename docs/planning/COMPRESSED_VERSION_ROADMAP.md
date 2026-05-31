# Compressed Version Roadmap

> v5.0.1 — 压缩后推荐路线
>
> **⚠️ 本路线基于 v5.0.0 发现的证据缺口进行调整。**

## 背景

v5.0.0 发现以下证据仍 TODO_VERIFY：
- MQTT topic 字符串
- QoS / frequency
- broker transport
- 官方 .proto 文件
- UDP / HEVC 端口与编码

因此，原计划中 v5.2（Manual MQTT Lab）和 v5.3（UDP Video Lab）不能合并到 v5.1。

## 压缩后路线

| 新版本 | 合并原计划 | 实际允许范围 | 是否真实联网 |
|--------|-----------|-------------|-------------|
| v5.0.0 | 原 v5.0 + 部分 v5.1 | Official evidence patch + evidence status model | 否 |
| v5.0.1 | 证据缺口收敛 | v5.1 入口条件检查 + 端口统一 + 路线校准 | 否 |
| v5.1.0 | 原 v5.1 + 部分 v5.2 前置 | Official schema alignment + readiness UI candidate | 否 |
| v5.2.0 | 原 v5.2 + v5.3 | Manual MQTT lab candidate + UDP video lab candidate | 仅 manual lab-only |
| v5.3.0 | 原 v5.4 + v5.5 | HEVC display candidate + integrated lab release | 仅 manual lab-only |
| v6.0.0 | 原 v6.0 + v6.1 | Competition readiness gate + field hardening | 人工确认后 |
| v6.1.0 | 原 v6.2 + v6.3 | Fault recovery/logging + operator training | 人工确认后 |
| v7.0.0 | 原 v6.4 + v7.0 | Pre-competition freeze + competition candidate | 最终人工确认 |

## 重点说明

### 为什么 v5.1 不能合并 manual MQTT / UDP

1. **topic 未确认** — 所有 MQTT topic 为 TODO_VERIFY
2. **QoS / frequency 未确认** — 无法正确配置 MQTT 客户端
3. **官方 .proto 未获取** — 只有 PDF 派生 schema
4. **UDP 端口未验证** — 6001（官方）vs 3334（旧规划）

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
- 官方 topic 字符串确认
- QoS / frequency 确认
- broker transport 确认
- UDP 端口确认（6001）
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
