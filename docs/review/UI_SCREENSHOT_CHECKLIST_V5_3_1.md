# UI Screenshot Checklist v5.3.1

> 需要截图/人工检查的 UI 区域
>
> **⚠️ 每次发布前必须完成以下截图检查。**

## 1. 版本卡

- [ ] 截图 ConfigPanel 顶部版本区域
- [ ] 确认显示 v5.3.1 Operator Review + UI Freeze
- [ ] 确认版本号正确

## 2. 授权状态卡

- [ ] 截图 v5.3.0 Combined Manual Lab Read-Only Candidate 区域
- [ ] 确认 Authorization Level = AWAITING_EXPLICIT_AUTHORIZATION
- [ ] 确认 Mode = DRY_RUN_ONLY
- [ ] 确认 Required phrase 显示正确

## 3. MQTT candidate 卡

- [ ] 截图 MQTT read-only candidate 状态
- [ ] 确认显示 "prepared, disabled by default"
- [ ] 确认 First MQTT topic = GameStatus
- [ ] 确认 MQTT publish = forbidden

## 4. UDP candidate 卡

- [ ] 截图 UDP 3334 receive-only candidate 状态
- [ ] 确认显示 "prepared, disabled by default"
- [ ] 确认 UDP 6001 = SOURCE_UNKNOWN
- [ ] 确认 HEVC decode = forbidden

## 5. forbidden actions 卡

- [ ] 截图 forbidden actions 列表
- [ ] 确认包含 MQTT publish
- [ ] 确认包含 UDP 6001
- [ ] 确认包含 HEVC decode
- [ ] 确认包含 competition use

## 6. Checklist preview

- [ ] 展开并截图 Checklist Preview
- [ ] 确认 18 项检查项全部显示
- [ ] 确认所有检查项为未完成状态

## 7. Session manifest preview

- [ ] 展开并截图 Session Manifest Preview
- [ ] 确认所有网络操作为 false
- [ ] 确认 safety 标志正确

## 8. Diagnostics preview

- [ ] 展开 Diagnostics Panel
- [ ] 截图 dry-run diagnostics 格式
- [ ] 确认所有网络操作为 false

## 9. READY_FOR_LAB_TEST 未通过说明

- [ ] 截图 Official Readiness 区域
- [ ] 确认状态 = LOCKED
- [ ] 确认 canConnectOfficial = false
- [ ] 确认 blocking reasons 列表正确

## 10. 安全标志汇总

- [ ] 确认 canConnectOfficial=false
- [ ] 确认 canOpenNetworkSockets=false
- [ ] 确认 canUseInCompetition=false
- [ ] 确认 OfficialLocked=true
- [ ] 确认 labVerified=false
