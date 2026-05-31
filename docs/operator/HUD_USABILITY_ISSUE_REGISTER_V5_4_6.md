# HUD Usability Issue Register v5.4.6

> v5.4.6 — Operator Feedback Triage + HUD Usability Fix Plan
>
> **⚠️ 本版本不伪造 operator feedback。没有人工反馈时不做 UI 修复。不接真实 MQTT/UDP。不比赛可用。**

## 问题分类

* layout issue — 布局问题
* alert issue — 告警问题
* preset issue — 预设问题
* scene playback issue — 场景播放问题
* diagnostics issue — 诊断问题
* safety visibility issue — 安全可见性问题
* text clarity issue — 文字清晰度问题

## Issue 字段

* id — 问题 ID
* source feedback — 来源反馈
* severity — 严重程度 (CRITICAL / HIGH / MEDIUM / LOW)
* affected preset — 影响的预设
* affected scene — 影响的场景
* proposed fix — 建议修复方案
* status — 状态

## 当前 Issue 列表

**status: WAITING_FOR_OPERATOR_INPUT**

当前没有人工反馈，issue register 为空。等待真实操作手填写反馈表后，再归类问题。

## 安全约束

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* OfficialLocked=true
* noRealNetwork=true
* 不接真实 MQTT
* 不接真实 UDP
* 不做 HEVC decode
* 不比赛可用
* 不伪造 operator feedback
