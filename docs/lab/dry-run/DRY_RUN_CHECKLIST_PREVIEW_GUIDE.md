# Dry-Run Checklist Preview Guide

> v5.3.0 — Combined Manual Lab Dry-Run + Controlled Read-Only Candidate
>
> **⚠️ 只描述预览，不描述真实执行。DRY_RUN_ONLY。No real network。**

## 概述

本指南说明如何预览 Manual Lab Authorization Checklist，不执行真实检查。

## 预览步骤

1. 打开 ConfigPanel
2. 查看 v5.3.0 Combined Manual Lab Read-Only Candidate 区域
3. 查看 Checklist Preview
4. 确认所有检查项为未完成状态

## 检查项预览

### 实验室环境

- [ ] 确认当前处于授权实验室环境
- [ ] 确认赛事引擎 / 裁判系统环境由队伍或官方授权
- [ ] 确认不在比赛现场
- [ ] 确认不会影响其他设备

### 设备网络

- [ ] 确认本机 IP 可设置为 192.168.12.2 或等价授权配置
- [ ] 确认普通启动路径不会打开网络
- [ ] 确认网络配置不会自动连接

### Broker

- [ ] 确认 broker 地址 192.168.12.1:3333 可达
- [ ] 确认只读 subscribe 优先
- [ ] 确认不会 publish 控制指令
- [ ] 确认失败时不会自动重试轰炸 broker

### UDP

- [ ] 确认 UDP 3334 视频流来源
- [ ] 确认 receive-only 优先
- [ ] 确认不会监听 6001
- [ ] 确认不会自动 bind

## 安全约束

- 不执行真实检查
- 不连接 MQTT
- 不绑定 UDP
- 不解码 HEVC
- 不 publish
- 不用于比赛
