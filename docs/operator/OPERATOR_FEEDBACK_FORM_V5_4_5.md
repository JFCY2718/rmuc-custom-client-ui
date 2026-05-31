# Operator Feedback Form v5.4.5

> v5.4.5 — Operator Review / HUD Usability Acceptance
>
> **⚠️ 所有反馈只基于 mock / dry-run 数据。不接真实 MQTT/UDP。不比赛可用。**

## 操作手信息

* 操作手姓名：________________
* 日期：________________
* 场景测试：________________

## 可填写问题

### 1. 预设选择
* 哪个 preset 最适合你？
  - [ ] Default
  - [ ] VideoFirst
  - [ ] RadarFirst
  - [ ] SentinelFocus
  - [ ] LabDryRun
  - [ ] DiagnosticsReplay

### 2. 场景理解
* 哪个场景最难理解？
  - [ ] 赛前检查
  - [ ] 正常比赛
  - [ ] 雷达预警
  - [ ] 低血量/离线
  - [ ] 实验室 Dry-Run
  - [ ] 诊断回放

### 3. 告警可见性
* 哪个告警最容易被忽略？
  - [ ] CRITICAL（掉线）
  - [ ] HIGH（雷达预警 / 低血量）
  - [ ] MEDIUM（buff zone / diagnostics）
  - [ ] LOW（mock replay note）
  - [ ] INFO（no real network）

### 4. 信息密度
* 哪个信息太占空间？
  - [ ] 比赛状态卡
  - [ ] 机器人状态卡
  - [ ] 小地图
  - [ ] 告警横幅
  - [ ] 视频叠加框
  - [ ] 诊断徽章
  - [ ] 事件时间线

### 5. 关键态势理解
* 是否能 3 秒内看懂关键态势？
  - [ ] 是
  - [ ] 否
  - [ ] 不确定

### 6. 安全认知
* 是否会误以为可以真实联网？
  - [ ] 是
  - [ ] 否
  - [ ] 不确定

* 是否会误以为可以比赛使用？
  - [ ] 是
  - [ ] 否
  - [ ] 不确定

### 7. 建议
* 建议调整的组件位置：________________
* 建议隐藏的信息：________________
* 建议新增的信息：________________

## 安全确认

* [ ] 确认无真实连接按钮
* [ ] 确认无 Publish Command 按钮
* [ ] 确认无 Enable HEVC 按钮
* [ ] 确认无 competition-ready 提示
* [ ] 确认无 READY_FOR_LAB_TEST passed 提示
