# Lab Session Manifest Template

> v5.2.1 — Manual Lab Authorization Gate
>
> **⚠️ 每次真实 manual lab 会话都必须填写此模板。**

## 基本信息

- **sessionId**: ____________________
- **date/time**: ____________________
- **operator**: ____________________
- **environment**: ____________________

## 授权信息

- **authorizationLevel**: ____________________
- **authorizationStatement**: ____________________
- **authorizationTimestamp**: ____________________

## 目标配置

- **target broker**: 192.168.12.1:3333
- **UDP port**: 3334
- **client IP**: 192.168.12.2

## 允许的操作

- [ ] MQTT subscribe（只读）
- [ ] UDP receive-only
- [ ] Diagnostics export

## 禁止的操作

- [ ] MQTT publish
- [ ] UDP bind
- [ ] HEVC decode
- [ ] Competition use

## 预期内容

### MQTT Topics

- GameStatus
- GlobalUnitStatus
- RobotDynamicStatus
- RobotPosition
- Event
- PenaltyInfo

### UDP Packet Header

- frame_id (4 bytes)
- slice_id (2 bytes)
- frame_total_bytes (2 bytes)

## 诊断导出

- **diagnostics export path**: ____________________
- **export format**: JSON
- **export frequency**: per session

## 回滚计划

- **rollback trigger**: ____________________
- **rollback steps**:
  1. 断开 MQTT 连接
  2. 关闭 UDP socket
  3. 清除 RMUC_ALLOW_LAB_NETWORK
  4. 恢复默认配置
  5. 导出 diagnostics

## 结果摘要

- **session start**: ____________________
- **session end**: ____________________
- **mqtt connected**: ____________________
- **mqtt subscribed topics**: ____________________
- **mqtt published**: ____________________
- **udp packets received**: ____________________
- **hevc decoded**: ____________________
- **errors**: ____________________
- **result**: ____________________

## 签名确认

- **operator signature**: ____________________
- **date**: ____________________
- **time**: ____________________
- **notes**: ____________________
