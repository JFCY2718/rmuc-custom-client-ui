# Operator Dry-Run Runbook

> v4.5.0 — 当前只能 dry-run，不能连接真实网络。
>
> **⚠️ 不得连接官方服务器。不得打开真实 UDP/TCP。不得修改 topics.ts。不得把 candidate schema 当官方 schema。**

## 1. 启动 Web Dev 模式

```bash
npm run dev
```

浏览器打开 `http://localhost:5173`。

## 2. 检查 Mock 模式

1. 打开 ConfigPanel
2. 确认数据源模式为 "Mock"
3. 观察 GameState 数据更新

## 3. 检查 DevOfficial JSON

1. ConfigPanel → 切换到 "DevOfficial" 模式
2. ProtocolDebugPanel → Codec 选择 "JSON Dev Codec"
3. 点击 "注入 GameStatus" 等按钮
4. 观察 match phase / base HP 等数据更新

## 4. 检查 DevOfficial protobuf-dev

1. ProtocolDebugPanel → Codec 选择 "Protobuf Dev Codec"
2. 点击 "注入 GameStatus" 等按钮
3. 观察二进制编解码正常

## 5. 检查 Official-Candidate Codec Mode

1. ProtocolDebugPanel → Codec 选择 "Official-Candidate Codec"
2. 点击 "注入 GameStatus" 等按钮
3. 观察 official-candidate 编解码正常

## 6. 测试 Command Fake Publish

1. ProtocolDebugPanel → 点击 "测试 MapClickCmd"
2. 观察已发布消息计数增加
3. 确认 topic 为占位符（非官方 topic）

## 7. 打开 Video Stream Panel Dry-Run

1. ConfigPanel → 找到 Video Stream Panel 区域
2. 确认显示 dry-run 状态
3. 不要尝试打开真实 UDP socket

## 8. 导出 Diagnostics JSON

1. ConfigPanel → DiagnosticsPanel
2. 点击 "Export" 或 "Copy"
3. 保存 JSON 文件用于离线分析

## 9. 查看 Official Unlock Criteria

1. ConfigPanel → "Official Lab Unlock Criteria" 区域
2. 确认 canConnectOfficial = 否
3. 查看 criteria passed count
4. 查看 blocking reasons

## 10. 确认 OfficialLocked 仍锁定

1. ConfigPanel → "Official Readiness" 区域
2. 确认 status = LOCKED
3. 确认 canConnectOfficial = 否
4. 确认 blockingReasons > 0

## 禁止事项

- ❌ 不得连接官方服务器
- ❌ 不得打开真实 UDP/TCP socket
- ❌ 不得修改 topics.ts
- ❌ 不得把 candidate schema 当官方 schema
- ❌ 不得把 UNKNOWN topic 当 official topic
- ❌ 不得解锁 OfficialLocked
- ❌ 不得在比赛中使用
