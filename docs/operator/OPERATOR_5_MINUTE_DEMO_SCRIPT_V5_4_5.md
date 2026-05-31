# Operator 5-Minute Demo Script v5.4.5

> v5.4.5 — Operator Review / HUD Usability Acceptance
>
> **⚠️ 所有演示只使用 mock / dry-run 数据。不接真实 MQTT/UDP。不比赛可用。**

## 5 分钟演示流程

### 1. 打开 UI（30 秒）
* 启动 `npm run dev`
* 查看 OperatorHudPreview 组件
* 确认 no-real-network 安全状态可见

### 2. 查看 no-real-network 安全状态（30 秒）
* 确认红色 "no real network" 标签
* 确认 canConnectOfficial=false
* 确认 canUseInCompetition=false
* 确认 OfficialLocked=true

### 3. 选择 preset（30 秒）
* 点击左侧 "Show Presets" 按钮
* 查看 6 种预设：Default、VideoFirst、RadarFirst、SentinelFocus、LabDryRun、DiagnosticsReplay
* 确认每个预设有适用场景说明

### 4. 切换 scene（30 秒）
* 点击左侧场景选择
* 切换到 "赛前检查"
* 切换到 "正常比赛"
* 切换到 "雷达预警"
* 切换到 "低血量/离线"
* 切换到 "实验室 Dry-Run"
* 切换到 "诊断回放"

### 5. 播放 timeline（30 秒）
* 点击 "Show Timeline" 按钮
* 查看当前场景的时间线事件
* 确认事件有优先级标记
* 确认 mock-only 标记

### 6. 观察 radar warning（30 秒）
* 切换到 "雷达预警" 场景
* 确认红色雷达预警横幅
* 确认敌方单位数量显示
* 确认告警优先级为 HIGH

### 7. 观察 low hp / offline alert（30 秒）
* 切换到 "低血量/离线" 场景
* 确认机器人 HP 条变红
* 确认离线标记
* 确认告警优先级为 CRITICAL

### 8. 查看 alert priority（30 秒）
* 查看右侧 "Alert Priority" 区域
* 确认最高优先级告警显示
* 确认优先级图例：CRITICAL / HIGH / MEDIUM / LOW / INFO
* 确认排序正确

### 9. 查看 preset review（30 秒）
* 点击 "Show Presets" 按钮
* 查看每个预设的适用场景、优势、风险
* 确认预设评审信息完整

### 10. 填写 operator feedback（30 秒）
* 查看 Operator Feedback Form
* 填写：哪个 preset 最适合你？
* 填写：哪个告警最容易被忽略？
* 填写：是否能 3 秒内看懂关键态势？

## 安全确认

演示过程中确认：
* 无真实连接按钮
* 无 Publish Command 按钮
* 无 Enable HEVC 按钮
* 无 competition-ready 提示
* 无 READY_FOR_LAB_TEST passed 提示
