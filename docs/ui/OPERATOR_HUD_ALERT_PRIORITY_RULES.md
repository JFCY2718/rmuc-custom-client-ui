# Operator HUD Alert Priority Rules

> v5.4.4 — Operator HUD Scenario Playback + Preset Polish
>
> **⚠️ 本版本只使用 mock / dry-run 告警。不接真实 MQTT。不接真实 UDP。不比赛可用。**

## 1. 优先级定义

* CRITICAL — 机器人掉线 / canConnectOfficial 误开 / safety gate broken
* HIGH — 雷达预警 / 低血量
* MEDIUM — buff zone / diagnostics warning
* LOW — mock replay note
* INFO — no real network / dry-run

## 2. 排序规则

* 按优先级从高到低排序
* CRITICAL 最高
* INFO 最低

## 3. 安全约束

所有告警必须保持：

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* officialLocked=true
* noRealNetwork=true
