# Diagnostics Replay Preview Plan

> v5.4.2 — Operator HUD Layout Preview
>
> **⚠️ 本版本只做前端 diagnostics replay 预览。不真实联网。不比赛可用。**

## 目标

预览未来 diagnostics replay 功能，用于回放历史测试数据。

## 功能

* 时间线显示历史事件
* 事件详情查看
* 安全状态回放
* 网络操作回放（dry-run only）

## 数据来源

* 当前只使用 mock 数据
* 未来可以接入真实 diagnostics export
* 不触发真实网络

## 安全约束

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* officialLocked=true
* noRealNetwork=true
* 不真实联网
* 不比赛可用
