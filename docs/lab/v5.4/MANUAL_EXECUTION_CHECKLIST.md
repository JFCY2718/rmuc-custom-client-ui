# Manual Execution Checklist

> v5.4.0 — 手动执行清单
>
> **⚠️ 每次真实实验室测试都必须完成以下所有检查项。**

## 执行前

- [ ] 用户已提供授权语句
- [ ] RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY 已设置
- [ ] 本机 IP = 192.168.12.2
- [ ] broker 192.168.12.1:3333 可达
- [ ] UDP 3334 视频流来源确认
- [ ] dry-run preflight 检查通过
- [ ] rollback plan 已准备
- [ ] 操作人员知道 MQTT/UDP 行为风险
- [ ] 操作人员知道回滚方式
- [ ] 操作人员知道 diagnostics export 方式

## MQTT 执行

- [ ] 用户手动触发 MQTT connect
- [ ] 用户手动触发 subscribe GameStatus
- [ ] 记录 topic
- [ ] 记录 QoS
- [ ] 记录 payload bytes
- [ ] 记录 decode result
- [ ] 记录 timestamp
- [ ] 确认未 publish
- [ ] 用户手动断开连接
- [ ] 导出 diagnostics

## UDP 执行

- [ ] 用户手动触发 UDP bind 3334
- [ ] 收到包后只解析前 8 字节包头
- [ ] 记录 frame_id
- [ ] 记录 slice_id
- [ ] 记录 frame_total_bytes
- [ ] 记录 packet_size
- [ ] 记录 timestamp
- [ ] 确认未解码 HEVC
- [ ] 确认未监听 6001
- [ ] 用户手动关闭 socket
- [ ] 导出 diagnostics

## 执行后

- [ ] 确认 MQTT 已断开
- [ ] 确认 UDP socket 已关闭
- [ ] 确认 diagnostics 已导出
- [ ] 确认 RMUC_ALLOW_LAB_NETWORK 已清除
- [ ] 确认默认配置已恢复
- [ ] 记录执行结果
- [ ] 反馈问题（如有）

## 禁止事项

- [ ] 确认未 publish 控制指令
- [ ] 确认未启用 HEVC 解码
- [ ] 确认未用于比赛
- [ ] 确认未自动重试轰炸 broker
- [ ] 确认未监听 6001
