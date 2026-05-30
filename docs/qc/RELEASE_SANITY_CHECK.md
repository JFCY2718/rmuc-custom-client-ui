# Release Sanity Check

> 最后更新：v4.7.0

## 每次 tag 前的检查顺序

1. **运行所有 protocol 脚本**
2. **运行所有 platform 脚本**
3. **运行所有 QC 脚本**
4. **运行 npm run build**
5. **检查 git status 干净**
6. **创建 tag 并 push**

## 必跑脚本列表

```bash
# Protocol 层
npm run protocol:check
npm run protocol:assets
npm run protocol:field-audit
npm run protocol:dev-proto
npm run protocol:dev-binary-flow
npm run protocol:dev-mapper
npm run protocol:dev-command
npm run protocol:readiness
npm run protocol:lab-gate
npm run protocol:mqtt-eval

# Platform 层
npm run platform:tauri-check
npm run platform:tauri-shell
npm run platform:tauri-network
npm run platform:video-scaffold

# QC 层
npm run qc:desktop-runtime
npm run qc:tauri-env
npm run qc:release-sanity
npm run qc:full-local

# Team 层
npm run team:handoff

# 构建
npm run build
```

## 不允许改动项

- `src/protocol/topics.ts` — 不得修改
- OfficialLocked 默认锁定逻辑 — 不得修改
- PlaceholderProtoCodec 正式行为 — 不得修改
- v1.0.0 到当前版本的任何 tag — 不得修改

## 诊断导出检查

- DiagnosticsPanel 可用
- Export Diagnostics JSON 可用
- Copy Diagnostics Summary 可用
- createDemoDiagnosticsBatch() 覆盖所有 category

## 文档链接检查

- README.md 包含版本说明
- docs/PROTOCOL_GAP_REGISTER.md 已更新
- docs/platform/ 包含版本文档
- docs/qc/ 包含 QC 文档

## v3.8+ 网络门禁检查

- `npm run qc:network-gate` 通过
- gated socket code 默认不执行
- lib.rs 不包含直接无条件 socket 调用
- ConfigPanel 不包含真实连接按钮

## v3.9+ Lab 脚本检查

- `npm run lab:preflight` 通过
- `npm run lab:env-check` 可用
- `npm run qc:tauri-install-hint` 可用
- 手动网络测试不得纳入自动 release sanity

## v4.0+ Desktop RC Gate 检查

- `npm run qc:tauri-runtime` 通过（WARNING 允许）
- `npm run qc:desktop-rc-gate` 通过
- Tauri runtime validation 文档存在
- Desktop RC Gate 条件满足

## Git tag / push 检查

```bash
# 确认工作区干净
git status

# 确认 tag 存在
git tag

# 确认已 push
git log --oneline --decorate -5
```
