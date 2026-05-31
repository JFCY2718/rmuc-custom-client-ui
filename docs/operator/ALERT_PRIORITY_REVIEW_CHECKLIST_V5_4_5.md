# Alert Priority Review Checklist v5.4.5

> v5.4.5 — Operator Review / HUD Usability Acceptance
>
> **⚠️ 所有告警只使用 mock / dry-run 数据。不接真实 MQTT/UDP。不比赛可用。**

## CRITICAL 优先级

* [ ] 机器人掉线是否最高优先级？
* [ ] 掉线告警是否红色醒目？
* [ ] 掉线告警是否在 3 秒内可见？

## HIGH 优先级

* [ ] 雷达预警是否足够醒目？
* [ ] 雷达预警是否橙色显示？
* [ ] 低血量是否足够醒目？
* [ ] 低血量是否橙色显示？

## MEDIUM 优先级

* [ ] buff zone 状态是否可见？
* [ ] diagnostics warning 是否不遮挡关键 HUD？

## LOW 优先级

* [ ] mock replay note 是否不干扰比赛态势？

## INFO 优先级

* [ ] no-real-network 是否不干扰比赛态势但持续可见？
* [ ] dry-run 标记是否持续可见？

## 整体评估

* [ ] 告警排序是否合理？
* [ ] 最高优先级告警是否在 3 秒内可见？
* [ ] 告警是否不遮挡核心 HUD 信息？
* [ ] 告警颜色是否一致？（CRITICAL=红, HIGH=橙, MEDIUM=黄, LOW=蓝, INFO=灰）
