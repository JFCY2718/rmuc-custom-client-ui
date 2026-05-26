# 官方资料清单 (Official Asset Inventory)

> v2.1.0 建立 | 最后更新：v2.1.0

## 资料清单

| # | 资料名称 | 版本 | 文件名 | 获取日期 | 核对状态 | 说明 |
|---|---------|------|--------|----------|----------|------|
| 1 | RoboMaster 2026 机甲大师超级对抗赛比赛规则手册 | V1.5.0 | TODO | TODO | NOT_OBTAINED | 比赛规则，非通信协议主文档 |
| 2 | RoboMaster 2026 机甲大师高校系列赛机器人制作规范手册 | V1.4.1 | TODO | TODO | NOT_OBTAINED | 制作规范，非通信协议主文档 |
| 3 | RoboMaster 2026 机甲大师高校系列赛通信协议 | V1.3.1 | TODO | TODO | NOT_OBTAINED | **主协议文档** — topic / ProtoBuf / 命令定义来源 |
| 4 | 官方 .proto 文件 | N/A | TODO | TODO | NOT_OBTAINED | ProtoBuf message 定义文件 |

## 核对状态说明

- **NOT_OBTAINED** — 尚未获取
- **OBTAINED** — 已获取，待核对
- **PARTIALLY_CHECKED** — 部分内容已核对
- **FULLY_CHECKED** — 全部内容已核对

## 注意事项

1. 官方 PDF 文件不纳入 git 仓库，仅记录元数据
2. .proto 文件应放入 `src/protocol/protobuf/official/`，需确认是否可纳入版本控制
3. 获取资料后，更新本表的文件名和获取日期列
4. 核对完成后，更新核对状态列
