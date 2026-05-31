# v5.3.1 Operator Review + UI Freeze Acceptance Pack

> v5.3.1 — UI 验收与操作手交接冻结版本
>
> **⚠️ 本版本不是联网版本。不是比赛版本。不进入真实实验室测试。不新增真实 MQTT/UDP/HEVC 功能。**

## 1. 本版本范围

- ✅ v5.3.1 是 UI 验收与操作手交接冻结版本
- ❌ 本版本不真实连接 MQTT
- ❌ 本版本不真实打开 UDP
- ❌ 本版本不真实解码 HEVC
- ❌ 本版本不改变 canConnectOfficial=false
- ❌ 本版本不改变 canOpenNetworkSockets=false
- ❌ 本版本不改变 canUseInCompetition=false
- ❌ 本版本不让 READY_FOR_LAB_TEST 通过
- ❌ 本版本不比赛可用

## 2. UI 验收目标

- 队友不读源码也能知道当前处于 dry-run
- 操作手不读协议也能知道哪些操作被禁止
- 任何人不能误以为当前可以比赛
- 任何人不能从 UI 误触真实 MQTT/UDP/HEVC
- UI 能作为后续授权实验室测试入口说明

## 3. 必须展示的 UI 状态

- Version: v5.3.1 Operator Review + UI Freeze
- Authorization Level: AWAITING_EXPLICIT_AUTHORIZATION
- Mode: DRY_RUN_ONLY
- Required phrase: 我确认当前处于授权实验室环境
- MQTT read-only candidate: prepared, disabled by default
- First MQTT topic: GameStatus
- UDP 3334 receive-only candidate: prepared, disabled by default
- UDP 6001: SOURCE_UNKNOWN
- MQTT publish: forbidden
- HEVC decode: forbidden
- Competition use: forbidden
- canConnectOfficial=false
- canOpenNetworkSockets=false
- canUseInCompetition=false
- OfficialLocked=true

## 4. 操作手演示流程（5 分钟）

1. **打开客户端**（30 秒）
   - 启动 `npm run dev` 或 Tauri 桌面版
   - 确认 UI 正常加载

2. **查看版本和授权状态**（30 秒）
   - 查看 ConfigPanel 顶部版本卡
   - 确认显示 v5.3.1 Operator Review + UI Freeze
   - 确认 Authorization Level = AWAITING_EXPLICIT_AUTHORIZATION

3. **查看协议证据状态**（30 秒）
   - 查看 v5.1 Schema Alignment 区域
   - 确认 topic rule = CONFIRMED_BY_OFFICIAL_DOC
   - 确认 MQTT server = 192.168.12.1:3333 (disabled)

4. **查看 dry-run checklist preview**（30 秒）
   - 展开 v5.3.0 Combined Manual Lab Read-Only Candidate 区域
   - 查看 Checklist Preview（18 项，全部未完成）

5. **查看 session manifest preview**（30 秒）
   - 查看 Session Manifest Preview
   - 确认所有网络操作为 false

6. **查看 diagnostics preview**（30 秒）
   - 展开 Diagnostics Panel
   - 查看 dry-run diagnostics 格式

7. **查看 controlled read-only candidate preview**（30 秒）
   - 展开 Preview: Controlled Read-Only Lab Report
   - 确认 mode = AWAITING_EXPLICIT_AUTHORIZATION
   - 确认所有安全标志为 false/locked

8. **解释为什么没有真实联网按钮**（30 秒）
   - 没有 Connect Official 按钮
   - 没有 Publish Command 按钮
   - 没有 Enable HEVC 按钮
   - 因为当前仍不能用于比赛

9. **解释下一步需要授权实验室环境**（30 秒）
   - 需要用户说出授权语句
   - 需要授权实验室环境
   - 需要 RMUC_ALLOW_LAB_NETWORK token

## 5. UI 冻结标准

- 不再新增真实联网入口
- 不再新增 publish UI
- 不再新增 HEVC enable UI
- 不再弱化安全警告
- 不再隐藏 forbidden actions
- 后续 v5.4 只能在授权后新增真实只读测试入口，而且必须另走门禁

## 6. 安全声明

**v5.3.1 明确：**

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
