# v5.4.0 Controlled Real Read-Only Lab Execution

> 版本：v5.4.0
> 日期：2026-05-31
> 状态：已完成

## 版本目标

受控真实只读实验室执行。用户已提供授权语句，准备进入真实实验室测试。

## 版本范围

- ✅ 授权语句验证
- ✅ 受控真实执行计划
- ✅ 执行指南
- ✅ Lab Token 设置指南
- ✅ 手动执行清单
- ✅ 安全规则
- ✅ QC 脚本
- ❌ 自动化流程不执行真实网络（真实网络操作必须由人工手动执行）
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不让 READY_FOR_LAB_TEST 通过
- ❌ 不比赛可用

## 新增文件

1. **数据模型**
   - `src/protocol/official/labAuthorizationVerifier.ts`
   - `src/protocol/official/controlledRealExecution.ts`
   - `src/protocol/official/controlledRealDiagnostics.ts`

2. **文档**
   - `docs/lab/v5.4/CONTROLLED_REAL_EXECUTION_GUIDE.md`
   - `docs/lab/v5.4/LAB_TOKEN_SETUP_GUIDE.md`
   - `docs/lab/v5.4/MANUAL_EXECUTION_CHECKLIST.md`
   - `docs/lab/v5.4/CONTROLLED_REAL_SAFETY_RULES.md`
   - `docs/release/V5_4_CONTROLLED_REAL_READ_ONLY_LAB_EXECUTION.md`
   - `docs/official/v5/V5_4_CONTROLLED_REAL_READ_ONLY_LAB_EXECUTION.md`

3. **QC 脚本**
   - `scripts/lab/verify-v5-4-controlled-real.mjs`
   - `scripts/lab/verify-v5-4-authorization.mjs`

## 安全声明

**v5.4.0 明确：**

- ✅ 用户已提供授权语句
- ❌ 自动化流程不执行真实网络（真实网络操作必须由人工手动执行）
- ❌ 真实网络必须由用户手动触发
- ❌ 不允许 publish
- ❌ 不允许 HEVC 解码
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不允许 READY_FOR_LAB_TEST 通过
- ❌ 不允许 competition-ready 表述

## 下一步

用户需要：

1. 设置 RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
2. 确认本机 IP = 192.168.12.2
3. 确认 broker 192.168.12.1:3333 可达
4. 执行 dry-run preflight
5. 手动触发 MQTT connect
6. 手动触发 subscribe GameStatus
7. 记录结果
8. 导出 diagnostics
9. 手动断开连接
10. 清除 RMUC_ALLOW_LAB_NETWORK

完成后，可以进入 v5.5.0 HEVC Packet / Decode Preparation。
