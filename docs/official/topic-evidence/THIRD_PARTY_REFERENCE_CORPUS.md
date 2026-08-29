# Third-Party Reference Corpus (UNOFFICIAL)

> 本文档收录的内容全部来自**非官方**、第三方开源仓库，不是 DJI/RoboMaster 组委会发布的材料。
> 任何条目在写入 `OFFICIAL_TOPIC_EVIDENCE_REGISTER.md` 时，Evidence Type 最多标注为
> `INFERRED_FROM_MESSAGE_NAME`（该表已有此分类，本身标注"不可靠"），**不得**标注
> `OFFICIAL_TOPIC_TABLE` / `OFFICIAL_CODE_SAMPLE` / `OFFICIAL_PDF_TEXT`，
> Evidence Status **不得**设为 `CONFIRMED`。

## 背景

2026-08 检索确认：DJI/RoboMaster 组委会**不**以独立仓库或文件形式发布机器可读的 `.proto`
定义或 MQTT topic 字符串表。协议内容只以 PDF 手册形式发布（`bbs.robomaster.com` /
`bbs-web-static.robomaster.com`），本仓库已存有 V1.3.1 版本
（`docs/official/assets/pdfs/RM2026_Communication_Protocol_V1.3.1.pdf`）。

官方版本历史（网络检索到的最新公开版本为 V1.3.0，20260327；本仓库存有 V1.3.1，
可能是未被搜索引擎索引的后续小版本）：V1.0.0 → V1.1.0（新增自定义客户端协议）→
V1.2.0 → V1.3.0（修改了 CustomControl / RadarInfoToClient / AirSupportCommand /
MapClickInfoNotify / RuneStatusSync / Event / RobotPosition / SentryCtrlCommand /
SentryCtrlResult / TechCoreMotionStateSync 等消息）。

## 找到的第三方仓库

| 仓库 | 说明 | 与本项目的相关性 |
|------|------|------------------|
| [JNU-SHARK/SharkDataSever](https://github.com/JNU-SHARK/SharkDataSever) | 面向 **RoboMaster 2026 自定义客户端** 的 MQTT/UDP 模拟服务器，含 `proto/messages.proto`（协议版本 **V1.0.0，20251127**）与 `docs/Protocol.md`。MQTT 端口 3333，UDP 视频端口 **3334**（与本项目 UDP 图传假设的端口一致）。 | **高**——目标协议与本项目完全一致（自定义客户端 MQTT/UDP），但版本落后本项目目标版本（V1.3.1）三个小版本，多条消息在此期间被官方修改过，字段不能直接照抄。 |
| [Salfa-04/rm-proto](https://github.com/Salfa-04/rm-proto) | Rust no_std 实现，覆盖**裁判系统串口协议**与视觉链路协议。 | 低——是机器人本体的裁判系统串口协议（0x 命令码那套），不是自定义客户端 MQTT 协议，两者是不同的协议层。 |
| [XDU-IRobot/rm_referee_ros2](https://github.com/XDU-IRobot/rm_referee_ros2) | 裁判系统 ROS2 工具包。 | 低——同上，串口裁判系统协议，非自定义客户端协议；仓库无版本 tag，无法按版本对齐。 |

## SharkDataSever 的核心断言：MQTT topic = Protobuf message 名

`docs/Protocol.md` 原文（V1.0.0）：

> **注意**：MQTT 的 Topic 名称即为 Protobuf 的 Message 名称。

这与本仓库 `OFFICIAL_TOPIC_EVIDENCE_REGISTER.md` 已经列出的
`INFERRED_FROM_MESSAGE_NAME`（"从 message name 推导（不可靠）"）假设**完全一致**——
第三方独立复现了同一个猜测，但这仍然是**猜测的独立佐证**，不是官方确认。是否属实
只有对照真正的 V1.3.1 PDF 原文（尤其是 Appendix III 的自定义客户端示例代码，官方
V1.3.0 changelog 提到该附录含"sample communication code"，很可能包含真实 topic
字符串）才能确认。

## 版本错位的具体证据

对照本仓库 `OFFICIAL_TOPIC_EVIDENCE_REGISTER.md` 标注的 V1.3.1 PDF 章节号与
SharkDataSever V1.0.0 proto 的章节号，两者**不对齐**（例如 GameStatus 在
V1.3.1 侧标注为 2.2.3，在 V1.0.0 proto 里是 2.2.2；RadarInfoToClient 在 V1.3.1
侧是 2.2.19，V1.0.0 里对应的 `RaderInfoToClient`——注意拼写也不同——是 2.2.17）。
这说明 V1.0.0 到 V1.3.1 之间新增/重排了消息，**逐条按位置对应是错的**，必须按
消息名 + 字段语义手动核对，不能假设章节号或字段顺序不变。

命名差异例证：SharkDataSever（V1.0.0）用 `GuardCtrlCommand` / `GuardCtrlResult` /
`SentinelStatusSync`；本项目当前用 `SentryCtrlCommand` / `SentryCtrlResult` /
`SentryStatusSync`（对应官方 V1.3.0 changelog 里提到被修改的
"SentryCtrlCommand, SentryCtrlResult"）。这很可能是同一功能（哨兵/Guard 控制）
在版本迭代中的改名，但**没有官方文本确认改名前后字段是否一致**，不能假设。

## 建议的下一步（需要人工，不是我能自动做的）

1. 找一台能跑 `pdftoppm`（poppler-utils）或其他 PDF 阅读工具的机器，打开本仓库已有的
   `docs/official/assets/pdfs/RM2026_Communication_Protocol_V1.3.1.pdf`，重点看
   **Appendix III（自定义客户端示例代码）**——如果里面有真实 topic 字符串或
   MQTT client 连接示例代码，这是目前最有希望把某条 topic 从 `UNKNOWN` 升级到
   `CONFIRMED` 的路径。
2. 拿到 Appendix III 内容后，逐条对照 `OFFICIAL_TOPIC_EVIDENCE_REGISTER.md`，
   只有见到明确的官方 topic 字符串才可以把该行 Evidence Type 改成
   `OFFICIAL_CODE_SAMPLE` 或 `OFFICIAL_PDF_TEXT`，Evidence Status 改成 `CONFIRMED`。
3. 用 V1.3.1 PDF 正文逐条核对 SharkDataSever 的字段定义，尤其是官方 changelog
   点名修改过的那几个消息（CustomControl / RadarInfoToClient / AirSupportCommand /
   MapClickInfoNotify / RuneStatusSync / Event / RobotPosition / SentryCtrlCommand /
   SentryCtrlResult / TechCoreMotionStateSync）——这些字段大概率跟 V1.0.0 proto
   不一样，其余未被 changelog 点名的消息（如 RobotDynamicStatus、RobotPosition
   之外的大部分）跨版本改动概率较低，可以作为起点重点核对。
