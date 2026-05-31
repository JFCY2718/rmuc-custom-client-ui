# HUD Usability Fix Plan v5.4.6

> v5.4.6 — Operator Feedback Triage + HUD Usability Fix Plan
>
> **⚠️ 没有人工反馈时不做 UI 修改。不接真实 MQTT/UDP。不比赛可用。**

## 修复原则

1. **没有人工反馈时不做 UI 修改**
2. **有人工反馈后优先修 high severity**
3. **v5.4.7 才做具体 UI 修复**
4. **本版本只计划，不盲改**

## 当前状态

**status: WAITING_FOR_OPERATOR_FEEDBACK**

当前没有人工反馈，fix plan 为空。等待真实操作手填写反馈表后，再制定修复计划。

## 修复优先级

### CRITICAL
* 影响操作安全的问题
* 操作手误以为可以真实联网
* 操作手误以为可以比赛使用

### HIGH
* 影响关键态势理解的问题
* 最高优先级告警不可见
* 3 秒内看不懂关键信息

### MEDIUM
* 影响操作效率的问题
* 预设不适合操作习惯
* 场景切换不清晰

### LOW
* 文字清晰度问题
* 组件位置微调
* 信息密度调整

## v5.4.7 修复范围

等待人工反馈后确定：

* 哪些 preset 需要调整
* 哪些 alert 需要修改
* 哪些 scene 需要优化
* 哪些组件需要重排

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
