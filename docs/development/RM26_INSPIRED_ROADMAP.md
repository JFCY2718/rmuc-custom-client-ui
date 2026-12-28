# 借鉴 RM26_Client 的后续开发路线

日期：2026-09-21。保留当前 React / TypeScript / Tauri 工程，借鉴 RM26_Client 的职责划分与操作流程，按队伍实际需求逐步实现。

参考：[项目说明](https://github.com/ClearWei/RM26_Client)、[架构与数据流](https://github.com/ClearWei/RM26_Client/blob/main/docs/architecture/overview.md)、[配置与双路视频](https://github.com/ClearWei/RM26_Client/blob/main/docs/getting-started/configuration.md)。参考仓库的 main 会变化；未来若直接移植代码，应记录被移植提交与许可证，而非把它视为官方协议。

## 结构对应

| 借鉴的职责 | 本项目落点 | 修改原则 |
|---|---|---|
| NetworkManager：传输与协议路由 | src-tauri/src/mqtt_runtime.rs、src/lib/tauri/runtime.ts、V2 codec | 复用当前链路；规则以已核对协议和真实抓包为准 |
| GameData：统一状态 | src/state/live/liveTelemetry.ts、src/state/game/gameState.ts | 保留机器人身份、字段更新时间与未知值语义 |
| 角色化操作面板 | src/pages/OperatorStation | 在现有操作台增量增加角色面板；观察身份与控制身份分开 |
| 分层事件提醒 | src/ui/operatorHud、OperatorStation 事件区 | 复用优先级排序；声音需显式开关、去重、冷却和恢复规则 |
| 多路视频 | src/platform/tauri/video、src-tauri/src/udp_video_runtime.rs | 沿用有界队列和独立会话；先获取第二路数据契约再扩展 |
| 独立可控模拟器 | simulator/ | 通过 MQTT/Protobuf 输入，避免在客户端界面直接伪造状态 |

不按 Qt 文件名重建平行架构。模拟器与客户端可以共享协议定义，但协议正确性仍需要独立字节样本和真实设备证据，不能只靠两端使用同一 schema 相互证明。

## 分阶段交付

| 阶段 | 交付内容 | 验收条件 / 依赖 |
|---|---|---|
| 1：无设备联调 | 本机网页控制台：遥测调整、阶段切换、停流恢复、回执及异常包注入 | 控制台改动通过真实本机 MQTT 到达客户端；非法输入拒绝；原 CLI 保持可用 |
| 2：角色与提醒 | 优先实现步兵自瞄与射击状态面板、事件提醒与声音设置 | 操作手确认信息优先级；过期数据不触发有效状态提示，不反复播报相同事件 |
| 3：角色控制闭环 | 一个角色的键鼠/自定义控制和必要比赛指令 | 电控提供字节契约；验证失焦、松键、断线、权限、限频、拒绝与迟到回执后再开放实机发送 |
| 4：地图与多源视频 | 雷达投影、现场标定、按需接入第二路相机 | 实际雷达 payload、标定点和第二路视频格式/带宽证据齐备；不能直接假设所有 CustomByteBlock 都是视频 |
| 5：比赛验收 | 最终电脑上的性能、故障恢复、长时间运行、操作手彩排和版本冻结 | 记录延迟与恢复时间，完成角色主要流程；备份可回滚版本 |

已确认角色优先级：步兵，首先服务自瞄与射击状态。下一阶段先确认电控能上报哪些数据（例如锁定状态、目标距离、允许开火及禁止原因），再决定字段与面板，未提供的数据明确显示未知，不伪造机器人能力。

本轮已实现阶段 1，并完成真实本机 MQTT 到桌面 EXE 的端到端检查。后续阶段是开发顺序，不代表已经完成，也不自动解除裁判系统只读限制。视频发送仍使用现有 video_sender.py；阶段 1 不包括第二路视频和图传故障注入。

## 队伍需要提供什么

- 第一优先角色、操作手必须看到的信息及键位表。
- 自瞄、机构、故障等队内数据的字段、单位、收发频率和真实样本。
- 单机器人裁判系统/图传链路及目标比赛电脑，用于验证真实协议和性能。

第一阶段使用方式见 [模拟器说明](../../simulator/README.md)。实机只读连接见 [连接指南](REFEREE_CONNECTION_GUIDE.md)。
