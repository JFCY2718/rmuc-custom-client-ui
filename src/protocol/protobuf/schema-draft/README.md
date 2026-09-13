# ProtoBuf Schema Draft 目录

> 建立于 v2.4.0

## 重要声明

**本目录下的 schema 不是官方 .proto 文件。**

所有 schema 均为从 PDF 字段审计推导出的开发草案，仅用于本地工具链验证。

## 目录结构

| 目录                  | 用途        | 说明                                                  |
| --------------------- | ----------- | ----------------------------------------------------- |
| `dev/`                | 开发验证    | 用于本地工具链验证 encode/decode 流程，不得用于比赛   |
| `official-candidate/` | 候选 schema | 由 PDF 字段审计推导，需人工复核后才能进入 `official/` |

## 进入 official/ 的条件

schema-draft 中的文件要进入 `src/protocol/protobuf/official/`，必须满足：

1. 有明确的官方来源（官方 .proto 文件或官方确认的 schema）
2. 经过人工逐字段复核
3. 版本号与官方协议版本一致
4. 在 `docs/official/worksheets/PROTO_MESSAGE_AUDIT_WORKSHEET.md` 中标记为 CONFIRMED

## 当前状态

- `dev/` — 空，待 v2.5 生成 dev-only proto candidate
- `official-candidate/` — 空，待人工整理
- `official/` — 仍为空，等待官方 .proto 文件
