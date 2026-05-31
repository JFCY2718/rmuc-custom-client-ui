# Dry-Run Session Preview Guide

> v5.3.0 — Combined Manual Lab Dry-Run + Controlled Read-Only Candidate
>
> **⚠️ 只描述预览，不描述真实执行。DRY_RUN_ONLY。No real network。**

## 概述

本指南说明如何预览 Lab Session Manifest，不创建真实会话。

## 预览步骤

1. 打开 ConfigPanel
2. 查看 v5.3.0 Combined Manual Lab Read-Only Candidate 区域
3. 查看 Session Manifest Preview
4. 确认所有字段为默认值

## 默认值

- sessionId: preview-only
- authorizationLevel: NO_AUTHORIZATION
- mode: DRY_RUN_ONLY
- mqtt.connected: false
- mqtt.subscribed: false
- mqtt.published: false
- udp.bindAttempted: false
- hevc.decodeAttempted: false
- canUseInCompetition: false
- canConnectOfficial: false
- canOpenNetworkSockets: false

## 安全约束

- 不创建真实会话
- 不连接 MQTT
- 不绑定 UDP
- 不解码 HEVC
- 不 publish
- 不用于比赛
