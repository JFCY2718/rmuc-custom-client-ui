# v2.0 Runtime QA 验收检查

> 最后更新：v2.0.1

## QA 检查项

### 代码审查通过

| 检查项 | 结果 | 说明 |
|--------|------|------|
| useGameState mode 切换 disconnect/unsubscribe | PASS | cleanup 正确 unsubscribe；共享 adapter 不在 useGameState 中 disconnect |
| devOfficialRuntime 单例一致性 | PASS | getDevOfficialRuntime() 首次创建后缓存，后续返回同一实例 |
| ProtocolDebugPanel 使用共享 FakeMqttClient | PASS | 使用 getDevOfficialRuntime() 共享实例 |
| CommandArea dev_official fake publish | PASS | mode === "dev_official" 时注入 fakeMqttClient.publish + codec.encode |
| official_locked 不连接真实服务器 | PASS | 使用 MockOfficialAdapter，officialConnectionAllowed 永远 false |
| FakeMqttClient subscribe/unsubscribe | PASS | subscribe 返回 unsubscribe 函数，disconnect 清空所有 subscriptions |
| OfficialMqttProtoAdapter disconnect 清理 | PASS | unsubscribe 所有订阅，清空 unsubscribers 数组 |
| DevJsonProtoCodec encode/decode JSON | PASS | encode 用 TextEncoder + JSON.stringify；decode 用 TextDecoder + JSON.parse |
| officialMessageMapper GlobalUnitStatus 处理 | PASS | applyGlobalUnitStatus 正确处理 teamSide/economy/base/outpost/aerial |

### Bug 修复（v2.0.1）

| Bug | 修复 |
|-----|------|
| ProtocolDebugPanel injectGlobalUnitStatus 发送到错误 topic | 改为发送到 TOPICS.GlobalUnitStatus |
| GlobalUnitStatus topic 未在 TOPIC_TO_MESSAGE_NAME 中注册 | 新增 GlobalUnitStatus topic 和映射 |
| useGameState disconnect 共享 devOfficial adapter | 共享实例不在 useGameState cleanup 中 disconnect |

## 手动验收步骤

1. `npm run dev`
2. 打开页面
3. **Mock 模式**：确认 UI 动态变化（机器人位置、血量波动）
4. **切换 DevOfficial 模式**：ConfigPanel → 数据源模式 → DevOfficial 调试模式
5. **打开协议调试面板**：ConfigPanel 底部 → 协议调试面板（Dev Only）→ 展开
6. **连接 Fake MQTT**：点击"连接 Fake MQTT"按钮，状态应变为"已连接"
7. **注入消息**：
   - 点击"注入 GameStatus" → 确认阶段/剩余时间/economy 变化
   - 点击"注入 GlobalUnitStatus" → 确认基地/前哨站/空中状态变化
   - 点击"注入 RobotPosition" → 确认 hero 机器人位置更新
   - 点击"注入 RobotDynamicStatus" → 确认 hero HP/热量更新
   - 点击"注入 Event" → 确认事件列表新增条目
8. **CommandArea 联动**：点击指令面板按钮 → 确认 publishedMessages 数量增加
9. **切换 OfficialLocked**：确认不连接真实服务器，显示警告文案
10. **切回 Mock**：确认 UI 恢复 Mock 动态数据
