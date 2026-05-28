# Dev Schema 目录

> 建立于 v2.4.0

## 用途

本目录用于存放**仅用于本地工具链验证**的 proto schema 文件。

## 约束

- **不得用于比赛** — dev schema 不是官方协议定义
- **不得解锁 Official 模式** — dev schema 的存在不影响 OfficialLocked 安全锁
- **不得视为官方来源** — dev schema 由 PDF 字段审计推导，未经官方确认
- **仅用于验证** — encode/decode 流程验证、工具链兼容性测试

## 文件来源

dev schema 文件由 `docs/official/extracted/PROTOBUF_MESSAGE_FIELDS_V1_3_1.md` 中的字段定义推导生成。

推导过程可能存在错误，必须以官方 .proto 文件为准。
