# Scenario Playback Acceptance Checklist v5.4.5

> v5.4.5 — Operator Review / HUD Usability Acceptance
>
> **⚠️ 所有验收只基于 mock / dry-run 数据。不接真实 MQTT/UDP。不比赛可用。**

## Playback Controls

* [ ] Play 按钮是否清楚？
* [ ] Pause 按钮是否清楚？
* [ ] Reset 按钮是否清楚？
* [ ] Next Scene 按钮是否清楚？
* [ ] Previous Scene 按钮是否清楚？
* [ ] 当前播放状态是否清楚显示？（IDLE / PLAYING / PAUSED / ENDED）
* [ ] 当前场景编号是否清楚？（Scene 1/6）

## Scene Switching

* [ ] 赛前检查场景是否可理解？
* [ ] 正常比赛场景是否可理解？
* [ ] 雷达预警场景是否可理解？
* [ ] 低血量/离线场景是否可理解？
* [ ] 实验室 Dry-Run 场景是否可理解？
* [ ] 诊断回放场景是否可理解？

## Timeline Preview

* [ ] 当前事件是否清楚？
* [ ] 下一事件是否清楚？
* [ ] 事件优先级标记是否清楚？
* [ ] mock-only 是否明确？
* [ ] no real network 是否明确？

## Safety

* [ ] playback controls 只影响 mock state？
* [ ] 不会触发真实网络？
* [ ] 不会出现 Connect Official 按钮？
* [ ] 不会出现 Publish Command 按钮？
