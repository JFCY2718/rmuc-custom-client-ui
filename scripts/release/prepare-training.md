# 离线 RMUC 2027 MQTT 训练对端

整个目录可复制到另一台 Windows x64 电脑。使用自带的 `runtime/node.exe`，无需安装 Node、Python、依赖，无需网络或管理员权限。它生成合成的 2027 遥测及独立 HEVC 图传测试流，不代表真实设备验收。

如果上级目录提供 `一键联调.cmd`，直接从那里启动即可同时打开红方 3 号、本机图传和操作台。退出操作台会结束本次服务。其他机体可选择同级 `自选机体联调` 文件夹中的脚本，两个阵营各有五种身份。用同级 `打开控制页.url` 查看本机状态。下文是分步调试方式，与一键启动分开使用。

双击 `on.cmd`，保留窗口运行。默认 MQTT 为 `127.0.0.1:3333`；浏览器打开 `http://127.0.0.1:18080` 使用操作面板。客户端选择 2027、本机模拟器，默认红方 3 号，与面板保持一致。

双击 `off.cmd` 停止同一目录启动的实例；`status.cmd` 查询状态。运行窗口中按 Ctrl+C 也会停止。关闭启动窗口后子进程通过 IPC 断开退出；如果进程异常，可重新运行 `off.cmd`。重复启动同一目录会直接报错，不会接管或终止其他程序。端口冲突时旧服务不受影响。

PowerShell 中可运行：

```powershell
.\training.cmd on --port 18887 --web-port 18087 --team blue --robot 6
.\training.cmd status
.\training.cmd off
.\training.cmd on --help
.\training.cmd on --scenario lifecycle --speed 30 --duration 30
```

保留原模拟器参数：`--port`、`--web-port`、`--team red|blue`、`--robot 1|3|4|6|7`、`--scenario live|lifecycle`、`--speed`、`--ack success|reject|drop`、`--malformed-every`、`--pause-after`、`--duration`、`--byte-hz 0..50`、`--radar-slots 8|10`、`--probe-event`。未指定网页端口时启动器默认补入 18080。网页中可以改变血量、热量、弹量、经济、阶段，暂停或恢复遥测，切换回执和坏包。可直接选取低血量、高热量、阵亡和回执超时等快捷场景。面板只提交手动改动过的值。`paused` 仅暂停遥测，不退出进程；`off` 才会释放两个端口。

所有 TCP 服务仅监听 `127.0.0.1`。启动器的管理通道是与本目录路径绑定的 Windows named pipe，不开放额外 TCP 端口，不通过 PID 杀其他进程。

## 图传测试

客户端图传选择“本机模拟器”并启动接收，再双击 `video.cmd`。它使用自带 Node，以单调时钟按 60fps 循环发送默认合成样本，最多运行 3 分钟，Ctrl+C 随时退出。目的地固定 `127.0.0.1:3334`，无法改为外部地址。MQTT 的 `off.cmd` 不控制这个独立视频窗口。

```powershell
.\video.cmd --fps 30 --loops 20
.\video.cmd "D:\Samples\local-1080.hevc" --fps 60 --loops 100 --duration 120
.\video.cmd --help
```

支持位置参数或 `--file PATH`，文件必须是带 AUD 的 HEVC Annex B 码流，每个 AU 最多 5MiB、文件最多 64MiB。`--fps` 为 `(0,60]`、`--loops` 为 `1..10000`；`--duration` 为秒，0 表示不设时间上限。无外部 ffmpeg 或播放器运行依赖。不重采样或补帧；1080p60 性能测试需要原生 1080p60 样本，终端便携包默认使用 1920×1080、600 帧的独立三维循环样本。运动与模拟遥测无关。另有 `color-bars.cmd` 使用 320×180、12 帧的诊断彩条，需先停止原有发送器。调度落后时不会追赶突发发送。

`distribution-manifest.json` 记录 Node 版本、生产依赖版本、各文件 SHA-256 与字节数。Node 原始完整许可证在 `licenses/node-LICENSE.txt`，包含 Node 随附第三方声明；每个 npm 包的原始 LICENSE/NOTICE 保留于 `node_modules` 内对应目录。分发时必须保留这些文件。项目源码及协议文件的授权沿用原项目，第三方清单不替代项目自身授权。

开发者在项目根目录生成：

```powershell
node scripts/release/prepare-training.mjs
node scripts/release/prepare-training.mjs --video-fixture simulator/fixtures/arena27.hevc
node --test simulator/video-sender.test.mjs
node --test scripts/release/prepare-training.test.mjs
```

产物固定为 `.tmp/portable-training/`。重新生成会替换该生成目录。默认复制当前 Windows Node；可用 `--node PATH` 指定 Windows Node executable，用 `--node-license PATH` 提供该版本完整 LICENSE。首次构建缺少许可证时仅构建工具会从 Node 官方 GitHub 下载匹配版本许可证；成品运行不联网。已生成目录中的许可证会被复用。构建工具只收集本项目已有 aedes/protobufjs 的生产依赖，不安装依赖。

单独运行 `npm run package:training` 默认复制 320×180 无音频彩条。运行 `npm run package:terminal` 时默认使用项目自带的 `arena27.hevc`，也可用 `-- --video-fixture PATH` 改用本机其他样本。`distribution-manifest.json` 的 `videoFixture` 记录来源文件名、大小、AU 数和 SHA-256。
