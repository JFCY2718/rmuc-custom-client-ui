# Operator HUD Mock Match State

> v5.4.3 — Operator HUD Data Binding + Mock Match State
>
> **⚠️ 本版本只使用 mock 数据。不接真实 MQTT。不接真实 UDP。不比赛可用。**

## 1. Mock Match State 定义

* MatchPhase — 比赛阶段
* RobotDisplayState — 机器人显示状态
* TeamDisplayState — 队伍显示状态
* RadarWarningState — 雷达预警状态
* BuffZoneState — 增益区状态
* MiniMapDisplayState — 小地图显示状态
* VideoOverlayDisplayState — 视频叠加显示状态

## 2. 场景 Mock 数据

* 赛前检查 — 所有机器人在线，未开始
* 正常比赛 — 进行中，有比分和血量变化
* 雷达预警 — 敌方接近，雷达告警
* 低血量/离线 — 机器人低血量或离线
* 实验室 dry-run — mock 数据，无真实网络
* 诊断回放 — 比赛结束，回放模式

## 3. 安全约束

所有 mock state 必须保持：

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* officialLocked=true
* noRealNetwork=true
