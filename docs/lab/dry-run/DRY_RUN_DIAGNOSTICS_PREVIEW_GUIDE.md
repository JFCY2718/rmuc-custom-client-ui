# Dry-Run Diagnostics Preview Guide

> v5.3.0 — Combined Manual Lab Dry-Run + Controlled Read-Only Candidate
>
> **⚠️ 只描述预览，不描述真实执行。DRY_RUN_ONLY。No real network。**

## 概述

本指南说明如何预览 Diagnostics Export 格式，不导出真实数据。

## 预览步骤

1. 打开 ConfigPanel
2. 查看 Diagnostics Panel
3. 查看 Diagnostics Preview
4. 确认所有字段为默认值

## 默认值

### 基本字段

- sessionId: dry-run-preview
- version: v5.3.0
- mode: dry-run
- timestamp: preview
- operatorAcknowledgement: false
- networkActionRequested: false
- networkActionExecuted: false

### MQTT 字段

- server: 192.168.12.1
- port: 3333
- transport: TCP_MQTT
- topics: []
- qos: []
- connected: false
- subscribed: false
- published: false
- payloadBytes: 0
- decodeResult: NOT_ATTEMPTED
- errors: []

### UDP 字段

- port: 3334
- bindAttempted: false
- packetsReceived: 0
- headerParsed: false
- frameId: 0
- sliceId: 0
- frameTotalBytes: 0
- errors: []

### HEVC 字段

- decodeAttempted: false
- decodeResult: NOT_ATTEMPTED

### Safety 字段

- canConnectOfficial: false
- canOpenNetworkSockets: false
- canUseInCompetition: false
- officialLocked: true
- labVerified: false

## 安全约束

- 不导出真实数据
- 不连接 MQTT
- 不绑定 UDP
- 不解码 HEVC
- 不 publish
- 不用于比赛
