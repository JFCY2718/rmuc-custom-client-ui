# Official-Candidate ProtoBuf Schema

> 此目录包含基于 PDF 字段审计推导的 official-candidate ProtoBuf schema。

## 用途

基于 RoboMaster 2026 通信协议 V1.3.1 PDF 字段审计，建立 official-candidate 级别的 ProtoBuf schema。
用于本地验证 ProtoBuf 编解码流程和开发 official codec 候选。

## 与 dev/ 的区别

| 方面     | dev/               | official-candidate/       |
| -------- | ------------------ | ------------------------- |
| package  | rmuc.dev           | rmuc.official_candidate   |
| 消息数量 | 18                 | 22                        |
| 字段号   | 顺序编号（非官方） | 基于 PDF 推导（标注来源） |
| 字段名   | 基于 PDF           | 基于 PDF，更完整          |
| 用途     | 本地开发验证       | PDF 字段审计推导          |

## 与 official/ 的区别

| 方面       | official-candidate/ | official/               |
| ---------- | ------------------- | ----------------------- |
| 来源       | PDF 字段审计推导    | 官方 .proto 文件        |
| 字段号     | 推导值（标注来源）  | 官方确认                |
| 可用于比赛 | ❌                  | ✅（如果有官方 .proto） |
| 位置       | schema-draft/       | protobuf/official/      |

## 进入 official/ 的条件

1. 获取官方 .proto 文件
2. 人工审核逐字段对比
3. 字段号、类型、枚举值确认
4. 版本标记和来源记录
5. QC 验证通过

## 当前仍不能用于比赛

1. 不是官方 .proto 文件
2. 字段号可能不正确
3. 未经过官方确认
4. 不得放入 official/ 目录
5. 不得替换 PlaceholderProtoCodec
