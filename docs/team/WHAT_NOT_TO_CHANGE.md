# 禁止修改清单

> 版本：v4.7.0

## 绝对禁止修改

### 1. topics.ts

**文件位置：** `src/protocol/topics.ts`

**禁止原因：** 包含 MQTT topic 定义，当前 topic 未经官方确认。修改可能导致协议不兼容。

**例外：** 只有在获得官方 topic 证据后才能修改。

### 2. OfficialLocked

**禁止原因：** 这是安全门禁，防止误连接官方服务器。

**禁止行为：**
- 不解锁 `canConnectOfficial`
- 不解锁 `canOpenNetworkSockets`
- 不解锁 `canUseInCompetition`

### 3. official-candidate proto 位置

**文件位置：** `src/protocol/protobuf/schema-draft/official-candidate/`

**禁止原因：** 这是候选 proto，不是官方 proto。移动可能导致引用错误。

**禁止行为：**
- 不移动到 `official/` 目录
- 不重命名为官方文件名

### 4. Rust gated socket guard

**文件位置：** `src-tauri/src/network_guard.rs`

**禁止原因：** 这是网络安全门禁，防止误打开 socket。

**禁止行为：**
- 不绕过 LabNetworkGuard
- 不跳过 RMUC_ALLOW_LAB_NETWORK 检查
- 不默认打开 socket

### 5. QC 脚本

**文件位置：** `scripts/qc/`

**禁止原因：** QC 脚本是质量保证的核心，修改可能导致漏检。

**禁止行为：**
- 不删除 QC 脚本
- 不跳过 QC 检查
- 不修改 QC 通过条件

## 谨慎修改

### 1. ConfigPanel.tsx

**文件位置：** `src/components/ConfigPanel/ConfigPanel.tsx`

**注意：** 可以添加新功能，但不能删除安全警告。

### 2. DiagnosticsPanel.tsx

**文件位置：** `src/components/DiagnosticsPanel/DiagnosticsPanel.tsx`

**注意：** 可以添加新诊断项，但不能删除安全诊断。

### 3. VideoStreamPanel.tsx

**文件位置：** `src/components/VideoStreamPanel/VideoStreamPanel.tsx`

**注意：** 可以添加新状态展示，但不能删除安全警告。

## 修改流程

如果需要修改上述文件：

1. 先检查是否有官方证据
2. 更新相关文档
3. 运行全量 QC
4. 获得人工确认
5. 提交并打 tag

## 违反后果

修改上述文件可能导致：

1. 协议不兼容
2. 安全门禁失效
3. 比赛时出问题
4. 需要回滚到安全版本

## 回滚方案

如果意外修改了上述文件：

```bash
git fetch --all --tags
git checkout v4.6.0
```

或从 v4.6.0 新建修复分支：

```bash
git checkout -b fix/from-v4.6.0 v4.6.0
```
