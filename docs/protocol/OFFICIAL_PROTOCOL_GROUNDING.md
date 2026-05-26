# 官方协议 Grounding 文档 (Official Protocol Grounding)

> v2.1.0 建立 | 最后更新：v2.1.0

## 概述

本文档记录本项目与 RoboMaster 2026 通信协议 V1.3.1 的对照关系，是协议接入的 Grounding 基线。

## 当前 Grounding 状态

**未 Grounded** — 官方资料尚未获取，所有 topic / ProtoBuf / 命令均为占位符。

## Grounding 资料

| 资料 | 状态 | 说明 |
|------|------|------|
| 通信协议 V1.3.1 PDF | NOT_OBTAINED | 主协议文档 |
| 官方 .proto 文件 | NOT_OBTAINED | ProtoBuf message 定义 |

## Grounding 工作流

### Phase 1: 资料获取

1. 获取 RoboMaster 2026 通信协议 V1.3.1 PDF
2. 获取官方 .proto 文件
3. 登记到 `docs/official/assets/OFFICIAL_ASSET_INVENTORY.md`

### Phase 2: Topic Grounding

1. 打开 `docs/official/worksheets/TOPIC_AUDIT_WORKSHEET.md`
2. 逐项对照官方协议，填写"官方 topic"列
3. 标记状态：MATCH / MISMATCH / NOT_FOUND
4. 更新 `src/protocol/topics.ts` 中的 topic 值
5. 更新 `src/protocol/official/officialProtocolStatus.ts` 中 topicStatus

### Phase 3: ProtoBuf Grounding

1. 将 .proto 文件放入 `src/protocol/protobuf/official/`
2. 打开 `docs/official/worksheets/PROTO_MESSAGE_AUDIT_WORKSHEET.md`
3. 逐项填写 .proto 文件名、message 名、字段数、关键字段
4. 选择生成路线（参见 `docs/protocol/PROTOBUF_WORKFLOW.md`）
5. 运行 `npm run protocol:check` 验证

### Phase 4: Mapper Grounding

1. 打开 `docs/official/worksheets/MAPPER_AUDIT_WORKSHEET.md`
2. 逐项填写 Proto 字段到 GameState 的映射关系
3. 实现 `officialMessageMapper.ts` 中的映射函数
4. 更新 `officialProtocolStatus.ts` 中 mapperStatus

### Phase 5: 验证

1. 运行 `npm run protocol:assets` 检查资料完整性
2. 运行 `npm run protocol:check` 检查 .proto 基线
3. 运行 `npm run build` 确保编译通过
4. 更新本文档的 Grounding 状态

## Grounding 完成标准

以下全部满足时，可标记为"已 Grounded"：

- [ ] 所有 topicStatus 为 CONFIRMED
- [ ] 所有 protoStatus 为 CONFIRMED 或 NOT_PROTOBUF
- [ ] 所有 mapperStatus 为 COMPLETE 或 CLIENT_CMD
- [ ] 官方 .proto 文件已导入并生成 TypeScript 类型
- [ ] PlaceholderProtoCodec 已替换为 RealProtoCodec
- [ ] `npm run protocol:assets` 检查通过

## 硬性约束

1. **Grounding 之前，不得连接真实 MQTT 服务器**
2. **Grounding 之前，不得删除 PlaceholderProtoCodec**
3. **未确认的字段必须标记 TODO / UNVERIFIED**
4. **不得将猜测值写入 topics.ts 或 officialProtocolStatus.ts**
