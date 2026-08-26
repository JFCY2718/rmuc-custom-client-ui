# v5.3.0 Combined Manual Lab Dry-Run + Controlled Read-Only Candidate

> 版本：v5.3.0
> 日期：2026-05-31
> 状态：已完成

## 版本目标

合并 dry-run UX polish、controlled read-only candidate、safety guard hardening。

## 版本范围

- ✅ dry-run UX polish
- ✅ checklist preview
- ✅ session manifest preview
- ✅ diagnostics preview
- ✅ controlled MQTT read-only candidate
- ✅ controlled UDP 3334 receive-only candidate
- ✅ safety guard hardening
- ❌ 不真实连接 MQTT
- ❌ 不真实打开 UDP
- ❌ 不真实解码 HEVC
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不让 READY_FOR_LAB_TEST 通过
- ❌ 不比赛可用

## 新增文件

1. **合并版文档**
   - `docs/lab/v5.3/COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md`
   - `docs/release/V5_3_COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md`
   - `docs/official/v5/V5_3_COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md`

2. **Dry-Run Preview 文档**
   - `docs/lab/dry-run/DRY_RUN_UX_POLISH_V5_3.md`
   - `docs/lab/dry-run/DRY_RUN_SESSION_PREVIEW_GUIDE.md`
   - `docs/lab/dry-run/DRY_RUN_CHECKLIST_PREVIEW_GUIDE.md`
   - `docs/lab/dry-run/DRY_RUN_DIAGNOSTICS_PREVIEW_GUIDE.md`

3. **Controlled Read-Only Runbook**
   - `docs/lab/controlled-readonly/MQTT_READONLY_CONTROLLED_TEST_RUNBOOK.md`
   - `docs/lab/controlled-readonly/UDP_3334_RECEIVE_ONLY_CONTROLLED_TEST_RUNBOOK.md`
   - `docs/lab/controlled-readonly/CONTROLLED_READONLY_ROLLBACK_PLAN.md`
   - `docs/lab/controlled-readonly/CONTROLLED_READONLY_FAILURE_MODES.md`

4. **数据模型**
   - `src/protocol/official/labDryRunPreview.ts`
   - `src/protocol/official/controlledReadOnlyLab.ts`
   - `src/protocol/official/controlledReadOnlyDiagnostics.ts`
   - `src/protocol/official/controlledReadOnlyCandidate.ts`

5. **QC 脚本**
   - `scripts/lab/verify-v5-3-combined-candidate.mjs`
   - `scripts/lab/verify-v5-3-dry-run-preview.mjs`
   - `scripts/lab/verify-v5-3-controlled-readonly.mjs`
   - `scripts/lab/verify-v5-3-no-real-network.mjs`

## 安全红线

**v5.3.0 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不默认监听 UDP 3334 或 6001
- ❌ 不默认连接 192.168.12.1:3333
- ❌ 不做真实 HEVC 解码
- ❌ 不允许 publish
- ❌ 不允许 READY_FOR_LAB_TEST 通过
- ❌ 不允许 competition-ready 表述

## QC 命令

```bash
node scripts/lab/verify-v5-3-combined-candidate.mjs
node scripts/lab/verify-v5-3-dry-run-preview.mjs
node scripts/lab/verify-v5-3-controlled-readonly.mjs
node scripts/lab/verify-v5-3-no-real-network.mjs
npm run build
```

## v5.4 入口条件

进入 v5.4 前必须：

- [ ] v5.3 通过所有 QC
- [ ] 用户人工授权真实实验室环境
- [ ] 受控 MQTT 只读 subscribe 至少一次成功，或记录失败 diagnostics
- [ ] 受控 UDP 3334 receive-only 至少一次成功，或记录失败 diagnostics
- [ ] 无 publish
- [ ] 无 HEVC decode
- [ ] 无比赛使用
