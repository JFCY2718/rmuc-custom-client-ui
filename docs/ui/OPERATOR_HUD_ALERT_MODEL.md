# Operator HUD Alert Model

> v5.4.3 — Operator HUD Data Binding + Mock Match State
>
> **⚠️ 本版本只使用 mock 告警数据。不接真实 MQTT。不接真实 UDP。不比赛可用。**

## 1. 告警类型

* OperatorHudAlertLevel — info / warning / error / critical
* OperatorHudAlert — 告警数据结构

## 2. 告警工厂函数

* createLowHpAlert() — 低血量告警
* createOfflineAlert() — 离线告警
* createRadarWarningAlert() — 雷达预警
* createNoRealNetworkAlert() — 无真实网络告警

## 3. 安全约束

所有告警必须保持：

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* officialLocked=true
* noRealNetwork=true
