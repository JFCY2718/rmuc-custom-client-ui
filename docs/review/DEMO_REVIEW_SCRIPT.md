# Demo / Review Script

> v4.6.0 — 给队友 / 老师 / 评审演示 locked desktop lab candidate
>
> **⚠️ 不得真实连接官方服务器。不得打开真实 UDP/TCP。不得修改 topics.ts。不得把 candidate schema 称为官方 schema。**

## 目标

演示当前项目作为 Locked Desktop Lab Candidate 的能力，同时明确展示安全锁定状态。

## 演示前检查

```bash
# 1. 确认当前 tag
git describe --tags --exact-match
# 应输出 v4.6.0

# 2. 确认构建通过
npm run build

# 3. 确认 release QC 通过
npm run release:locked-candidate
npm run release:locked-summary

# 4. 导出 diagnostics
# 启动 npm run dev → ConfigPanel → DiagnosticsPanel → Export
```

## 演示顺序

### 1. 打开客户端

```bash
npm run dev
# 浏览器打开 http://localhost:5173
```

展示：客户端正常加载，ConfigPanel 显示当前状态。

### 2. 展示 Mock 模式

- ConfigPanel → 数据源模式选择 "Mock"
- 展示 GameState 数据正常更新
- 展示 UI 组件正常渲染

### 3. 展示 DevOfficial JSON

- ConfigPanel → 切换到 "DevOfficial" 模式
- ProtocolDebugPanel → Codec 选择 "JSON Dev Codec"
- 点击 "注入 GameStatus" / "注入 GlobalUnitStatus" 等
- 展示 match phase / base HP 等数据实时更新

### 4. 展示 protobuf-dev codec

- ProtocolDebugPanel → Codec 选择 "Protobuf Dev Codec"
- 点击注入按钮
- 展示二进制编解码正常
- 展示已发布消息计数

### 5. 展示 official-candidate codec

- ProtocolDebugPanel → Codec 选择 "Official-Candidate Codec"
- 点击注入按钮
- 展示 official-candidate 编解码正常
- 说明：这不是官方 codec，只是 candidate

### 6. 展示 command fake publish

- ProtocolDebugPanel → 点击 "测试 MapClickCmd"
- 展示已发布消息增加
- 说明 topic 是占位符，不是官方 topic

### 7. 展示 video dry-run panel

- ConfigPanel → Video Stream Panel 区域
- 展示 dry-run 状态
- 说明：UDP socket 未打开，HEVC 未解码

### 8. 展示 diagnostics export

- ConfigPanel → DiagnosticsPanel → Export / Copy
- 展示 JSON 导出内容
- 说明：可用于离线分析

### 9. 展示 Official Unlock Criteria

- ConfigPanel → "Official Lab Unlock Criteria" 区域
- 展示 criteria passed count
- 展示 blocking reasons
- 说明：4/10 条件通过，6 条被阻断

### 10. 展示 Official remains locked

- ConfigPanel → "Official Readiness" 区域
- 展示 status = LOCKED
- 展示 canConnectOfficial = 否
- 展示 "Demo / Review Candidate Summary" 区域
- 展示 competitionReady = false

## 演示要点

- 强调 **安全锁定**：所有真实网络操作都被禁止
- 强调 **candidate 级别**：codec / mapper 都是 candidate，不是官方
- 强调 **不能用于比赛**：topic 未确认，OfficialLocked 未解锁
- 强调 **已具备的能力**：UI、Mock、DevOfficial、桌面构建、诊断导出

## 禁止事项

- ❌ 不得连接官方服务器
- ❌ 不得打开真实 UDP/TCP socket
- ❌ 不得修改 topics.ts
- ❌ 不得把 candidate schema 称为官方 schema
- ❌ 不得把 UNKNOWN topic 当 official topic
- ❌ 不得解锁 OfficialLocked
- ❌ 不得声称可以用于比赛
