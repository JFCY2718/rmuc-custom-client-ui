# v4.2 Official Protocol Confirmation + Official Candidate Schema

> 最后更新：v4.2.0

## v4.2 做了什么

v4.2 把现有官方 PDF 抽取、ProtoBuf 字段审计、dev-only proto candidate，升级成可追溯的 official-candidate 协议确认体系。

### 具体交付

#### A. Official Confirmation Matrix

1. **OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md** — 40 个消息的确认矩阵
2. **OFFICIAL_TOPIC_CONFIRMATION_NOTES.md** — topic 确认状态说明
3. **OFFICIAL_PROTO_CONFIRMATION_NOTES.md** — ProtoBuf 确认状态说明

#### B. Official-Candidate Proto Schema

4. **rmuc_official_candidate.proto** — 22 个消息的 official-candidate schema
5. **README.md** — official-candidate 目录说明

#### C. Verification Scripts

6. **verify-official-confirmation-matrix.mjs** — 矩阵验证脚本
7. **verify-official-candidate-proto.mjs** — proto 验证脚本
8. **compare-dev-and-official-candidate-proto.mjs** — dev vs official-candidate 比较脚本

#### D. Protocol Status Refinement

9. **officialProtocolStatus.ts 更新** — 从 20 个消息扩展到 36 个，protoStatus 区分 FIELD_AUDITED
10. **officialReadiness.ts 更新** — 更精细的阻断原因
11. **topicRegistry.ts 更新** — source 引用 confirmation matrix

#### E. Documentation

12. **V4_2_OFFICIAL_PROTOCOL_CONFIRMATION.md** — 本文档

## Official Confirmation Matrix 的作用

建立可追溯的协议确认体系：

- 40 个消息的完整确认矩阵
- 来源优先级：官方 .proto > PDF > 网页 > 旧文档
- Confirmation Level：OFFICIAL_CONFIRMED / PDF_CONFIRMED / FIELD_AUDITED / CANDIDATE_ONLY / TODO_VERIFY / UNVERIFIED
- 每个消息都有来源文档和章节引用

**不是比赛认证。** FIELD_AUDITED 不等于 OFFICIAL_CONFIRMED。

## Official-Candidate Proto 的作用

基于 PDF 字段审计推导的 ProtoBuf schema：

- 22 个核心消息定义
- 字段号标注来源（candidate-only 或 PDF reference）
- package: `rmuc.official_candidate`
- 用于本地验证编解码流程

**不是官方 .proto。** 不得放入 official/ 目录。

## 为什么 official-candidate 仍不是 official

1. **没有官方 .proto 文件** — 所有字段号是推导值
2. **PDF 未给出字段号** — 只有字段名和类型
3. **未经官方确认** — 可能与实际实现有差异
4. **不得用于比赛** — 需要官方 .proto 文件

## Topic 仍未确认的影响

1. **所有 MQTT topic 为 UNKNOWN** — PDF 未提供 topic 字符串
2. **不能连接官方服务器** — 不知道订阅哪个 topic
3. **dev placeholder topics 是推测** — 不得用于正式连接
4. **解锁需要**：官方 topic 字符串 + QoS + 频率 + 交叉验证

## Readiness 仍 LOCKED 的原因

| 阻断原因 | 说明 |
|----------|------|
| missing official topic | 所有 MQTT topic 未确认 |
| official proto not attached | 无官方 .proto 文件 |
| official codec not implemented | PlaceholderProtoCodec 仍为占位 |
| official mapper not implemented | 36 个 mapper 未实现 |
| UDP/HEVC not implemented | 视频流未实现 |
| no official source | ProjectileExchangeCommand_UNVERIFIED |

## 当前仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — 无官方 .proto 文件
4. **Codec 未实现** — PlaceholderProtoCodec 仍为占位
5. **Mapper 未实现** — 36 个 mapper 未实现
6. **HEVC 解码未实现** — 只做规划
7. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口

## 下一步 v4.3

### A. Official Codec / Mapper Candidate

- 基于 official-candidate proto 实现候选 codec
- 基于 dev mapper 扩展到 official-candidate mapper
- 仍然不用于比赛

### B. 人工补充官方 .proto / topic 表

- 获取官方 .proto 文件
- 确认 MQTT topic 字符串
- 交叉验证后标记为 CONFIRMED
