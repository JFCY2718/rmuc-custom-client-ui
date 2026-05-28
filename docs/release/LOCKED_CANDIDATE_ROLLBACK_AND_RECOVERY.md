# Locked Candidate Rollback and Recovery

> v4.5.0 — 回滚与恢复指南

## 确认当前 tag

```bash
git describe --tags --exact-match
# 应输出 v4.5.0
```

## 回到 v4.4.0

```bash
git checkout v4.4.0
# 或
git reset --hard v4.4.0
```

## 回到 v4.5.0

```bash
git checkout v4.5.0
# 或
git checkout main
```

## 保存 Diagnostics Export

1. 启动 `npm run dev`
2. ConfigPanel → DiagnosticsPanel → Export
3. 保存 JSON 文件到安全位置

## 确认没有真实网络进程

```bash
# 检查是否有监听的 MQTT/UDP 端口
ss -tlnp | grep -E '3333|3334|6001'
# 应该没有输出

# 检查是否有 tauri 进程
ps aux | grep tauri
# 应该没有相关进程
```

## 清除 Lab Env Token

```bash
unset RMUC_ALLOW_LAB_NETWORK
# 确认已清除
echo $RMUC_ALLOW_LAB_NETWORK
# 应该为空
```

## 恢复 OfficialLocked

OfficialLocked 是代码中的安全守卫，不需要手动恢复：

- `officialReadiness.ts` 中 `canConnectOfficial` 硬编码为 `false`
- `useClientRuntimeStore.ts` 中 `setMode` 总是设置 `officialConnectionAllowed: false`
- `officialLabGate.ts` 中默认 `enabled=false, dryRunOnly=true`

## 重新运行全量 QC

```bash
npm run protocol:readiness
npm run official:topic-evidence
npm run official:unlock-criteria
npm run official:topic-safety
npm run qc:desktop-rc-gate
npm run qc:network-gate
npm run qc:full-local
npm run release:locked-candidate
npm run release:locked-summary
npm run build
```

## 从 Tauri 构建产物恢复

如果需要清理 Tauri 构建产物：

```bash
cd src-tauri
cargo clean
cd ..
```

重新构建：

```bash
npm run build
# tauri:build 需要 Rust 环境
```
