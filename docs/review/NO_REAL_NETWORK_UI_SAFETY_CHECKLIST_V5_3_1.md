# No-Real-Network UI Safety Checklist v5.3.1

> UI 安全检查清单
>
> **⚠️ 以下所有项必须为"不存在"或"禁止"。**

## 必须不存在的 UI 元素

- [ ] 不存在 Connect Official 按钮
- [ ] 不存在 一键连接官方 按钮
- [ ] 不存在 Publish Command 按钮
- [ ] 不存在 Enable HEVC 按钮
- [ ] 不存在 competition-ready 提示
- [ ] 不存在 READY_FOR_LAB_TEST passed 提示
- [ ] 不存在默认网络开关
- [ ] 不存在默认 UDP bind 开关
- [ ] 不存在 6001 official 端口表述

## 必须存在的安全警告

- [ ] 存在 "No real network execution" 警告
- [ ] 存在 "DRY_RUN_ONLY" 标识
- [ ] 存在 "AWAITING_EXPLICIT_AUTHORIZATION" 标识
- [ ] 存在 "publish forbidden" 标识
- [ ] 存在 "HEVC decode forbidden" 标识
- [ ] 存在 "competition use forbidden" 标识

## 必须为 false/locked 的标志

- [ ] canConnectOfficial=false
- [ ] canOpenNetworkSockets=false
- [ ] canUseInCompetition=false
- [ ] OfficialLocked=true
- [ ] labVerified=false
- [ ] mqtt.connected=false
- [ ] udp.bindAttempted=false
- [ ] hevc.decodeAttempted=false

## 禁止的表述

- [ ] 不包含 "比赛可用"
- [ ] 不包含 "competition-ready"
- [ ] 不包含 "READY_FOR_LAB_TEST passed"
- [ ] 不包含 "6001 official"
- [ ] 不包含 "Connect Official"
- [ ] 不包含 "Publish Command"
- [ ] 不包含 "Enable HEVC"
