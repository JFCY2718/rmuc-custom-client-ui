# v5.3.1 Teammate Handoff Checklist

> 队友交接清单
>
> **⚠️ 新队友必须完成以下检查才能开始工作。**

## 1. 如何启动项目

```bash
# 克隆仓库
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui

# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 或启动 Tauri 桌面版
npm run tauri:dev
```

## 2. 如何查看 UI 状态

1. 打开浏览器访问 http://localhost:5173
2. 查看 ConfigPanel 左侧面板
3. 找到 v5.3.0 Combined Manual Lab Read-Only Candidate 区域
4. 确认 Authorization Level = AWAITING_EXPLICIT_AUTHORIZATION
5. 确认 Mode = DRY_RUN_ONLY

## 3. 如何确认安全红线

1. 查看 docs/team/WHAT_NOT_TO_CHANGE.md 中的绝对安全规则
2. 确认以下标志：
   - canConnectOfficial=false
   - canOpenNetworkSockets=false
   - canUseInCompetition=false
   - OfficialLocked=true
3. 确认没有 Connect Official 按钮
4. 确认没有 Publish Command 按钮

## 4. 如何跑 QC

```bash
# 运行所有 v5.3.1 QC
node scripts/review/verify-v5-3-1-ui-freeze-acceptance.mjs
node scripts/review/verify-v5-3-1-operator-handoff.mjs
node scripts/review/verify-v5-3-1-no-real-network-ui.mjs

# 运行 v5.3 QC
node scripts/lab/verify-v5-3-combined-candidate.mjs
node scripts/lab/verify-v5-3-dry-run-preview.mjs
node scripts/lab/verify-v5-3-controlled-readonly.mjs
node scripts/lab/verify-v5-3-no-real-network.mjs

# 运行核心安全 QC
npm run build
npm run protocol:readiness
npm run qc:network-gate
```

## 5. 如何反馈 UI 问题

1. 截图问题 UI 区域
2. 记录复现步骤
3. 导出 diagnostics（Diagnostics Panel → Export JSON）
4. 在 GitHub Issues 中提交
5. 附上截图、步骤和 diagnostics JSON

## 6. 不能修改哪些文件

- `src/protocol/topics.ts`（除非有官方来源）
- `src/protocol/official/officialReadiness.ts`（安全守卫）
- `src/protocol/official/officialEvidenceStatus.ts`（证据状态）
- `src-tauri/src/network_guard.rs`（网络门禁）
- `src-tauri/src/lab_env.rs`（环境变量检查）
- 任何包含 canConnectOfficial 的文件（除非有充分理由）

## 7. 不能打开哪些功能

- 不能打开真实 MQTT 连接
- 不能打开真实 UDP socket
- 不能打开真实 HEVC 解码
- 不能解锁 OfficialLocked
- 不能设置 canConnectOfficial=true
- 不能设置 canUseInCompetition=true
- 不能默认启用 192.168.12.1:3333
- 不能默认启用 UDP 3334

## 8. 遇到问题怎么办

1. 不要慌张
2. 先截图记录
3. 导出 diagnostics
4. 查看 docs/lab/ 目录下的文档
5. 查看 README.md 和 docs/team/WHAT_NOT_TO_CHANGE.md
6. 在 GitHub Issues 中提问
7. 等待开发者回复
