# Operator HUD Layout Preview Plan

> v5.4.2 — Operator HUD Layout Preview
>
> **⚠️ 本版本只做前端 HUD 预览。不真实联网。不比赛可用。**

## 1. 目标

把当前 UI 从"安全/诊断面板"升级为"操作手 HUD 预览界面"，用于展示未来比赛中操作手真正需要看的信息。

## 2. 参考

* 借鉴南航 RM-UI-Designer 的交互设计思想：组件库、画布、属性面板、frame 切换。
* 只借鉴交互设计思想。
* 禁止复制 RM-UI-Designer 源码。
* 禁止复制 GPL-3.0 文件。
* 禁止生成下位机裁判 UI 代码。
* 禁止发送到裁判系统串口。

## 3. HUD 组件类型

* STATUS_CARD — 比赛状态卡（倒计时、比分、阶段）
* ROBOT_CARD — 机器人状态卡（血量、热量、等级、在线状态）
* MINI_MAP_PLACEHOLDER — 小地图占位
* ALERT_BANNER — 告警横幅（低血量、离线、罚时）
* VIDEO_OVERLAY_BOX — 视频叠加信息框
* DIAGNOSTICS_BADGE — 诊断徽章
* LAB_SAFETY_BADGE — 实验室安全徽章
* EVENT_TIMELINE — 事件时间线

## 4. 场景模型

* PRE_MATCH_CHECK — 赛前检查
* NORMAL_MATCH — 正常比赛
* RADAR_WARNING — 雷达预警
* LOW_HP_OR_OFFLINE — 低血量/离线
* LAB_DRY_RUN — 实验室 dry-run
* DIAGNOSTICS_REPLAY — 诊断回放

## 5. Layout Preset

* Default — 默认布局
* VideoFirst — 视频优先
* RadarFirst — 雷达优先
* SentinelFocus — 哨兵聚焦
* LabDryRun — 实验室 dry-run
* DiagnosticsReplay — 诊断回放

## 6. 安全约束

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* OfficialLocked=true
* noRealNetwork=true
* 不真实联网
* 不比赛可用
