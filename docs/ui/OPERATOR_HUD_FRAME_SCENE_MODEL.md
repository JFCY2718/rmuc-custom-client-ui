# Operator HUD Frame / Scene Model

> v5.4.2 — Operator HUD Layout Preview
>
> **⚠️ 本版本只做前端 HUD 预览。不真实联网。不比赛可用。**

## Scene 定义

```typescript
type OperatorHudScene =
  | "PRE_MATCH_CHECK"
  | "NORMAL_MATCH"
  | "RADAR_WARNING"
  | "LOW_HP_OR_OFFLINE"
  | "LAB_DRY_RUN"
  | "DIAGNOSTICS_REPLAY";
```

## Scene 说明

### PRE_MATCH_CHECK

* 赛前检查场景
* 显示设备状态、连接状态、校准状态
* 所有网络操作 disabled

### NORMAL_MATCH

* 正常比赛场景
* 显示比赛状态、机器人状态、小地图
* 事件时间线

### RADAR_WARNING

* 雷达预警场景
* 雷达信息突出显示
* 敌方位置标记

### LOW_HP_OR_OFFLINE

* 低血量/离线场景
* 告警横幅突出显示
* 机器人状态卡变红

### LAB_DRY_RUN

* 实验室 dry-run 场景
* LabSafetyBadge 突出显示
* 诊断信息全显
* 无真实网络

### DIAGNOSTICS_REPLAY

* 诊断回放场景
* 历史数据时间线
* 事件重播

## Frame 切换

* 用户可以在不同 scene 之间切换
* 每个 scene 有独立的 layout
* 切换不触发真实网络

## 安全约束

所有 scene 必须保持：

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* officialLocked=true
* noRealNetwork=true
