# 官方资料清单 (Official Asset Inventory)

> v2.1.0 建立 | 最后更新：v5.0.0

## 资料清单

| # | 资料名称 | 版本 | 文件名 | 获取日期 | 核对状态 | 覆盖范围 | 与本项目相关性 | 可作为 topic 证据 | 可作为 proto 字段证据 | 可作为 QoS/frequency 证据 | 可作为 UDP/HEVC 证据 | TODO_VERIFY |
|---|---------|------|--------|----------|----------|----------|----------------|-------------------|----------------------|--------------------------|---------------------|-------------|
| 1 | RoboMaster 2026 机甲大师超级对抗赛比赛规则手册 | V1.5.0 | TODO | TODO | NOT_OBTAINED | 比赛规则 | 低 — 非通信协议 | ❌ | ❌ | ❌ | ❌ | 需要获取 |
| 2 | RoboMaster 2026 机甲大师高校系列赛机器人制作规范手册 | V1.4.1 | TODO | TODO | NOT_OBTAINED | 制作规范 | 低 — 非通信协议 | ❌ | ❌ | ❌ | ❌ | 需要获取 |
| 3 | RoboMaster 2026 机甲大师高校系列赛通信协议 | V1.3.1 | `docs/official/assets/pdfs/RM2026_Communication_Protocol_V1.3.1.pdf` | 2026-05-28 | PARTIALLY_CHECKED | **主协议文档** — 自定义客户端 MQTT/ProtoBuf/UDP 通信 | **高** — 核心协议依据 | ⚠️ 部分（无 topic 字符串） | ✅ 字段定义完整 | ❌ 未提供 | ✅ UDP 3334 HEVC | topic 字符串未明确；V2.0.0（20260626）已确认 topic=消息名，UDP 端口为 3334 非 6001，见 OFFICIAL_TOPIC_EVIDENCE_REGISTER.md |
| 4 | 官方 .proto 文件 | N/A | TODO | TODO | NOT_OBTAINED | ProtoBuf 定义文件 | **高** — 生成 TypeScript 类型 | ❌ | ❌ | ❌ | ❌ | 需要获取 |
| 5 | RoboMaster 裁判系统串口协议附录 | V1.9.0 | TODO | TODO | NOT_OBTAINED | 串口协议 | 低 — 非自定义客户端 | ❌ | ❌ | ❌ | ❌ | 需要获取 |

## 核对状态说明

- **NOT_OBTAINED** — 尚未获取
- **OBTAINED** — 已获取，待核对
- **PARTIALLY_CHECKED** — 部分内容已核对
- **FULLY_CHECKED** — 全部内容已核对

## v5.0.0 证据状态总结

### 已有证据

1. **通信协议 V1.3.1 PDF** — 已获取并部分核对
   - ProtoBuf message 定义：36 个消息字段完整（Section 2.2）
   - UDP HEVC 视频流：端口 3334（Section 2，此前误写 6001，已在 v5.0.2 订正；V2.0.0 PDF 正文再次确认）
   - C# MQTT 示例代码（Section 3）
   - ID 编码规范（Appendix A）

2. **提取文档**
   - `docs/official/extracted/COMMUNICATION_PROTOCOL_V1_3_1_EXTRACT.md` — 协议抽取
   - `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` — 字段审计

### 缺失证据

1. **MQTT Topic 字符串** — PDF 未提供实际 topic 名称
2. **官方 .proto 文件** — 未获取，无法生成 TypeScript 类型
3. **QoS 级别** — PDF 未指定
4. **消息频率** — PDF 未指定
5. **broker transport** — TCP / WebSocket 未确认

### v5.0.0 不做的事

- ❌ 不把 PDF 派生 schema 当作官方 .proto
- ❌ 不把 UNKNOWN topic 当作官方 topic
- ❌ 不解锁 OfficialLocked
- ❌ 不真实连接 MQTT
- ❌ 不真实打开 UDP
- ❌ 不真实解码 HEVC
- ❌ 不用于比赛

## 注意事项

1. 官方 PDF 文件不纳入 git 仓库，仅记录元数据
2. .proto 文件应放入 `src/protocol/protobuf/official/`，需确认是否可纳入版本控制
3. 获取资料后，更新本表的文件名和获取日期列
4. 核对完成后，更新核对状态列
5. 从 PDF 派生的 schema 必须标注为 `DERIVED_FROM_OFFICIAL_DOC`，不得标注为 `OFFICIAL_CONFIRMED`
