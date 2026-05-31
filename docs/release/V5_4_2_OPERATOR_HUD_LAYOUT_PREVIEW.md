# v5.4.2 Operator HUD Layout Preview

> 版本：v5.4.2
> 日期：2026-05-31
> 状态：已完成

## 版本目标

把当前 UI 从"安全/诊断面板"升级为"操作手 HUD 预览界面"。

## 版本范围

- ✅ Operator HUD Layout Preview 文档
- ✅ Operator HUD 纯前端数据模型
- ✅ Layout Preset Schema
- ✅ Frame / Scene 场景模型
- ✅ Diagnostics Replay Preview 设计
- ✅ OperatorHudPreview 组件
- ✅ QC 脚本
- ❌ 不真实联网
- ❌ 不比赛可用
- ❌ 不复制南航源码
- ❌ 不复制 GPL 文件
- ❌ 不生成下位机代码
- ❌ 不发送裁判系统串口

## 新增文件

1. **文档**
   - `docs/ui/OPERATOR_HUD_LAYOUT_PREVIEW_PLAN.md`
   - `docs/ui/OPERATOR_HUD_LAYOUT_PRESET_SCHEMA.md`
   - `docs/ui/OPERATOR_HUD_FRAME_SCENE_MODEL.md`
   - `docs/ui/DIAGNOSTICS_REPLAY_PREVIEW_PLAN.md`
   - `docs/research/NUAA_RM_UI_DESIGNER_REFERENCE_STUDY.md`
   - `docs/release/V5_4_2_OPERATOR_HUD_LAYOUT_PREVIEW.md`
   - `docs/official/v5/V5_4_2_OPERATOR_HUD_LAYOUT_PREVIEW.md`

2. **数据模型**
   - `src/ui/operatorHud/operatorHudLayout.ts`
   - `src/ui/operatorHud/operatorHudPresets.ts`
   - `src/ui/operatorHud/operatorHudScenes.ts`
   - `src/ui/operatorHud/operatorHudDiagnosticsReplay.ts`

3. **UI 组件**
   - `src/components/OperatorHudPreview/OperatorHudPreview.tsx`

4. **QC 脚本**
   - `scripts/review/verify-v5-4-2-operator-hud-preview.mjs`
   - `scripts/review/verify-v5-4-2-no-gpl-copy-no-real-network.mjs`

## 安全声明

**v5.4.2 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不复制 GPL 代码
- ❌ 不生成下位机代码
- ❌ 不发送裁判系统串口
