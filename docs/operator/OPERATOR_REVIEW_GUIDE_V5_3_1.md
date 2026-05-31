# Operator Review Guide v5.3.1

> 面向操作手的简短说明
>
> **⚠️ 当前只能 dry-run。不能真实联网。不能比赛。**

## 当前能看什么

- 版本状态（v5.3.1 Operator Review + UI Freeze）
- 授权状态（AWAITING_EXPLICIT_AUTHORIZATION）
- 协议证据状态（topic rule confirmed, MQTT/UDP/HEVC lab-unverified）
- Dry-run checklist preview（18 项检查项）
- Session manifest preview
- Diagnostics preview
- Controlled read-only candidate preview
- MQTT GameStatus read-only candidate（prepared, disabled）
- UDP 3334 receive-only candidate（prepared, disabled）

## 当前不能点什么

- 没有 Connect Official 按钮
- 没有 Publish Command 按钮
- 没有 Enable HEVC 按钮
- 没有 UDP Bind 开关
- 没有比赛模式开关
- 所有网络操作按钮都是 dry-run evaluation，不执行真实网络

## 当前为什么没有连接按钮

因为：

1. topic 未完全确认（虽然 topic rule 已确认）
2. 真实 MQTT 连接未验证
3. 真实 UDP 收包未验证
4. 真实 HEVC 解码未验证
5. 官方 .proto 文件未获取
6. 比赛可用性未确认

## 后续授权实验室时要注意什么

1. 必须有授权实验室环境
2. 必须说出授权语句：「我确认当前处于授权实验室环境」
3. 必须设置 RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
4. 必须先 dry-run 预检查
5. 必须有回滚计划
6. 必须先只读 subscribe，不先 publish
7. 必须记录 diagnostics

## 遇到异常如何处理

1. **截图**：截取 UI 当前状态
2. **记录**：记录异常发生时间、操作步骤
3. **导出**：使用 Diagnostics Panel 导出 JSON
4. **反馈**：将截图和 diagnostics 发给开发者
5. **回滚**：如果影响正常使用，回滚到上一个稳定版本

## 紧急回滚

如果 UI 出现异常：

1. 关闭客户端
2. `git stash` 或 `git checkout v5.3.0`
3. 重新启动
4. 导出 diagnostics
5. 反馈问题
