# Operator HUD Data Binding Plan

> v5.4.3 — Operator HUD Data Binding + Mock Match State
>
> **⚠️ 本版本只做 mock / dry-run data binding。不接真实 MQTT。不接真实 UDP。不做 HEVC 解码。不比赛可用。**

## 1. 目标

把 v5.4.2 的静态 Operator HUD Layout Preview 升级为"可演示的动态 HUD 预览"。

## 2. 数据绑定架构

* 所有数据来源标记为 MOCK 或 DRY_RUN。
* 不接真实 MQTT topic。
* 不接真实 UDP packet。
* mock state 未来可以被真实 MQTT/UDP diagnostics 替换。

## 3. 绑定来源

* MOCK — 模拟数据
* DRY_RUN — 干运行数据
* STATIC — 静态数据

## 4. 安全约束

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* OfficialLocked=true
* noRealNetwork=true
