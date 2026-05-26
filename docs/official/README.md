# 官方协议资料管理

> v2.1.0 建立

本目录管理与 RoboMaster 2026 通信协议 V1.3.1 相关的官方资料、审计工作表和提取数据。

## 目录结构

```
docs/official/
├── README.md                          # 本文件
├── assets/                            # 官方资料存放
│   ├── OFFICIAL_ASSET_INVENTORY.md    # 资料清单
│   └── (官方 PDF / .proto 等文件)
├── worksheets/                        # 审计工作表
│   ├── TOPIC_AUDIT_WORKSHEET.md       # Topic 审计工作表
│   ├── PROTO_MESSAGE_AUDIT_WORKSHEET.md # ProtoBuf Message 审计工作表
│   └── MAPPER_AUDIT_WORKSHEET.md      # Mapper 映射审计工作表
└── extracted/                         # 从官方资料提取的结构化数据
    └── (提取后的 JSON / CSV 等)
```

## 硬性约束

1. **未确认的字段、topic、命令必须标记 TODO / UNVERIFIED**
2. **不得将猜测值写入 topics.ts 或 officialProtocolStatus.ts**
3. **所有审计工作表必须包含"核对人"和"核对日期"列**
4. **官方资料文件（PDF、.proto）不纳入 git，仅记录元数据**

## 工作流

1. 获取官方资料 → 登记到 `assets/OFFICIAL_ASSET_INVENTORY.md`
2. 逐项审计 → 填写对应 worksheet
3. 确认后 → 更新 `officialProtocolStatus.ts` 和 `topics.ts`
4. 运行 `npm run protocol:assets` 验证完整性
