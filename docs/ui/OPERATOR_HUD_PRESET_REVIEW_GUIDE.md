# Operator HUD Preset Review Guide

> v5.4.4 — Operator HUD Scenario Playback + Preset Polish
>
> **⚠️ 本版本只做 preset 评审。不接真实 MQTT。不接真实 UDP。不比赛可用。**

## 1. 预设列表

### Default — 默认布局
* 适用: 通用比赛、初次使用
* 优势: 组件均匀分布、易于理解、适合大多数场景
* 风险: 信息密度不高、可能错过关键告警

### VideoFirst — 视频优先
* 适用: 需要关注视频流、图传调试
* 优势: 视频区域最大化、关键状态仍在视野内
* 风险: 地图信息被压缩、告警区域较小

### RadarFirst — 雷达优先
* 适用: 需要全局视野、雷达预警场景、多机器人协调
* 优势: 地图区域最大化、机器人卡围绕地图、敌方位置一目了然
* 风险: 视频区域被压缩、诊断信息较少

### SentinelFocus — 哨兵聚焦
* 适用: 哨兵操作手、哨兵调试、哨兵控制命令
* 优势: 哨兵状态突出显示、哨兵血量单独显示、哨兵视角视频
* 风险: 其他机器人信息被压缩、不适合全局指挥

### LabDryRun — 实验室 Dry-Run
* 适用: 实验室测试、UI 评审、安全验证
* 优势: LabSafetyBadge 突出显示、诊断信息全显、无真实网络标记
* 风险: 不适合真实比赛、信息密度较低

### DiagnosticsReplay — 诊断回放
* 适用: 赛后分析、故障排查、回放历史数据
* 优势: 事件时间线突出显示、历史数据回放、诊断信息全显
* 风险: 不适合实时比赛、信息密度较低

## 2. 安全约束

所有 preset 必须保持：

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* officialLocked=true
* noRealNetwork=true
