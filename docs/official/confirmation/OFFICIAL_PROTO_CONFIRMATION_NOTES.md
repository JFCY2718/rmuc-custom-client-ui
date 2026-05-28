# Official ProtoBuf Confirmation Notes

> v4.2 — 当前 ProtoBuf 确认状态说明

## 当前没有官方 .proto 文件

**没有获取到官方 .proto 文件。** 所有 ProtoBuf schema 均基于 PDF 字段审计推导。

## PDF 字段审计 vs .proto schema 的区别

| 方面 | PDF 字段审计 | .proto schema |
|------|-------------|---------------|
| 来源 | PDF Section 2.2 文本描述 | 需要官方 .proto 文件 |
| 字段名 | ✅ PDF 明确给出 | 需要官方确认 |
| 字段类型 | ✅ PDF 明确给出 | 需要官方确认 |
| 字段号 (tag) | ❌ PDF 未明确给出 | 需要官方确认 |
| 枚举值 | ✅ PDF 明确给出 | 需要官方确认 |
| 嵌套消息 | ✅ 部分 PDF 给出 | 需要官方确认 |

## dev candidate 与 official candidate 的区别

| 方面 | dev/ | official-candidate/ | official/ |
|------|------|---------------------|-----------|
| 用途 | 本地开发验证 | PDF 字段审计推导 | 官方确认 |
| package | rmuc.dev | rmuc.official_candidate | 待定 |
| 字段号 | 顺序编号（非官方） | 基于 PDF 推导（标注来源） | 官方确认 |
| 可用于比赛 | ❌ | ❌ | ✅（如果有官方 .proto） |
| 位置 | schema-draft/dev/ | schema-draft/official-candidate/ | protobuf/official/ |

## official-candidate proto 的使用限制

1. **不得用于比赛** — 不是官方 .proto
2. **不得放入 official/** — 没有官方 .proto 文件
3. **字段号可能不正确** — PDF 未给出字段号，使用推导值
4. **只能用于**：
   - 本地验证 ProtoBuf 编解码流程
   - 开发 official codec 候选
   - 测试 mapper 逻辑

## 进入 src/protocol/protobuf/official/ 的条件

1. **获取官方 .proto 文件** — 从 RoboMaster 官方获取
2. **人工审核** — 逐字段对比 PDF 和 .proto
3. **字段号确认** — 确认 tag number 匹配
4. **枚举值确认** — 确认枚举定义匹配
5. **版本标记** — 标记来源版本和日期
6. **QC 通过** — 所有验证脚本通过

## 当前状态

| 条件 | 状态 |
|------|------|
| 官方 .proto 文件 | ❌ 未获取 |
| PDF 字段审计 | ✅ 36 个消息已审计 |
| dev candidate | ✅ 18 个消息 |
| official-candidate | ✅ 22 个消息（v4.2 新增） |
| 官方 codec | ❌ 未实现 |
| 官方 mapper | ❌ 未实现 |

**结论：当前不能放入 official/。** 所有 proto 保持 schema-draft/ 状态。
