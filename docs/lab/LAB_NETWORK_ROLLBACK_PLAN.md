# Lab Network Rollback Plan

> 最后更新：v3.9.0

## 如何停止测试

1. **关闭 Tauri app** — 直接关闭窗口或 Ctrl+C
2. **停止 npm 脚本** — Ctrl+C 终止任何运行中的脚本
3. **确认进程已退出** — `ps aux | grep tauri` 或 `ps aux | grep node`

## 如何 unset RMUC_ALLOW_LAB_NETWORK

```bash
# 方法 1：unset 环境变量
unset RMUC_ALLOW_LAB_NETWORK

# 方法 2：关闭终端，重新打开
# 环境变量不会跨终端会话

# 验证
echo $RMUC_ALLOW_LAB_NETWORK
# 应该输出空
```

## 如何关闭 Tauri app

1. 直接关闭窗口
2. 或在终端 Ctrl+C
3. 确认进程已退出

## 如何回退到 OfficialLocked

1. 确认 OfficialReadiness = LOCKED
2. 确认 canConnectOfficial = false
3. 确认 OfficialLabGate 默认未启用
4. 运行 `npm run protocol:readiness` 验证

## 如何保存 diagnostics export

1. 打开 ConfigPanel → Diagnostics Panel
2. 点击 "Export Diagnostics JSON"
3. 保存文件到安全位置
4. 或点击 "Copy Diagnostics Summary" 复制到剪贴板

## 如何恢复到最近 tag

```bash
# 查看最近 tag
git tag --sort=-creatordate | head -5

# 恢复到最近 tag（示例）
git checkout v3.9.0

# 或重置到最近 tag（危险，会丢失本地修改）
# git reset --hard v3.9.0
```

## 如何确认没有 socket 继续运行

```bash
# 检查 UDP socket
ss -ulnp | grep 3334

# 检查 TCP 连接
ss -tnp | grep 3333

# 检查 Tauri 进程
ps aux | grep tauri

# 应该没有相关输出
```

## 紧急回滚流程

1. **立即停止** — 关闭所有 Tauri / node 进程
2. **Unset 环境变量** — `unset RMUC_ALLOW_LAB_NETWORK`
3. **确认 socket 关闭** — `ss -ulnp | grep 3334` 应无输出
4. **保存 diagnostics** — Export Diagnostics JSON
5. **恢复代码** — `git checkout v3.9.0`（或最近 tag）
6. **记录事故** — 填写 test log 的 rollback notes
