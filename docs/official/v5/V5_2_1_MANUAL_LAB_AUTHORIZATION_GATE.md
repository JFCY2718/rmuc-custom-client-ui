# v5.2.1 Manual Lab Authorization Gate

> 版本：v5.2.1
> 日期：2026-05-31
> 状态：已完成

## 版本目标

建立进入真实 manual lab 前必须满足的人工授权门禁、风险确认、回滚确认、会话记录和导出模板。

## 版本范围

- ✅ v5.2.1 只做授权门禁
- ❌ 不真实连接 MQTT
- ❌ 不真实打开 UDP
- ❌ 不真实解码 HEVC
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不让 READY_FOR_LAB_TEST 通过
- ❌ 不比赛可用

## 新增文件

1. **授权门禁文档**
   - `docs/lab/v5.2.1/MANUAL_LAB_AUTHORIZATION_GATE.md`
   - `docs/lab/authorization/MANUAL_LAB_AUTHORIZATION_CHECKLIST.md`
   - `docs/lab/session/LAB_SESSION_MANIFEST_TEMPLATE.md`

2. **授权状态模型**
   - `src/protocol/official/manualLabAuthorization.ts`

3. **QC 脚本**
   - `scripts/lab/verify-v5-2-1-authorization-gate.mjs`
   - `scripts/lab/verify-v5-2-1-no-authorization-no-network.mjs`
   - `scripts/lab/verify-v5-2-1-session-manifest.mjs`

## 授权分级

| 级别 | 说明 | v5.2.1 状态 |
|------|------|-------------|
| NO_AUTHORIZATION | 默认状态，不允许真实网络 | ✅ 默认 |
| DRY_RUN_AUTHORIZED | 只允许 dry-run | 可选 |
| MANUAL_LAB_READ_ONLY_AUTHORIZED | 未来可允许只读 MQTT subscribe / UDP receive-only | 未来 |
| MANUAL_LAB_PUBLISH_AUTHORIZED | 未来可允许 publish，但 v5.2.1 不允许 | 禁止 |
| COMPETITION_AUTHORIZED | 必须保持 false / not supported | 禁止 |

## 用户人工授权语句

未来进入 v5.3 前必须由用户明确提供以下授权语句：

> 我确认当前处于授权实验室环境，可以进行 manual lab-only MQTT/UDP receive 测试。允许在人工触发、dry-run 预检查通过、网络门禁开启的前提下，进行一次受控的 MQTT 只读订阅和 UDP 3334 receive-only 测试。不得 publish 控制指令，不得启用 HEVC 解码，不得用于比赛。

## 安全红线

**v5.2.1 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不默认监听 UDP 3334 或 6001
- ❌ 不默认连接 192.168.12.1:3333

## QC 命令

```bash
node scripts/lab/verify-v5-2-1-authorization-gate.mjs
node scripts/lab/verify-v5-2-1-no-authorization-no-network.mjs
node scripts/lab/verify-v5-2-1-session-manifest.mjs
npm run build
```

## v5.3 入口条件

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

## 安全声明

**v5.2.1 明确：**

- ❌ 不是联网版本
- ❌ 不是比赛版本
- ❌ 不真实连接 MQTT
- ❌ 不真实打开 UDP
- ❌ 不真实解码 HEVC
- ❌ 不解锁 Official
