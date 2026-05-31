# Operator HUD Scenario Playback Plan

> v5.4.4 — Operator HUD Scenario Playback + Preset Polish
>
> **⚠️ 本版本只做 mock / dry-run scenario playback。不接真实 MQTT。不接真实 UDP。不做 HEVC 解码。不比赛可用。**

## 1. 目标

把 v5.4.3 的动态 HUD 预览升级成"操作手可评审的场景播放与布局预设打磨版本"。

## 2. Playback Controls

* Play — 开始播放场景序列
* Pause — 暂停播放
* Reset — 重置到第一个场景
* Next Scene — 跳到下一个场景
* Previous Scene — 跳到上一个场景

所有控件只改变 mock state，不触发网络。

## 3. Timeline

* mock 比赛时间线
* 覆盖所有 6 种场景
* 每个场景有对应的事件
* 事件有优先级标记

## 4. 安全约束

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* OfficialLocked=true
* noRealNetwork=true
