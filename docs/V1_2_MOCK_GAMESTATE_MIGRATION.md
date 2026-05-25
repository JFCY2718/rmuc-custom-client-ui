# v1.2 Mock 数据迁移到 GameState 数据模型

## v1.2 的目标

将现有 UI 的数据源从 `useMockPreviewFrame` 迁移到 `useGameState`，使用统一的 `GameState` 数据模型驱动 UI。

## 数据流迁移

**v1.1 之前：**
```
mockPreviewData.ts → useMockPreviewFrame → PreviewShell
```

**v1.2 之后：**
```
mockGameStateGenerator.ts → MockOfficialAdapter → useGameState → PreviewShell
```

## MockOfficialAdapter 职责

`MockOfficialAdapter` 现在负责生成动态 `GameState`：

- 复用原 `mockPreviewData` 的动态生成逻辑
- robots、match、link、events 字段与 `GameState` 类型一致
- 每 120ms 更新一次状态

## 后续接入

后续 `OfficialMqttProtoAdapter` 可以替换 `MockOfficialAdapter`：

```typescript
// 未来切换到官方 MQTT 数据源
const adapter = new OfficialMqttProtoAdapter(config);
const gameState = useGameState(adapter);
```

## 当前状态

- 未接真实 MQTT
- 未接真实 ProtoBuf
- 未接 UDP 图传
- 旧 mock 文件保留，未删除

## 保留的旧文件

- `src/mock/mockPreviewData.ts` - 保留，逐步废弃
- `src/mock/useMockPreviewFrame.ts` - 保留，逐步废弃
