# 本机联调：当前事实与验收

> **2026 文档**　下文保留旧版软件与界面操作记录。新版请优先看 [2027 操作与验收指南](RMUC_2027.md)。选择 2026 赛季后才使用下文的 V2 协议配置。

更新：2026-09-21。本文和根 README 描述当前实现；历史版本文档不作为当前连接能力的依据。

## 数据流

内置 Aedes broker（127.0.0.1）→ MQTT QoS 1 → Rust rumqttc →
Tauri inbound event → V2 codec → liveTelemetry → OperatorStation。
控制回路：操作台 → SentryCtrlCommand → 模拟器 → SentryCtrlResult。
视频走已有独立 UDP → 有界帧队列 → WebCodecs 路径。

本机模式地址仍固定 localhost。操作台新增“裁判系统（只读）”模式，使用 Lab profile、固定 192.168.12.1:3333 和数字机器人 clientID；Rust 禁止该会话发布消息。视频独立选择来源，Lab 仅绑定 192.168.12.2:3334。旧工作台授权脚手架与 Official 模式仍锁定。

新增入口已实现，真实设备尚未验收。具体操作见 [裁判系统连接指南](REFEREE_CONNECTION_GUIDE.md)。
配置持久化，连接动作不持久化；进入开发工作台会断开连接。

## 关键修正

- 原 V2 模式误调用早期 candidate codec；现在使用 V2 schema，复用 codec 引擎，
  保留 optional 字段存在性，拒绝未知发送字段。
- GameStatus：阶段 5 才结算；比赛中 result/reason=255，平局=0，阶段 1 是准备。
- 全局血量数组顺序为己方 1/2/3/4/7 后对方 1/2/3/4/7，不猜测未下发属性。
- RobotDynamicStatus 没有 robot_id，归属连接/静态身份，不以 UI 观察对象归属。
- MQTT 等待 ConnAck；失败清理监听；重复会话拒绝；broker 重启恢复订阅。
- 断线拒绝新的控制发送；发送失败不得降级成“本地成功”。
- 每个显示字段记录时间戳；未知、断线和过期时遮蔽。

官网核对和新增设备配置手册见 [官方基线与实机资源](COMPETITION_READINESS.md)。

## 协议依据

用户提供的 RoboMaster 2026 通信协议 V2.0.0（20260626）：

| 条目 | 印刷页码 |
|---|---|
| broker、客户端地址、UDP 参数 | 44 |
| GameStatus | 50–52 |
| GlobalUnitStatus | 52–53 |
| RobotStaticStatus / RobotDynamicStatus | 57–59 |
| RobotPosition | 60–61 |
| RadarInfoToClient 声明缺口 | 65–66 |
| 哨兵/空中支援状态、指令与回执 | 70–74 |

注：PDF 物理页码 = 印刷页码 + 1。
Schema 位于 src/protocol/protobuf/schema-draft/official-v2/rmuc_official_v2.proto。
雷达声明在 PDF 中不完整；RM26_Client 采用嵌套 message，
但本机订阅排除该消息，等待实际 wire 证据，不能把参考实现推断当成官方确认。

## 本机证据

- 独立手写 wire bytes 检查 GameStatus、显式零值、缺失字段及 SentryCtrlCommand。
- 阵营投影、五机器人数组、动态消息身份、坐标换算与异常包测试。
- Windows Tauri 真实收包、哨兵正负回执、丢回执超时、异常包后继续接收。
- broker 重启后重新订阅；停止遥测后过期遮蔽；显式断开清理。
- 复现环境和命令见根 README 与 scripts/ui/smoke-mqtt.cjs。

上述证据不覆盖真实硬件、键鼠控制、完整比赛指令、角色权限、雷达线格式、
地图实地标定及实际 1080p60 性能。
