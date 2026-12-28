# 本机协议模拟器与网页联调控制台

> 下文介绍 2026 V2 调试环境。新版终端默认选择 2027 赛季，请先读 [RMUC 2027 本机联调](README-2027.md)。

没有比赛网络、没有机器人，也可以测试客户端收包、显示、回执和故障处理。
本工具产生合成数据，不代表真实裁判设备验收通过。

## 推荐：网页控制台

在项目根目录运行：

```powershell
npm run simulator:panel
```

它同时启动本机 MQTT broker（127.0.0.1:1883）和网页控制台。
浏览器打开 http://127.0.0.1:18080，然后打开桌面客户端：

1. 设置 → 数据来源 → 本机模拟器。
2. 端口 1883、红方、英雄，与控制台显示的身份一致。
3. 点击“连接本机 MQTT”，等待“MQTT 已连接”且收包增加。
4. 在网页修改血量、热量、弹量、经济或比赛阶段，应用后观察客户端。
5. 暂停遥测，等待客户端过期数值显示 —；恢复后应重新出现。
6. 切换回执成功/拒绝/丢失，在客户端“指令联调”发送哨兵指令，检查结果。

修改的是协议对端的数据，不是在客户端里直接改界面。裁判系统只读模式不能连接此模拟器。
身份在启动时选择；本轮不在运行中切换机器人，避免混合两台机器人的遥测。

```powershell
npm run simulator:panel -- --port 1884 --team blue --robot 7
```

此时客户端选端口 1884、蓝方、哨兵。网页仍使用 18080。需要改变网页端口时：

```powershell
npm run simulator -- --web-port 18081
```

使用“恢复默认”重置控制值；保留进程启动时的机器人和阵营。具体故障参数与恢复行为以控制台显示为准。
按 Ctrl+C 停止模拟器。更换场景/身份前先在客户端断开，再停止旧模拟器。
端口被占用时先关闭旧实例或显式换端口，不要同时运行两个默认 broker。

## 原有命令行场景

```powershell
npm run simulator
npm run simulator -- --ack reject
npm run simulator -- --ack drop
npm run simulator -- --malformed-every 10
npm run simulator -- --pause-after 3
npm run simulator -- --help
```

以上命令每次只运行一个。未提供 --web-port 时不会启动网页服务。
模拟器已经自带 broker，不需要另装 Mosquitto、Docker 或 paho-mqtt。

## 视频独立测试

客户端图传来源选“本机模拟器”，点击“连接本地图传”，另开终端运行：

```powershell
py -3 simulator/video_sender.py --loops 100
```

默认发送 320×180 的 HEVC 合成彩条。网页暂停遥测不会停止这个独立视频进程。
此样本验证收包和解码，不是 1080p60 性能验收。详情见 [视频运行时](../docs/development/VIDEO_RUNTIME.md)。

## 开发检查

```powershell
npm run simulator:test
```

CI 同时执行模拟器控制台测试和现有 Python 图传分片测试。
历史 simulator.py 使用简化消息和随机视频字节，不用于当前 V2 Protobuf/HEVC 验收。
本轮借鉴方向及后续阶段见 [开发路线](../docs/development/RM26_INSPIRED_ROADMAP.md)。

桌面端到端检查脚本为 `scripts/ui/smoke-simulator-panel.cjs`。它使用独立 MQTT 18885、HTTP 18081，并通过 `CLIENT_CDP_URL`（默认 http://127.0.0.1:9225）连接隔离的 Tauri 测试实例。需要已有 Playwright/Edge；不要将脚本指向正在连接真实设备的客户端。脚本会清理自身启动的模拟器。

2026-09-21 本机验证：5 项 Node 测试通过；网页修改步兵遥测经真实 MQTT/V2 进入现有 Windows EXE，阶段切换、停流过期/恢复、拒绝/超时、坏包、恢复默认及窄屏布局检查通过。本轮没有真实设备验收。
