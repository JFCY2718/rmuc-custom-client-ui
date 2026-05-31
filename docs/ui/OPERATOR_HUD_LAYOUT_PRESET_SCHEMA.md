# Operator HUD Layout Preset Schema

> v5.4.2 — Operator HUD Layout Preview
>
> **⚠️ 本版本只做前端 HUD 预览。不真实联网。不比赛可用。**

## Preset 结构

```typescript
interface OperatorHudPreset {
  id: string;
  name: string;
  description: string;
  scene: OperatorHudScene;
  components: OperatorHudComponent[];
  safety: {
    canConnectOfficial: false;
    canOpenNetworkSockets: false;
    canUseInCompetition: false;
    officialLocked: true;
    noRealNetwork: true;
  };
}
```

## 预设列表

### 1. Default

* 通用布局
* 所有组件均匀分布

### 2. VideoFirst

* 视频占主区域
* 状态卡缩小到角落

### 3. RadarFirst

* 小地图占主区域
* 机器人卡围绕地图

### 4. SentinelFocus

* 哨兵状态突出显示
* 哨兵控制命令区域

### 5. LabDryRun

* LabSafetyBadge 突出显示
* 诊断信息全显
* 无真实网络

### 6. DiagnosticsReplay

* 事件时间线突出显示
* 历史数据回放

## 安全约束

所有 preset 必须保持：

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* officialLocked=true
* noRealNetwork=true
