# Official Candidate Schema 目录

> 建立于 v2.4.0

## 用途

本目录用于存放由 PDF 字段审计推导出的**候选 schema**，供人工整理和复核。

## 约束

- **不是官方 .proto 文件** — 所有文件均为推导产物
- **每个字段必须可追溯** — 必须能追溯到 `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` 中的对应定义
- **进入 official/ 前必须人工复核** — 不得自动复制到 `src/protocol/protobuf/official/`

## 进入 official/ 的流程

1. 从 PDF 字段审计结果生成候选 schema
2. 逐字段核对与 PDF 定义的一致性
3. 标注不确定或需确认的字段
4. 人工复核通过后，手动复制到 `src/protocol/protobuf/official/`
5. 更新 `docs/official/worksheets/PROTO_MESSAGE_AUDIT_WORKSHEET.md` 中对应状态

## 当前状态

目录为空。候选 schema 将在 v2.5 从字段审计结果生成。
