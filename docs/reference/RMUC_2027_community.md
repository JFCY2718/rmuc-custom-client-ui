# 2027 上行指令的独立协议核对

2026-12-28 · [RC1 验收](../release/RMUC_2027_validation.md) · 本文样本取自此前的 Windows 本机联调构建，EXE 摘要见样本文件 · [官方通信协议](https://bbs.robomaster.com/wiki/20204847/1969151) V1.0.0

**五份独立定义保留了全部上行字段及显式零值。** 另外两份的部分类别使用隐式默认值。选择机体状态、发送取消或松键时，零值可能是操作本身。接收方要能分辨“明确设为零”和“本条没有这个字段”。例如飞镖关门的 `open=false` 在本客户端的消息体是 `10 00`，归零键鼠帧是 `08 00 10 00 18 00 20 00 28 00 30 00 38 00`。使用隐式默认值的接收端仍可读出 false 和 0，重新编码却可能得到空消息。

终端按官方字段号发送，键鼠首尾帧都写出七个字段。机体身份、所属阶段等必要数据缺失时，客户端不会以默认零值代替实机证据。使用第三方模拟器时，尤其要确认 `RobotStaticStatus.field_state=0` 确实出现在报文中。

## 两种核对方法

1. 用客户端的 TypeScript 编解码器与另一份 .proto 互相读写。逐主题核对字段编号、基础类型、重复性、位移正负、16 个按键位、三键鼠标的 8 种组合、全键同时按下、空字段、字节串及数值边界。下表“值”与“零值”两列分别检查数值和显式字段存在性。上行指令模拟值包含超出比赛范围的序列化测试值，仅在内存中使用。
2. 让便携包 EXE 运行实际 WebView2 控制回归，由独立本机 MQTT 测试对端保留收到的合成测试消息体。用 libprotoc 35.1 将每份定义分别编译到独立描述符池，再用 Python protobuf 7.37.1 逐字段对照和确定性重编码。实际收到 453 个 QoS 1 包，其中 439 帧键鼠、14 条其他指令。139 帧七个键鼠字段全部为零。另将 35 份有代表性的输入按类别去重整理，留作[独立回归样本](../../scripts/protocol/fixtures/season27-uplink-packets.json)。样本不含用户输入、发送时间或场上日志。

表中“解析”表示 Python 能按给定定义还原每个已声明字段的数值。“原样”表示再次序列化得到的字节与该次发送完全一致。“样本原样”使用独立的 35 包样本集。Protobuf 的不同序列化顺序也可能形成语义相同的字节串，本次出现的重编码差异均涉及显式零值。

| 定义来源与固定版本 | 值 | 零值 | 解析 | 原样 | 样本原样 | 观察 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [Alliance-Algorithm/Alliance-Terminal](https://github.com/Alliance-Algorithm/Alliance-Terminal/blob/c10e29105ff6d73a553ca57d1e8bd540320c7328/proto/rm/terminal.proto) | 9/9 | 9/9 | 453/453 | 453/453 | 35/35 | 地图指令第 3、6 号字段改名 |
| [SZURPVision/RMCP](https://github.com/SZURPVision/RMCP/blob/b0755e82f9a62bea52878a12551359584e6416c0/rmcp/rmu2027.proto) | 9/9 | 9/9 | 453/453 | 453/453 | 35/35 | 上行全部通过 |
| [ranqi66181/Dreamer-DataServer](https://github.com/ranqi66181/Dreamer-DataServer/blob/39ebbb5d25dbd9d133e7cf1f5c1393f539369278/proto/rm2027.proto) | 9/9 | 9/9 | 453/453 | 453/453 | 35/35 | 雷达下行使用整数数组 |
| [afterrain2006/BNGUClient](https://github.com/afterrain2006/BNGUClient/blob/416f6c3bd3d4dbb81a48861edcc2228d61c214b6/rules/rm2027/proto/messages.proto) | 9/9 | 0/9 | 453/453 | 10/453 | 8/35 | 标量采用隐式默认值 |
| [Origin-Algorithm-2027/OriginClientProtocolSimulator](https://github.com/Origin-Algorithm-2027/OriginClientProtocolSimulator/blob/193d5adfda31ea27259fc970d8ff423d3f8fcb9d/proto/messages.proto) | 9/9 | 9/9 | 453/453 | 453/453 | 35/35 | 全局单位下行缺 15、16 号字段 |
| [Xi-G-Wei/Rm_Client-27](https://github.com/Xi-G-Wei/Rm_Client-27/blob/708fc12988c385955b668d3cea0fc7315ab38b26/src/network/proto/robomaster.proto) | 8/9 | 1/9 | 452/453 | 11/453 | 9/35 | 缺少地图指令，另有七项不保留零值存在性 |
| [SPR-Algorithm/SPR_Client_27](https://github.com/SPR-Algorithm/SPR_Client_27/blob/10549bb7aaf528efc63d513f20b7b81362325f2d/src/network/proto/robomaster.proto) | 9/9 | 9/9 | 453/453 | 453/453 | 35/35 | 上行全部通过 |

以上只验证原始协议定义和本客户端的实际发送。没有执行这些项目的程序，未对它们的整机行为作结论。各项目的 .proto 文件未收入源码和便携包。23 个下行主题还做了单独的字段对照，雷达嵌套与整数数组、单位状态和地图标记存在变体。官方雷达声明本身缺少字段号，现场仍需核对原始报文和已知坐标。不能依据项目数量判断官方实现。

## 重做核对

在项目根目录运行，先将上表链接的原始文件保存为 `.tmp/peer.proto`。两项独立检查都接受单份、无导入的文件。缺主题、丢失显式零值或序列化不一致时命令会返回非零，以便在接入外部数据端前发现差异。

```powershell
$env:RMUC_PEER_PROTO = (Resolve-Path .tmp/peer.proto).Path
npm run protocol:uplinks -- --reporter=verbose --silent=false
```

未设置环境变量时，测试使用本地定义和重命名的字段。完整的 33 条消息及大小写检查请见 [README](../../README.md#赛季和设计依据)。独立的 Python 复查只需要开发机上的临时依赖，不依赖 Node 或运行中的 EXE。以下用进程内的 Python 模块路径，结束后恢复原值。

```powershell
python -m pip install --only-binary=:all: --target .tmp/validation-protobuf grpcio-tools==1.86.1 protobuf==7.37.1
$previous = $env:PYTHONPATH
try {
  $env:PYTHONPATH = (Resolve-Path .tmp/validation-protobuf).Path
  python scripts/protocol/check-uplink-packets.py
  python scripts/protocol/check-uplink-packets.py --peer .tmp/peer.proto
} finally {
  $env:PYTHONPATH = $previous
}
```

## 文件指纹

以下为实际解析的 UTF-8 文本 SHA-256。编辑器改变换行符也会改变摘要。上表链接包含各文件的完整提交编号。

| 项目 | 提交 | SHA-256 |
| --- | --- | --- |
| Alliance-Algorithm/Alliance-Terminal | `c10e2910` | `ac747d2b06c73e5b192625ddd1225821bdf600a492fe9f937b830cb9049c28e6` |
| SZURPVision/RMCP | `b0755e82` | `db4343168ffc398a70bb4980f4f3b373ff6d3784e133d93958facc844fae5b89` |
| ranqi66181/Dreamer-DataServer | `39ebbb5d` | `b750a973378cf995b305d64e886025cb334f968d91dfcb90b48a1cb326e39d2c` |
| afterrain2006/BNGUClient | `416f6c3b` | `6dad39200c44a8a566e9fc103505ce1e64518ee3df9cffd72b41b508b0997e40` |
| Origin-Algorithm-2027/OriginClientProtocolSimulator | `193d5adf` | `c65a4bd0e5263fde1f01fc123c09d5722e2f3873d07e7b5189919416375b375d` |
| Xi-G-Wei/Rm_Client-27 | `708fc129` | `35c82ddd94d77b442a55df6fd78b70311d29037946d0f06ca888246dd1b6758a` |
| SPR-Algorithm/SPR_Client_27 | `10549bb7` | `7c5e6c054f2ea388663e0fedc259a16558418212346d02dbc4619a7d2678ccc0` |
