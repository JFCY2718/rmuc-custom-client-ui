# v1.1 GameState / DataAdapter 官方接入骨架

## 为什么要引入 GameState

当前 v1.0 的 MockPreviewData 是临时 UI 原型数据。为后续接入官方数据（Mock / Replay / MQTT+ProtoBuf / UDP 图传），需要建立统一的状态模型和适配器接口。

## 当前 UI 原型仍可继续运行

v1.1 不重写现有 UI，不删除现有 MockPreviewData。当前页面运行不受影响。

## DataAdapter 架构

后续 Mock / Replay / Official 都通过 DataAdapter 输入 GameState：

```
┌─────────────────────────────────────────────────────────┐
│                       DataAdapter                       │
├─────────────────────────────────────────────────────────┤
│  MockAdapter    │ ReplayAdapter │ OfficialMqttAdapter   │
└─────────────────────────────────────────────────────────┘
                            │
                            ▼
                      ┌───────────┐
                      │ GameState │
                      └───────────┘
                            │
                            ▼
                        UI Components
```

## v1.1 实现范围

v1.1 不实现真实 MQTT、ProtoBuf、UDP 图传，只建立骨架：

- `src/state/game/gameState.ts` - 统一 GameState 类型定义
- `src/state/game/defaultGameState.ts` - 默认状态值
- `src/adapters/dataAdapter.ts` - DataAdapter 接口
- `src/adapters/mockOfficialAdapter.ts` - Mock 适配器实现
- `src/protocol/topics.ts` - MQTT Topic 占位

## 后续接入方向

1. GameState 标准化
2. OfficialMqttProtoAdapter
3. UDP Video Adapter
4. MapClickCmd 映射
5. CommandIntent 到官方命令映射
6. 频率限制与回执状态
