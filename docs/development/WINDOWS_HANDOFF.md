# Windows 接手说明

写给在 Windows 上打包、验收新界面的人。界面和逻辑已经在浏览器里测过，还缺三件只有 Windows 能做的事：打包 EXE、跑桌面测试、接官方设备核对。按顺序做，前一步没过就先别往下走。

预发布页 `v2.0.0-rc.1` 里的 EXE 是改版前的旧界面，不要拿它验收新界面。

## 1. 准备电脑

- Windows x64，带 WebView2 Runtime（Windows 11 自带）。
- Node.js 24、Rust stable（MSVC 工具链）、Visual Studio 的「使用 C++ 的桌面开发」和 Windows SDK，见 [Tauri 环境准备](https://v2.tauri.app/start/prerequisites/)。
- 系统能解码 HEVC。打开客户端后在「设置 → 链路诊断 → 运行预检」里可以看到结果。

## 2. 取代码、打包

```powershell
git clone https://github.com/JFCY2718/rmuc-custom-client-ui.git
cd rmuc-custom-client-ui
git switch feat/broadcast-ui
npm ci
.\rebuild.cmd
```

分支已经合并进 `main` 的话，省去 `git switch` 那一行。`rebuild.cmd` 完成后在根目录生成 `RMUC_CustomClient_2027.exe`，第一次编译 Rust 较慢，之后只编改动的部分。

双击 EXE 先看一眼：默认进入离线演练，中间是战场俯视图，顶上一行比分和倒计时，底下一行本机读数。

## 3. 跑测试

先跑不需要桌面的：

```powershell
npm run lint
npm test
npm run verify:all
npm run test:operator
cargo test --manifest-path src-tauri/Cargo.toml
```

再打包训练工具，跑桌面测试。桌面测试共用端口，要一个一个跑，跑的时候别动鼠标键盘：

```powershell
npm run package:terminal
$env:RMUC_1080_FILE = (Resolve-Path simulator/fixtures/arena27.hevc).Path
npm run test:cockpit
npm run test:desktop
npm run test:control
npm run test:archive
npm run test:examples
npm run test:host-keys
npm run test:lifecycle
```

`test:cockpit` 放在最前面，它检查四种窗口和专注模式下读数有没有互相遮挡，和这次改版关系最大。界面改版时同步改过 `smoke-2027.cjs`、`smoke-subscriptions.cjs`、`smoke-cockpit.cjs` 里的几个元素名，但没有在 Windows 上跑过。报「找不到某个元素」时，先对照 `src/pages/OperatorStation/` 里现在的类名，多半是脚本要改，不是界面坏了。

最后跑两份七分钟长测，看整局会不会卡：

```powershell
$env:SOAK_RELEASE = '1'
$env:SOAK_FULL_RECORDING = '1'
npm run test:soak
npm run test:driving
```

改版前同一项测试的绘制 P99 是 13.7 毫秒，最长一次 188 毫秒。新版把遥测引起的重画合并到每秒约 20 次，结果应当持平或更好；变差了就先查这里（`src/state/live/pacedStore.ts`）。

## 4. 不接设备，自己走一遍

用 `RMUC_CustomClient_2027-portable` 里的 `一键比赛演练.cmd`，对端和图传都在本机。

| 看什么 | 应当怎样 |
| --- | --- |
| 图传连上 | 中间由地图换成实时画面，地图缩到右上；断流超过 3 秒换回地图 |
| 准星两侧 | 左边热量、右边弹量，和底栏的数一致；到告警值整块变黄。嫌挡视线就在「设置 → 画面与准星」里关掉 |
| 接管 | 底栏「控制接管 → 指令与键鼠 → 终端图传」，核对两项后确认；右上角显示「演练 · 接管」，底栏右侧出现「已接管」和「启动键鼠」 |
| F8 | 开始发送键鼠，画面右上角出现身份、频率和退出键，底栏右侧的按键跟着手亮 |
| Esc | 归零、放开鼠标，仍保持接管 |
| F10 | 立刻撤销全部接管，任何时候都有效 |
| 切到别的窗口 | 自动撤销接管 |
| Z | 只留画面、倒计时、读数和告警，再按一次退出 |
| 事件时间 | 右栏事件写的是比赛剩余时间，和倒计时对得上 |

`一键联调.cmd` 的控制页可以改血量、热量、弹量，制造断流和畸形消息，用来看告警。

## 5. 接官方设备

步骤和安全要求见[实机接入与验收](RMUC_2027.md#实机接入与验收)。下面几件在本机演练里测不出来，要重点看：

1. **图传重连。** 论坛上有队伍反映，官方选手端只在第一次连接时发一次视频参数集。先开本终端、再登录官方选手端；连上后先点一次「重新接收」，画面应当自己回来（参数集留在内存里）。再把本终端关掉重开，这时内存已清空，画面可能要等官方选手端重新登录才有，把现象和耗时记下来。
2. **数对不对。** 对照官方选手端看血量、热量及上限、允许发弹量、前哨站、控制度、剩余时间、机体编号。
3. **位置对不对。** 地图是按规则图画的示意图，没有实地标定。拿几个已知点核对，差得多就在「设置 → 地图标定」里取点。
4. **雷达排列。** 协议中英文版写法不一致，默认按中文版 8 组。位置对不上时换成 10 组再试。
5. **停得住。** 在有人能断电的条件下，分别试 F10、拔网线、关窗口、切走窗口，确认机器人真的停。
6. **图传中断多久。** 键鼠要求画面在 350 ms 内更新过，超过就自动解除接管。跑一整局，数一数因图传卡顿掉了几次接管；次数多就先查网络，再讨论要不要放宽。
7. **丢包。** 图传 UDP 接收缓冲用的是 Windows 默认大小。码率高的画面里要是反复出现等关键帧，看 `链路报告` 的丢包数，考虑在 `src-tauri/src/udp_video_runtime.rs` 里加大缓冲。
8. **键鼠断开。** 键鼠指令 120 ms 没得到确认，会断开整条连接来保证归零。留意平时会不会误触发。
9. **比赛电脑和显示器。** 在真正要用的那台上看一整局，留意发热、掉帧、字够不够大。

用随包的 `链路报告.html → 现场核对` 记录结果。

## 6. 重拍说明里的截图

README 和使用指南里有几张桌面截图还是旧界面。跑完上面的测试，多数新图已经在 `.tmp` 里，挑一张清楚的换进 `docs/images/`，文件名不变，尺寸保持 1920 × 1080：

| 要换的图 | 从哪里来 |
| --- | --- |
| `driving-2027.png` | `test:cockpit` 的 `.tmp/cockpit-live-1920.png` |
| `takeover-2027.png` | `test:cockpit` 的 `.tmp/cockpit-arm-1920.png` |
| `submission-2027.png` | `test:control` 的 `.tmp/control-command.png` |
| `loopback-2027.png` | `一键联调.cmd` 启动后手动截 |
| `air-2027.png` | `自选机体联调` 的 06 号启动后手动截 |
| `connection-2027.png` | 设置 → 数据连接，选「裁判系统（比赛控制）」，不用真的连接 |
| `replay-file-2027.png`、`replay-whole-2027.png` | 赛事复盘里导入 `test:soak` 导出的 ZIP，截开头和结尾 |

`operator`、`map`、`review`、`display` 四张由 `npm run docs:operator` 自动重拍。换完图运行 `npm run test:guide`。

## 出问题时先看哪里

| 现象 | 去哪看 |
| --- | --- |
| 读数、名单、比分的位置或样式 | `src/pages/OperatorStation/operatorStation.css` 开头的尺寸变量，窄窗口看 `responsive.css` |
| 准星旁的数字 | `Sight.tsx` 的 `AimReadout` |
| 告警什么时候变黄 | `stationModel.ts` 的 `unitAlerts`，阈值在「画面与准星」里调 |
| 收到数据但界面更新慢 | `src/state/live/pacedStore.ts` |
| 阵地范围、地名 | `TacticalMap.tsx` 开头的 `HOLDINGS`、`PLACES` |
| 换战场图、机体图 | [素材渲染](../../scripts/art/README.md) |

界面改动照[美术风格体系](../美术风格体系.md)做。
