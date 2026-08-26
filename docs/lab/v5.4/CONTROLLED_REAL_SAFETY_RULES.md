# Controlled Real Safety Rules

> v5.4.0 — 受控真实执行安全规则
>
> **⚠️ 以下规则不可违反。**

## 核心规则

### 1. 需要授权语句

- 没有授权语句，不允许真实测试
- 授权语句必须包含"我确认当前处于授权实验室环境"
- 授权语句必须由用户本人提供

### 2. 需要 Lab Token

- 没有 RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY，不允许真实网络
- Token 必须由用户手动设置
- 测试完成后必须清除 token

### 3. 需要手动触发

- 所有真实网络操作必须由用户手动触发
- 自动化流程不执行真实网络（真实网络操作必须由人工手动执行）
- 不得自动执行

### 4. 只读优先

- 先 subscribe，不先 publish
- 先 receive-only，不先 bind
- 先 GameStatus（低风险）

### 5. 不得 Publish

- v5.4 不允许 publish
- 除非用户人工确认且进入 v5.5+

### 6. 不得 HEVC 解码

- v5.4 不允许 HEVC 解码
- 需要真实 UDP 包后再做

### 7. 不得用于比赛

- v5.4 不允许比赛使用
- canUseInCompetition=false

### 8. 不得监听 6001

- 6001 = SOURCE_UNKNOWN
- 不得作为官方端口
- 不得监听

### 9. 失败不自动重试

- 连接失败：记录日志，不自动重试
- subscribe 失败：记录日志，关闭连接
- bind 失败：记录日志，不自动重试
- 任何异常：关闭连接，保留日志

### 10. 需要 Diagnostics

- 每次测试都必须导出 diagnostics
- diagnostics 必须包含所有网络操作记录
- diagnostics 必须包含安全标志

## 违反后果

违反上述规则可能导致：

1. 连接到错误的 broker
2. 接收到错误的数据
3. 发送出错误的命令
4. 比赛时出问题
5. 需要回滚到安全版本

## 回滚方式

1. 断开所有网络连接
2. 清除 RMUC_ALLOW_LAB_NETWORK
3. 恢复默认配置
4. 导出 diagnostics
5. 回滚到最近的安全 tag（如 v5.3.1）
