# v3.5 Video Stream State Placeholder

> 最后更新：v3.5.0

## v3.5 做了什么

v3.5 在 v3.4 Tauri Network Bridge Dry-run Channels 基础上，建立了 UDP 3334 / HEVC 图传链路的前端数据模型、状态管理、占位 UI 和 Tauri event channel 接收形状。

### 具体交付

1. **VideoStreamState 数据模型** — 定义了视频传输状态、解码状态、帧信息等完整状态结构
2. **useVideoStreamStore** — Zustand 状态管理，提供 reset/apply/mark/record/set 方法
3. **videoBridgeEvents.ts** — Tauri event channel 事件名常量和 payload 类型定义
4. **useVideoBridgeEvents.ts** — React hook，监听 Tauri video bridge 事件（graceful fallback）
5. **VideoStreamPanel.tsx** — 占位 UI 面板，显示视频流状态和 dry-run 操作按钮
6. **ConfigPanel 集成** — VideoStreamPanel 以折叠区域集成到 ConfigPanel 底部
7. **Rust dry-run command** — 新增 `dry_run_video_event_payload()` 命令
8. **验证脚本** — `scripts/platform/verify-video-stream-scaffold.mjs`
9. **V3_5 文档** — 本文档

## 为什么先做 VideoStreamState 和占位 UI

1. **前端先行** — 先建立数据模型和 UI，再接入真实后端
2. **类型安全** — TypeScript 类型定义确保前后端数据形状一致
3. **渐进式开发** — 占位 UI 可以在没有真实视频的情况下测试状态管理
4. **降低风险** — 先验证架构，再实现复杂的真实解码逻辑

## UDP 3334 当前仍未打开 socket

所有 UDP 3334 相关操作都是 dry-run：

- `dryRunUdpVideoPlan()` — 返回计划，不监听 UDP
- `dry_run_udp_video_plan()` — Rust command 返回计划，不打开 socket
- VideoStreamState 的 transportStatus = "planned" 或 "dry_run"

**不打开任何 socket，不接收任何 UDP 数据。**

## HEVC 当前仍未真实解码

所有 HEVC 解码相关操作都是 dry-run 或 capability hint：

- `dryRunHevcDecodePlan()` — 返回计划，不解码
- `dry_run_hevc_decode_plan()` — Rust command 返回计划，不解码
- `Check HEVC Decode Capability` — 使用 HTMLVideoElement.canPlayType 做浏览器 capability hint
- VideoStreamState 的 decodeStatus = "planned" 或 "checking" 或 "supported"/"unsupported"

**不做真实 HEVC 解码，capability check 只是 hint，不能作为比赛级确认。**

## Tauri event channel 后续如何承载 frame/status/error

Tauri event channel 允许 Rust 后端向前端推送事件：

```typescript
// 事件名常量（已定义）
VIDEO_BRIDGE_STATUS_EVENT = "video-bridge-status"
VIDEO_FRAME_DRY_RUN_EVENT = "video-frame-dry-run"
VIDEO_DECODE_STATUS_EVENT = "video-decode-status"

// 事件 payload 类型（已定义）
VideoBridgeStatusEvent — 传输状态变化
VideoFrameDryRunEvent — 视频帧信息
VideoDecodeStatusEvent — 解码器状态
```

**当前状态：只定义了事件形状，不接收真实事件。**

## 浏览器 HEVC 支持差异

不同浏览器对 HEVC 的支持差异很大：

- **Chrome** — 部分平台支持（需要硬件解码器）
- **Firefox** — 不支持 HEVC
- **Safari** — 支持 HEVC（macOS/iOS）
- **Edge** — 部分平台支持

当前 capability check 使用 `HTMLVideoElement.canPlayType()`，结果只能作为 hint：

- `"probably"` — 可能支持
- `"maybe"` — 可能支持（信息不足）
- `""` — 不支持

**不能作为比赛级确认，真实解码需要 Tauri/Rust + 硬件解码器。**

## 下一步 v3.6

v3.6 计划：Rust UDP socket lab-disabled scaffold 或 HEVC 解码方案评估

- 评估 Rust UDP socket 实现方案
- 评估 HEVC 解码方案（FFmpeg / 硬件解码器）
- 建立 lab-disabled 的 Rust UDP socket scaffold
- 确认官方视频流协议细节

## 当前仍不能用于比赛

1. **Official Locked** — OfficialReadiness 要求 canConnectOfficial=true
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — 没有官方 .proto 文件
4. **Rust commands 只有 dry-run** — 不连接真实网络
5. **HEVC 解码未实现** — 只做规划和 capability hint
6. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口
7. **视频流未接入** — 不接收真实 UDP 视频流
