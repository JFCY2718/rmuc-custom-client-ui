# RMUC 2027 自定义终端

[![CI](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml/badge.svg?branch=2027)](https://github.com/JFCY2718/rmuc-custom-client-ui/actions/workflows/ci.yml?query=branch%3A2027)　**[v2.0.0-rc.1 · Windows x64 预发布](https://github.com/JFCY2718/rmuc-custom-client-ui/releases/tag/v2.0.0-rc.1)**

**[下载完整便携包](https://github.com/JFCY2718/rmuc-custom-client-ui/releases/download/v2.0.0-rc.1/RMUC_CustomClient_2027-portable.zip)**　·　[独立 EXE](https://github.com/JFCY2718/rmuc-custom-client-ui/releases/download/v2.0.0-rc.1/RMUC_CustomClient_2027.exe)　·　[操作与验收资料](https://github.com/JFCY2718/rmuc-custom-client-ui/releases/download/v2.0.0-rc.1/RMUC_2027-Acceptance.zip)　·　[整局复盘](https://github.com/JFCY2718/rmuc-custom-client-ui/releases/download/v2.0.0-rc.1/RMUC_2027-Replay.zip)　·　[SHA-256 清单](https://github.com/JFCY2718/rmuc-custom-client-ui/releases/download/v2.0.0-rc.1/SHA256SUMS.txt)

> **首次使用**　解压便携包，在目录内运行 `校验文件.cmd`，再双击 `一键比赛演练.cmd`。GitHub 自动生成的源码压缩包不含 Windows 程序。首次联机请先阅读[实机验收步骤](docs/development/RMUC_2027.md#实机接入与验收)。本版仍待官方设备与机体验收。

面向 RMUC 2027 的 Windows x64 操作台。支持官方选手端有线接入、键鼠驾驶、比赛指令、图传和整局复盘。默认离线启动，实机控制必须手动选择并确认。2026 V2 兼容模式与原开发工作台继续保留。

![作战视图 · 图传未接入时以战术地图为主](docs/images/operator-2027.png)

## 直接使用

- **练习比赛操作**　完整解压便携包，双击 **`一键比赛演练.cmd`**。默认红方 03，切换身份请从 `自选机体比赛演练` 中启动。等待数据和图传就绪，点“控制接管 → 指令与键鼠 → 终端图传”，核对两项后确认。回到本机位作战画面按 **F8** 或点“启动键鼠”。**Esc** 归零并释放鼠标，**F10** 撤销全部授权。打开控制页可查看收帧、是否归零和断流次数。此模式只连本机，画面为独立视频样本。
- **看界面或练习**　双击 `RMUC_CustomClient_2027.exe`。默认进入七分钟离线演练，右上角可切换开局、争夺前哨、步兵复活和最后 31 秒。图传未接入时中间是战术地图，图传连上后自动换成实时画面，中断超过 3 秒退回地图。
- **在一台电脑上联调**　完整解压 `RMUC_CustomClient_2027-portable.zip`，可以先用 `校验文件.cmd` 检查复制结果。双击 **`一键联调.cmd`**。默认连接红方 3 号，自动启动本机 MQTT、1080p60 三维图传和桌面端。也可从 `自选机体联调` 双击任一阵营的 01、03、04、06、07 号。通过 `打开控制页.url` 调整数值或制造断流。关闭客户端自动停止本次训练，不改动原有的连接偏好。车辆画面为独立循环，运动与遥测没有对应关系。
- **回放**　初次体验可用“赛事复盘 → 导入记录”打开包内的 `示例/示例复盘.zip`，不要解开内层 ZIP。设置 → 视频图传，停止录像后选择“导出复盘包”。进入赛事复盘并用“导入记录”打开 ZIP。支持单独导出遥测 JSON 或视频，按事件跳转、校准偏移。未导出的记录和录像会在退出程序后丢失。
- **接实机**　先看[接线、上场和异常处置](docs/development/RMUC_2027.md#实机接入与验收)。在专用 RJ45 环境下先完成图传及只读核对，再切换到“2027 → 裁判系统（比赛控制）”。连接后仍只接收。键鼠来源须由操作手在官方选手端选定，使用“仅比赛指令”时可保留官方键鼠。**本机回环验证不等同于实机验收**，上场前还需用队伍的选手端、机体和图传完成核对单。旧版 `official_locked` 和只读入口均不发控制包。

日常使用需要 Windows x64、WebView2 Runtime。HEVC 播放和录像取决于系统解码及编码支持。启动终端无需 Node.js、Python、Rust 或联网。便携包自带运行训练对端所需的 Node。仓库中不存放构建出的 EXE 和 ZIP，开发者可按下文生成。

### 从接管到复盘

以下桌面版截图拍于改版之前，配色和布局以上图为准，操作步骤不变。

![比赛演练 · 终端图传与实时按键](docs/images/driving-2027.png)

| 核对身份与键鼠来源 | 开启比赛指令前核对参数 |
| --- | --- |
| ![接管核对](docs/images/takeover-2027.png) | ![指令核对](docs/images/submission-2027.png) |

<details>
<summary>展开查看图传、指挥机位和整局复盘截图</summary>

![本机图传演练](docs/images/loopback-2027.png)

![空中系统及指挥视图](docs/images/air-2027.png)

![整局文件回放](docs/images/replay-whole-2027.png)

</details>

[截图与操作说明](docs/development/RMUC_2027.md)中的演练使用合成数据与视频。查看交互式 HTML 请使用完整便携包内的 `使用指南.html` 和 `链路报告.html`。

[离线图解](docs/guide/terminal-2027.html) · [键鼠实测](docs/guide/link-report.html#drive) · [链路报告与诊断对比](docs/guide/link-report.html) · [现场核对单](docs/guide/link-report.html#check) · [A4 空白表](docs/guide/现场核对单.pdf) · [本机构建与验收报告](docs/release/RMUC_2027_validation.md) · [操作手册与现场核对表](docs/development/RMUC_2027.md)

## 实战信息与复盘

| 用途 | 操作 |
| --- | --- |
| 键鼠驾驶 | 01、03、04、06 支持手动启动，07 只开放指令。键鼠发送中，常用界面键按协议传给机体。先按 Esc 再用 C 打开比赛指令。重新获得焦点或重连均不自动接管 |
| 比赛指令 | 核对目标机位、参数及可能的花费后再确认。代理确认表示 MQTT 已收包。哨兵有执行结果回执，其余操作需对照实际状态 |
| 图传观察 | `Z` 专注，`R` 显隐准星，`F` 全屏。准星两侧显示本机热量和弹量，到告警值变黄。按机体设置准星、预览位置、告警阈值和自定义数据布局，可以导出画面方案供队员复用 |
| 地图与机体 | `V` 切换视图，数字键切换观察对象。翻转红蓝视角、标记坐标、查看机体及比赛详情。标定可导入导出，导入后重新拟合，验证后再启用 |
| 联调 | `C` 打开指令面板。2027 终端覆盖 23 个下行、9 个上行主题。模拟器可注入中断、拒绝、丢回执及畸形消息 |
| 诊断 | 预检本机地址、端口、HEVC 和录制支持。点击底部链路状态，查看各主题最后一包、实测频率、异常计数并导出摘要。`E` 查看、筛选和导出事件 |
| 复盘 | 从本次或历史会话、外部 JSON 或 ZIP 载入，支持本地视频对照、0.25–4 倍速、事件定位、四项数据趋势和 CSV 导出。复盘前断开通信 |

![战术地图 · 红方视角](docs/images/map-2027.png)

![赛事复盘 · 内置演练](docs/images/review-2027.png)

从源码打包新界面、跑桌面测试和实机核对的顺序见 [Windows 接手说明](docs/development/WINDOWS_HANDOFF.md)。界面标准见[美术风格体系](docs/美术风格体系.md)，战场和机体图的重出方法见[素材渲染](scripts/art/README.md)。

## 构建和验证

Windows 开发环境建议使用 Node.js 24、npm、Rust stable MSVC、Visual Studio C++ 桌面开发工具和 Windows SDK。详见 [Tauri 环境准备](https://v2.tauri.app/start/prerequisites/)。先在项目目录执行 `npm ci`。运行客户端前，关闭占用同一个数据目录或 UDP 端口的实例。

```powershell
npm run dev                 # 浏览器预览，无原生收发
npm run tauri:dev           # 桌面版
npm run simulator:2027:panel
npm run simulator:panel     # 旧版 2026，独立运行
```

双击 `rebuild.cmd` 生成根目录新客户端。脚本优先使用指定的 `CARGO_TARGET_DIR`，旧版 2026 EXE 不会被覆盖。执行 `npm run package:terminal` 打包当前 EXE、离线训练工具和说明，默认使用[原生 1080p60 三维样本](scripts/video/arena/README.md)。可追加 `-- --video-fixture 路径` 指定带 AUD 的 HEVC Annex B 流。

```powershell
npm run lint
npm run format:check
npm test
npm run simulator:test
npm run verify:all
npm run build
npm run test:operator
cargo test --manifest-path src-tauri/Cargo.toml
npm run test:licenses
npm run test:launcher
npm run test:training
npm run package:terminal
$env:RMUC_1080_FILE = (Resolve-Path simulator/fixtures/arena27.hevc).Path
npm run test:desktop
npm run test:panel
npm run test:archive
npm run test:guide
npm run test:examples
npm run test:control
npm run test:cockpit
npm run test:host-keys
npm run test:lifecycle
npm run test:reports
$env:SOAK_RELEASE = '1'
$env:SOAK_FULL_RECORDING = '1'
npm run test:soak
npm run test:driving
```

桌面测试使用独立的 WebView2 测试目录，要求已构建的 Windows EXE、HEVC 支持和可用的回环端口，需按顺序执行。解压高清便携包后可分别运行 `npm run test:quick-start` 和 `npm run test:rehearsal`，默认查找根目录的 `RMUC_CustomClient_2027-portable`。长测使用 `.tmp/portable-training` 下的训练对端，默认 420 秒，分辨率由该目录中的样本决定。完整参数与复现实验见[验证说明](docs/development/RMUC_2027.md#复现实验)。

`SOAK_RELEASE=1` 会校验 1080p60 的本机性能目标。`SOAK_FULL_RECORDING=1` 在整个采样期间录像，导出 ZIP 后再从磁盘载入，跳至末段并实际解码播放。整段录像模式支持 30 至 540 秒。建议在运行前留出至少 1 GiB 的本机临时空间。报告默认写入 `.tmp/soak-2027.json`，录像在 `.tmp/soak-video-*/` 中。取消整段录像变量可改测录制中间 20% 的标准流程。

维护者更新随包实测图表时，用默认样本完成 420 秒的整段录像，确认导出、读回和解码，再执行 `node scripts/release/verify-soak-report.mjs --refresh .tmp/soak-2027.json`。该命令将核对样本、根目录 EXE 和性能指标，写入 `docs/release/RMUC_2027_soak.json` 及离线图表。重新运行 `npm run test:guide` 和 `npm run package:terminal`，另行记录新产物的摘要。普通演练无需刷新图表。如果改了电子核对单的打印布局，在源码根目录运行 `node scripts/ui/smoke-link-report.cjs --refresh-sheet`，检查生成的 A4 PDF 再打包。

键鼠长测默认保存到 `.tmp/soak-driving.json`。发布包使用两次独立测量，同一 EXE 和视频均应通过 420 秒测试。用 `node scripts/release/verify-driving-report.mjs --refresh .tmp/soak-driving.json` 校验原始诊断并刷新键鼠页面。脚本拒绝短测、缺少整段录像、版本或计数不匹配的报告。

## 复核交付版本

从预发布页下载的 `RMUC_2027-Replay.zip` 请先在本地命名为 `RMUC_2027_整局联调复盘.zip`。当前工作目录有 EXE、便携 ZIP、已解压目录及独立的整局复盘 ZIP 时，运行 `npm run verify:match`。它会将这些文件和图表与[版本记录](docs/release/RMUC_2027_match.json)逐项对照，校验失败时请先检查是否混用了不同构建。未下载二进制文件的源码副本可用 `npm run verify:all` 检查记录内部的一致性。校验只在本机读取文件，无需连接裁判系统。

重新发布时，两份 420 秒报告、整局复盘和原速阶段记录使用同一版 EXE 和同一训练样本。完成两次长测后先更新图表，运行 `npm run test:guide` 和 `npm run package:terminal`，在新的空目录解压核对。请保留旧版和个人文件。将已核对的便携目录和整局复盘放在根目录对应位置，使用 `npm run test:match-file` 验证整局复盘。用 `node scripts/ui/inspect-benchmark.cjs` 逐帧检查后，将输出的 JSON 保存为 UTF-8 编码的 `docs/release/RMUC_2027_inspection.json`。[复现实验](docs/development/RMUC_2027.md#复现实验)中有文件路径和 FFmpeg 的设置方法。

```powershell
$env:RMUC_PORTABLE = (Resolve-Path .\RMUC_CustomClient_2027-portable).Path
$env:RMUC_EXE = Join-Path $env:RMUC_PORTABLE 'RMUC_CustomClient_2027.exe'
$env:RMUC_TRAINING = Join-Path $env:RMUC_PORTABLE 'training'
$env:RMUC_LIFECYCLE_SPEED = '1'
npm run test:lifecycle
node scripts/release/verify-match-release.mjs --refresh .tmp/lifecycle-2027-1x.json
npm run test:reports
npm run verify:match
```

默认的五倍速阶段演练仅供快速回归。刷新交付记录时会拒绝加速结果、缺少阶段、接管前发帧、异常中断、未归零、回执缺失或报告版本不一致的情况。本机记录不能代替[现场核对](docs/guide/link-report.html#check)。

## 赛季和设计依据

2026-12-31 核对了[RMUC 2027 规则及参赛资料](https://bbs.robomaster.com/wiki/20204847/1969149)和[高校系列赛通信协议](https://bbs.robomaster.com/wiki/20204847/1969151)。依据通信协议 V1.0.0、比赛规则 V1.1.0、制作规范 V1.1.0 和参赛手册 V1.1.0。原件链接、日期、长度与 SHA-256 见[资料清单](docs/reference/official-resources-2027.json)。协议 2.2.19 的雷达声明缺少字段号，中英文位置表分别列出 8 和 10 组。默认按中文表，仅在对端明确使用另一顺序时手动切换。当前互操作假设和方向表详见 [2027 模拟器说明](simulator/README-2027.md)。地图按规则图重绘，必须用实测点校准。

参考 [复旦大学星云 EGA 的 RM26_Client](https://github.com/ClearWei/RM26_Client) 的图传与战术视图组织、[Dreamer-DataServer](https://github.com/ranqi66181/Dreamer-DataServer) 的独立数据对端，以及 [RM2027 自定义终端通信接口讨论](https://bbs.robomaster.com/article/1972652?source=1)。赛季字段以官方资料为准。图像与字体说明见[素材声明](src/assets/season27/NOTICE.md)。

用 [Dreamer-DataServer 的 rm2027.proto](https://github.com/ranqi66181/Dreamer-DataServer/blob/main/proto/rm2027.proto) 做独立协议核对时，先把文件保存在项目外或 `.tmp`。在 PowerShell 中设置 `$env:RMUC_PEER_PROTO = (Resolve-Path .tmp/rm2027.proto).Path`，再运行 `npm run protocol:peer -- --reporter=verbose --silent=false`。命令会打印文件指纹，比较 33 个消息的字段定义，并对 32 个主题双向测试缺省、显式零值和边界值。未指定文件时只测试从本仓库定义派生的雷达整数数组变体。该检查不连接对方服务。

另有[七个社区协议的双向核对与实发包验证](docs/reference/RMUC_2027_community.md)。设置同一环境变量后运行 `npm run protocol:uplinks`，可单独检查九项上行的字段值和显式零值。仓库保留 35 份合成联调样本，支持用 Python Protobuf 独立复查。

[2026 版说明存档](docs/development/README_2026.md) · [原裁判系统连接记录](docs/development/REFEREE_CONNECTION_GUIDE.md) · [单机软件准备记录](docs/development/SINGLE_PC_SETUP.md) · [原团队交接指南](docs/team/TEAM_HANDOFF_GUIDE.md)
