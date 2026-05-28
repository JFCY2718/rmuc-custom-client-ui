# v4.3 Official-Candidate Codec + Mapper

> v4.3.0

## v4.3 做了什么

v4.3 基于 official-candidate proto schema 构建了完整的 encode/decode/normalize/mapper 验证链路。

### 具体交付

#### A. Official-Candidate Codec

1. **protobufJsOfficialCandidateCodec.ts** — 基于 protobufjs 的 official-candidate codec，实现 ProtoCodec 接口
2. **createProtobufJsOfficialCandidateCodec.ts** — 单例工厂，Vite raw import 加载 proto

#### B. Official-Candidate Normalizer

3. **officialCandidateMessageNormalizer.ts** — 22 个消息的 snake_case → normalized 转换

#### C. ProtoMessageName 扩展

4. **protoCodec.ts** — 新增 6 个消息类型：Buff, RadarInfoToClient, SentryStatusSync, DartSelectTargetStatusSync, SentryCtrlResult, AirSupportStatusSync

#### D. Adapter 扩展

5. **createDevOfficialAdapter.ts** — DevCodecMode 新增 `"protobuf-official-candidate"` 模式
6. **ProtocolDebugPanel.tsx** — 新增 Official-Candidate Codec 单选按钮和 payload 表

#### E. Verification Scripts

7. **verify-official-candidate-codec.mjs** — 13 个消息 encode/decode smoke test
8. **verify-official-candidate-binary-flow.mjs** — 5 个核心消息端到端集成测试
9. **verify-official-candidate-mapper.mjs** — 19 个消息 mapper 覆盖率测试（100%）

#### F. Protocol Status 更新

10. **officialProtocolStatus.ts** — 22 个消息 protoStatus 升级为 OFFICIAL_CANDIDATE

#### G. Documentation

11. **V4_3_OFFICIAL_CANDIDATE_CODEC_MAPPER.md** — 本文档

### 新增 npm scripts

```bash
npm run official:candidate-codec        # codec smoke test
npm run official:candidate-binary-flow  # binary flow integration test
npm run official:candidate-mapper       # mapper coverage test
```

### 覆盖率

| 指标 | 数值 |
|------|------|
| Proto 消息数 | 22（+4 新消息：Buff, RadarInfoToClient, SentryStatusSync 等） |
| Codec 覆盖 | 22/22（100%） |
| Mapper 覆盖 | 19/19（100%，含 6 直接映射 + 13 事件映射） |
| protoStatus | 22 个 OFFICIAL_CANDIDATE |

### 三种 Codec 模式

| 模式 | Schema | Package | 用途 |
|------|--------|---------|------|
| json | N/A | N/A | JSON 调试 |
| protobuf-dev | rmuc_dev_candidate.proto | rmuc.dev | Dev 验证 |
| protobuf-official-candidate | rmuc_official_candidate.proto | rmuc.official_candidate | Candidate 验证 |

## 当前仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — official-candidate 不是官方 .proto
4. **Codec 未正式** — 不替换 PlaceholderProtoCodec
5. **Mapper 未正式** — 所有映射为 candidate-only
6. **HEVC 解码未实现**
7. **真实网络未连接**

## 下一步 v4.4

- 人工补充官方 .proto / topic 表
- 获取官方 .proto 文件后标记为 CONFIRMED
- 基于官方 .proto 生成 TypeScript 类型
