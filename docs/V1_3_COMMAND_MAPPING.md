# v1.3 CommandIntent 到官方命令映射骨架

## v1.3 做了什么

v1.3 建立了 CommandIntent 到官方自定义客户端命令的映射层、频率限制骨架和命令调度器占位。

### 新增文件

- `src/protocol/commands/officialCommandTypes.ts` — 官方命令类型和信封定义
- `src/protocol/commands/commandMapping.ts` — CommandIntent → OfficialCommandEnvelope 映射
- `src/protocol/commands/rateLimiter.ts` — 简单频率限制器
- `src/protocol/commands/commandDispatcher.ts` — 命令调度器（本地模拟）

### CommandIntent 为什么不能直接等于官方命令

1. CommandIntent 是 UI 内部的抽象，表示用户的操作意图
2. 官方命令有固定的 ProtoBuf 消息结构和 MQTT topic
3. 需要一个映射层来处理类型转换、payload 校验、topic 路由
4. 映射层还可以加入频率限制、日志记录等横切关注点

### 当前只是映射骨架

- 不发送真实 MQTT 消息
- 不编码真实 ProtoBuf
- 命令调度器只做本地模拟，console.debug 输出 envelope

### ProjectileExchangeCommand_UNVERIFIED

此命令名称是根据上下文推测的，**需要后续根据 2026 通信协议 V1.3.1 核对**，不得直接用于正式发送。

### 后续计划

- v1.4 将建立 MQTT/ProtoBuf 占位层
- 接入真实的 MQTT publish
- 实现命令回执和状态同步
