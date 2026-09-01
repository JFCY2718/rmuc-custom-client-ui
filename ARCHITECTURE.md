# 架构设计 / Architecture Design

[English](#english) | [中文](#chinese)

---

## English

### Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18 + TypeScript | UI components and rendering |
| **State Management** | Zustand | Global state stores |
| **Build Tool** | Vite | Fast dev server and bundling |
| **Desktop Shell** | Tauri (Rust) | Cross-platform desktop wrapper |
| **Protocol** | MQTT + Protobuf | Official competition protocol |
| **Styling** | CSS Modules | Component-scoped styles |

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                         UI Layer                            │
│  (React Components: ConfigPanel, VideoStreamPanel, HUD)     │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────────┐
│                    State Layer (Zustand)                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  gameState   │  │   runtime    │  │  uiConfig    │      │
│  │              │  │              │  │              │      │
│  │ - phase      │  │ - mode       │  │ - profiles   │      │
│  │ - economy    │  │ - guard      │  │ - layout     │      │
│  │ - robots     │  │ - adapter    │  │ - presets    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────────┐
│                   Adapter Layer                             │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────┐  │
│  │  MockAdapter     │  │ DevOfficialAdapter│  │ Official │  │
│  │                  │  │                   │  │ Adapter  │  │
│  │  (Fake data)     │  │  (FakeMqttClient) │  │ (Locked) │  │
│  └──────────────────┘  └──────────────────┘  └──────────┘  │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────────┐
│                  Protocol Layer                             │
│  ┌────────────────┐  ┌─────────────────────────────────┐   │
│  │ MQTT Client    │  │  Protobuf Codec                 │   │
│  │                │  │                                 │   │
│  │ - connect()    │  │  - encode(messageName, data)    │   │
│  │ - subscribe()  │  │  - decode(messageName, bytes)   │   │
│  │ - publish()    │  │                                 │   │
│  └────────────────┘  └─────────────────────────────────┘   │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────────┐
│              Normalizer Layer                               │
│                                                             │
│  Raw proto fields → Normalized UI-ready state               │
│                                                             │
│  Example: {current_stage: 4} → {phase: "running"}          │
└─────────────────────────────────────────────────────────────┘
```

### Data Flow

#### Inbound (Server → UI)

```
MQTT Server
    ↓
[Protobuf bytes]
    ↓
ProtoCodec.decode(messageName, bytes)
    ↓
[Proto object: {current_stage: 4, stage_countdown_sec: 300, ...}]
    ↓
officialCandidateNormalizeMessage("GameStatus", protoObj)
    ↓
[Normalized: {phase: "running", remainingSeconds: 300, economy: 0}]
    ↓
Adapter.publishToSubscribers(normalizedState)
    ↓
Zustand Store Update
    ↓
React Component Re-render
```

#### Outbound (UI → Server)

```
User Action (e.g., map click)
    ↓
CommandDispatcher.dispatch({type: "MAP_CLICK", payload: {x, y}})
    ↓
officialCandidateEncodeCommand("MapClickCmd", {x, y, ...})
    ↓
[Proto bytes]
    ↓
MqttClient.publish(TOPICS.MapClickCmd, bytes)
    ↓
MQTT Server
```

### Directory Structure

```
src/
├── adapters/                    # Data source adapters
│   ├── mock/                    # Mock data generator
│   │   └── mockAdapter.ts
│   ├── official/                # Official protocol adapters
│   │   ├── dev/                 # Dev codec (JSON)
│   │   └── proto/               # Real proto codec (locked)
│   └── GameStateAdapter.ts      # Adapter interface
│
├── components/                  # React UI components
│   ├── ConfigPanel/             # Configuration & mode switching
│   ├── VideoStreamPanel/        # Video stream display
│   ├── DiagnosticsPanel/        # Protocol diagnostics
│   ├── CommandArea/             # Command dispatch UI
│   └── OperatorHudPreview/      # HUD preview
│
├── protocol/                    # Protocol layer
│   ├── commands/                # Command abstractions
│   │   ├── commandDispatcher.ts # Dispatch logic
│   │   └── commandRateLimit.ts  # Frequency control
│   │
│   ├── mqtt/                    # MQTT client abstractions
│   │   ├── MqttClientLike.ts    # Interface
│   │   ├── fakeMqttClient.ts    # Dev mode fake
│   │   └── realMqttClient.ts    # Real client (locked)
│   │
│   ├── official/                # Official protocol
│   │   ├── officialProtocolStatus.ts
│   │   ├── officialCandidateMessageNormalizer.ts
│   │   ├── officialReadiness.ts
│   │   └── labAuthorizationVerifier.ts
│   │
│   └── protobuf/                # Protobuf codecs
│       ├── ProtoCodec.ts        # Interface
│       ├── devJsonCodec.ts      # JSON dev codec
│       └── officialCandidateCodec.ts
│
├── state/                       # Zustand stores
│   ├── game/                    # Game state
│   │   └── gameState.ts
│   ├── runtime/                 # Runtime config
│   │   ├── clientRuntime.ts
│   │   ├── useClientRuntimeStore.ts
│   │   └── devOfficialRuntime.ts
│   ├── diagnostics/             # Diagnostics state
│   │   └── useDiagnosticsStore.ts
│   └── useUiConfigStore.ts      # UI configuration
│
├── ui/operatorHud/              # Operator HUD
│   ├── layout/                  # Layout models
│   ├── alerts/                  # Alert system
│   └── replay/                  # Scenario replay
│
└── platform/tauri/              # Tauri bridge
    ├── tauriBridgeClient.ts
    └── tauriBridgeStatus.ts

src-tauri/                       # Rust backend
├── src/
│   ├── main.rs                  # Entry point
│   ├── network_guard.rs         # Network permission guard
│   └── lib.rs
└── Cargo.toml
```

### Key Abstractions

#### 1. GameStateAdapter

Unified interface for all data sources (mock, dev, official):

```typescript
interface GameStateAdapter {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  subscribe(callback: (state: GameState) => void): () => void;
  getSnapshot(): GameState;
  publishCommand(command: CommandIntent): Promise<void>;
}
```

#### 2. MqttClientLike

MQTT client abstraction for testability:

```typescript
interface MqttClientLike {
  connect(): Promise<void>;
  subscribe(topic: string, handler: (payload: Uint8Array) => void): void;
  publish(topic: string, payload: Uint8Array): Promise<void>;
  disconnect(): Promise<void>;
}
```

#### 3. ProtoCodec

Codec interface for encode/decode:

```typescript
interface ProtoCodec {
  encode(messageName: string, data: unknown): Uint8Array;
  decode(messageName: string, bytes: Uint8Array): unknown;
}
```

#### 4. Normalizer

Transforms raw proto objects to UI-ready state:

```typescript
function officialCandidateNormalizeMessage(
  messageName: ProtoMessageName,
  decoded: unknown
): unknown;
```

### State Management Patterns

#### Store Composition

Zustand stores are kept small and focused:

```typescript
// Game state store
const useGameStore = create<GameState>((set) => ({
  phase: "preparing",
  economy: 0,
  robots: [],
  updatePhase: (phase) => set({ phase }),
  // ...
}));

// Runtime config store
const useRuntimeStore = create<RuntimeState>((set) => ({
  mode: "mock",
  adapter: null,
  setMode: (mode) => set({ mode }),
  // ...
}));
```

#### Derived State

Computed values use selectors:

```typescript
const activeRobots = useGameStore((state) =>
  state.robots.filter((r) => r.online)
);
```

### Safety Design

#### Network Guard (Rust Backend)

All network operations go through a permission check:

```rust
pub struct NetworkLabGuardState {
    pub enabled: bool,
    pub dry_run_only: bool,
    pub allow_udp_bind: bool,
    pub allow_mqtt_tcp_connect: bool,
    pub allow_hevc_decode: bool,
    pub reason: String,
}
```

Frontend receives guard state and enforces it before any network call.

#### Authorization Flow

```
User Action → Frontend Check → Tauri Command → Backend Guard → Network Operation
                    ↓ (blocked)
              Show Lock Dialog
```

### Protocol Verification Strategy

1. **Status Tracking** — `officialProtocolStatus.ts` records verification state per message
2. **Evidence Registry** — `docs/official/topic-evidence/` stores confirmation artifacts
3. **Gradual Unlock** — Messages transition from `UNVERIFIED` → `OFFICIAL_CANDIDATE` → `CONFIRMED`
4. **Test Coverage** — Unit tests prevent regressions when updating normalizers

### Performance Considerations

1. **Message Batching** — Adapter collects updates in a 16ms window before publishing
2. **Selective Subscriptions** — Only subscribe to topics needed by active UI panels
3. **State Normalization** — Normalize once at adapter layer, not in components
4. **Memoization** — Use React.memo and useMemo for expensive renders

### Testing Strategy

1. **Unit Tests** — Normalizers, codecs, command encoders (vitest)
2. **Integration Tests** — Adapter → Store → Component data flow
3. **E2E Tests** — Full user flows (planned, not yet implemented)
4. **Protocol Tests** — Real server message replay (blocked pending official access)

---

## 中文

### 技术栈

| 层 | 技术 | 用途 |
|----|------|------|
| **前端** | React 18 + TypeScript | UI 组件与渲染 |
| **状态管理** | Zustand | 全局状态 store |
| **构建工具** | Vite | 快速开发服务器与打包 |
| **桌面外壳** | Tauri (Rust) | 跨平台桌面包装器 |
| **协议** | MQTT + Protobuf | 官方比赛协议 |
| **样式** | CSS Modules | 组件作用域样式 |

### 架构概览

（见英文版图表）

### 数据流

#### 入站（服务器 → UI）

```
MQTT 服务器
    ↓
[Protobuf 字节流]
    ↓
ProtoCodec.decode(messageName, bytes)
    ↓
[Proto 对象: {current_stage: 4, stage_countdown_sec: 300, ...}]
    ↓
officialCandidateNormalizeMessage("GameStatus", protoObj)
    ↓
[标准化: {phase: "running", remainingSeconds: 300, economy: 0}]
    ↓
Adapter.publishToSubscribers(normalizedState)
    ↓
Zustand Store 更新
    ↓
React 组件重新渲染
```

#### 出站（UI → 服务器）

```
用户操作（如地图点击）
    ↓
CommandDispatcher.dispatch({type: "MAP_CLICK", payload: {x, y}})
    ↓
officialCandidateEncodeCommand("MapClickCmd", {x, y, ...})
    ↓
[Proto 字节流]
    ↓
MqttClient.publish(TOPICS.MapClickCmd, bytes)
    ↓
MQTT 服务器
```

### 核心抽象

（见英文版详细接口定义）

### 安全设计

#### 网络守卫（Rust 后端）

所有网络操作经过权限检查。前端接收守卫状态并在任何网络调用前强制执行。

#### 授权流程

```
用户操作 → 前端检查 → Tauri 命令 → 后端守卫 → 网络操作
                ↓ (阻塞)
          显示锁定对话框
```

### 协议验证策略

1. **状态跟踪** — `officialProtocolStatus.ts` 记录每条消息的验证状态
2. **证据登记** — `docs/official/topic-evidence/` 存储确认证物
3. **逐步解锁** — 消息从 `UNVERIFIED` → `OFFICIAL_CANDIDATE` → `CONFIRMED` 过渡
4. **测试覆盖** — 单元测试防止更新 normalizer 时回归

### 性能考虑

1. **消息批处理** — Adapter 在 16ms 窗口内收集更新后再发布
2. **选择性订阅** — 仅订阅活动 UI 面板需要的 topic
3. **状态标准化** — 在 adapter 层标准化一次，而非在组件中
4. **记忆化** — 对昂贵渲染使用 React.memo 和 useMemo

### 测试策略

1. **单元测试** — Normalizers、codecs、命令编码器（vitest）
2. **集成测试** — Adapter → Store → Component 数据流
3. **E2E 测试** — 完整用户流（已规划，未实现）
4. **协议测试** — 真实服务器消息回放（阻塞，等待官方访问）

---

**Last updated**: 2026-08-30
