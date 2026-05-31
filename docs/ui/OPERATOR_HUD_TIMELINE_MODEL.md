# Operator HUD Timeline Model

> v5.4.4 — Operator HUD Scenario Playback + Preset Polish
>
> **⚠️ 本版本只使用 mock / dry-run timeline。不接真实 MQTT。不接真实 UDP。不比赛可用。**

## 1. Timeline 事件

* match start
* normal match
* radar warning
* low hp
* robot offline
* buff zone update
* diagnostics warning
* match end

## 2. 事件优先级

* CRITICAL — 机器人掉线 / safety gate broken
* HIGH — 雷达预警 / 低血量
* MEDIUM — buff zone / diagnostics warning
* LOW — mock replay note
* INFO — no real network / dry-run

## 3. 安全约束

所有 timeline 事件必须保持：

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* officialLocked=true
* noRealNetwork=true
