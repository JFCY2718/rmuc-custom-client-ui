# v5.2.1 Manual Lab Authorization Gate

> v5.2.1 — Manual Lab Authorization Gate
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 1. 本版本范围

- ✅ v5.2.1 只做授权门禁
- ❌ 不真实连接 MQTT
- ❌ 不真实打开 UDP
- ❌ 不真实解码 HEVC
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不让 READY_FOR_LAB_TEST 通过
- ❌ 不比赛可用

## 2. 进入真实 manual lab 的前置条件

必须全部满足：

- [ ] 用户明确确认有授权实验室环境
- [ ] 赛事引擎 / 裁判系统环境由队伍或官方授权
- [ ] 操作人员知道 MQTT/UDP 行为风险
- [ ] 已确认普通启动路径不会打开网络
- [ ] 已确认本机网络配置不会影响其他设备
- [ ] 已确认只读 subscribe 优先
- [ ] 已确认 UDP receive-only 优先
- [ ] 已确认 HEVC decode 不在第一阶段启用
- [ ] 已确认 diagnostics export 可用
- [ ] 已确认有回滚方式
- [ ] 已确认失败时不会自动重试轰炸 broker
- [ ] 已确认不在比赛现场默认启用

## 3. 用户人工授权语句

未来进入 v5.3 前必须由用户明确提供以下授权语句：

> 我确认当前处于授权实验室环境，可以进行 manual lab-only MQTT/UDP receive 测试。允许在人工触发、dry-run 预检查通过、网络门禁开启的前提下，进行一次受控的 MQTT 只读订阅和 UDP 3334 receive-only 测试。不得 publish 控制指令，不得启用 HEVC 解码，不得用于比赛。

**注意：本版本只记录这个语句模板，不自动执行。**

## 4. 授权分级

| 级别 | 说明 | v5.2.1 状态 |
|------|------|-------------|
| NO_AUTHORIZATION | 默认状态，不允许真实网络 | ✅ 默认 |
| DRY_RUN_AUTHORIZED | 只允许 dry-run | 可选 |
| MANUAL_LAB_READ_ONLY_AUTHORIZED | 未来可允许只读 MQTT subscribe / UDP receive-only | 未来 |
| MANUAL_LAB_PUBLISH_AUTHORIZED | 未来可允许 publish，但 v5.2.1 不允许 | 禁止 |
| COMPETITION_AUTHORIZED | 必须保持 false / not supported | 禁止 |

## 5. v5.3 入口条件

进入 v5.3.0 前必须：

- [ ] 完成 v5.2.1
- [ ] 用户提供明确授权语句
- [ ] manualLabAuthorization model 显示 read-only lab authorization prepared
- [ ] no-real-network QC 仍通过
- [ ] diagnostics schema 仍通过
- [ ] 用户确认是否允许受控 MQTT subscribe
- [ ] 用户确认是否允许受控 UDP receive-only
- [ ] 用户确认不允许 publish
- [ ] 用户确认不允许 HEVC decode

## 6. 安全声明

**v5.2.1 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不默认监听 UDP 3334 或 6001
- ❌ 不默认连接 192.168.12.1:3333
