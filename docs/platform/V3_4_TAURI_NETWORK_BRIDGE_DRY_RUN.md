# v3.4 Tauri Network Bridge Dry-run Channels

> 最后更新：v3.4.0

## v3.4 做了什么

v3.4 在 Tauri 最小桌面壳基础上，建立了 MQTT TCP、UDP 3334、HEVC 图传的 Rust bridge dry-run command / event channel 结构。本版本仍不连接真实 MQTT、不接收真实 UDP、不解码真实 HEVC、不解锁 Official，只建立安全的桥接形状和测试脚本。

### 具体交付

1. **src-tauri/src/lib.rs 增强** — 新增 5 个 dry-run commands
2. **networkBridgeTypes.ts** — 前后端共享的 TS 类型
3. **tauriBridgeClient.ts 增强** — 新增 5 个方法
4. **capabilities/default.json 更新** — 最小权限，移除 shell
5. **ConfigPanel.tsx 增强** — 新增 5 个按钮
6. **verify-tauri-network-bridge.mjs** — 网络桥接验证脚本
7. **V3_4_TAURI_NETWORK_BRIDGE_DRY_RUN.md** — 本文档

## MQTT TCP 3333 为什么放到 Tauri/Rust bridge

1. **浏览器安全限制** — 浏览器只能通过 WebSocket 连接，不能直接 TCP
2. **官方 MQTT broker** — 192.168.12.1:3333 可能不支持 WebSocket
3. **原生 TCP 性能** — Rust 原生 TCP 连接性能更好
4. **协议兼容性** — 原生 TCP 可以直接使用 MQTT 协议

## UDP 3334 视频为什么放到 Tauri/Rust bridge

1. **浏览器不支持 UDP** — 浏览器没有原生 UDP socket API
2. **视频流实时性** — UDP 适合实时视频流传输
3. **端口 3334** — 官方 HEVC 视频流使用 UDP 端口 3334
4. **性能要求** — 高吞吐量视频流需要原生实现

## HEVC 解码为什么暂时只规划

1. **解码器复杂性** — HEVC 解码需要 FFmpeg 或硬件解码器
2. **依赖管理** — FFmpeg 绑定会增加项目复杂性
3. **平台差异** — 不同平台的硬件解码器不同
4. **渐进式实现** — 先建立通道，再实现解码

## Tauri event channel 后续如何承载状态/视频事件

Tauri event channel 允许 Rust 后端向前端推送事件：

```rust
// Rust 后端推送视频帧
app.emit("video-frame", VideoFrame { data: frame_data })?;

// Rust 后端推送状态更新
app.emit("mqtt-state", MqttState { topic, payload })?;
```

```typescript
// 前端监听事件
import { listen } from '@tauri-apps/api/event';

const unlisten = await listen('video-frame', (event) => {
  // 处理视频帧
});

const unlisten2 = await listen('mqtt-state', (event) => {
  // 处理状态更新
});
```

## 当前没有打开任何 socket

所有 Rust commands 都是 dry-run：

- `get_network_bridge_status()` — 返回状态，不打开 socket
- `dry_run_mqtt_tcp_plan()` — 返回计划，不连接 TCP
- `dry_run_udp_video_plan()` — 返回计划，不监听 UDP
- `dry_run_hevc_decode_plan()` — 返回计划，不解码 HEVC
- `dry_run_bridge_event_plan()` — 返回计划，不发送事件

## capabilities 最小权限说明

Tauri v2 使用 capabilities 系统控制权限：

```json
{
  "identifier": "default",
  "description": "Default capability for RMUC Custom Client UI - dry-run only",
  "windows": ["main"],
  "permissions": [
    "core:default"
  ]
}
```

**当前只允许：**
- `core:default` — 基本核心权限

**不允许：**
- `shell:allow-open` — 移除，不需要打开外部程序
- `fs:*` — 不允许文件系统访问
- `network:*` — 不允许网络访问（由 Rust commands 控制）

## 下一步：v3.5

v3.5 计划：UDP/HEVC 数据模型与前端图传占位 UI，或 Rust socket lab-disabled scaffold

- 定义 UDP/HEVC 数据模型
- 创建前端图传占位 UI
- 评估 Rust socket 实现方案
- 确认官方 broker 的 WebSocket 支持
- 如果支持 WebSocket，可能不需要 Tauri bridge

## 当前仍不能用于比赛

1. **Official Locked** — OfficialReadiness 要求 canConnectOfficial=true
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — 没有官方 .proto 文件
4. **Rust commands 只有 dry-run** — 不连接真实网络
5. **HEVC 解码未实现** — 只做规划
6. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口
