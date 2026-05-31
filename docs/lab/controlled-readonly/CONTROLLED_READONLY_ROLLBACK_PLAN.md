# Controlled Read-Only Rollback Plan

> v5.3.0 — Combined Manual Lab Dry-Run + Controlled Read-Only Candidate
>
> **⚠️ 本回滚计划用于真实实验室测试失败后的恢复。**

## 回滚触发条件

- MQTT 连接失败
- UDP bind 失败
- subscribe 失败
- 收到异常数据
- 诊断导出失败
- 任何安全违规

## 回滚步骤

### 1. 断开 MQTT 连接

- 关闭 MQTT client
- 确认连接已断开
- 记录断开时间

### 2. 关闭 UDP socket

- 关闭 UDP socket
- 确认 socket 已关闭
- 记录关闭时间

### 3. 清除 RMUC_ALLOW_LAB_NETWORK

- 删除环境变量
- 确认已清除
- 记录清除时间

### 4. 恢复默认配置

- 恢复 canConnectOfficial=false
- 恢复 canOpenNetworkSockets=false
- 恢复 canUseInCompetition=false
- 恢复 OfficialLocked=true

### 5. 导出 diagnostics

- 导出完整 diagnostics JSON
- 保存到安全位置
- 记录导出路径

### 6. 回滚到安全 tag

- 如果以上步骤无法恢复
- 回滚到 v5.2.1 tag
- 确认工作区干净

## 回滚验证

- [ ] MQTT 已断开
- [ ] UDP socket 已关闭
- [ ] RMUC_ALLOW_LAB_NETWORK 已清除
- [ ] 默认配置已恢复
- [ ] diagnostics 已导出
- [ ] 工作区干净
