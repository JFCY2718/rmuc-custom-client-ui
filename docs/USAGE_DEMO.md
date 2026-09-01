# RMUC 客户端使用演示

**快速上手指南** — 5 分钟了解如何使用本客户端

---

## 🚀 第一次运行

### 1. 安装依赖

```bash
cd rmuc-custom-client-ui
npm ci
```

### 2. 启动开发模式

```bash
npm run dev
```

浏览器会自动打开 http://localhost:5173

---

## 🎮 界面导览

启动后你会看到主界面，分为以下几个区域：

### 左侧：配置面板（ConfigPanel）

```
┌─────────────────────────────┐
│  RMUC UI Customizer         │
│  v5.4.0                     │
├─────────────────────────────┤
│  运行模式                   │
│  [进入实战预览模式]         │
├─────────────────────────────┤
│  数据源模式                 │
│  [Mock]  [DevOfficial]      │
│  [OfficialLocked]           │
├─────────────────────────────┤
│  UI 布局                    │
│  间距: ████░░░░ 16px       │
│  透明度: ████████ 0.9      │
├─────────────────────────────┤
│  方案管理                   │
│  [保存当前方案]             │
│  [加载方案]  [导出]         │
└─────────────────────────────┘
```

### 右侧：实时数据面板

- **比赛状态**：阶段、倒计时、经济
- **机器人状态**：HP、弹药、能量
- **事件流**：实时事件日志
- **地图标记**：战术点位标注

---

## 📋 基础操作演示

### 操作 1：切换数据源模式

1. 点击左侧 **"数据源模式"** 区域
2. 选择一个模式：
   - **Mock** — 模拟数据，自动生成动态比赛状态（推荐初次使用）
   - **DevOfficial** — 开发调试模式，可手动注入消息
   - **OfficialLocked** — 官方连接占位（当前锁定）

**现象**：右侧数据面板会立即更新，显示该模式的数据源

---

### 操作 2：调整 UI 布局

1. 在配置面板找到 **"UI 布局"** 区域
2. 拖动滑块调整：
   - **间距**：8px → 32px（控制组件间距）
   - **透明度**：0.7 → 1.0（控制面板透明度）
   - **圆角**：0px → 16px（控制圆角大小）

**现象**：界面样式实时更新

---

### 操作 3：使用方案系统

#### 保存当前配置

1. 调整好你的 UI 布局
2. 在 **"方案名称"** 输入框输入名称，如 "指挥默认方案"
3. 点击 **[保存当前方案]**
4. 弹出提示："已保存方案：指挥默认方案"

#### 加载已保存方案

1. 在 **"已保存方案"** 列表中找到你的方案
2. 点击方案旁的 **[加载]** 按钮
3. UI 会立即切换到该方案的配置

#### 导出方案（分享给队友）

1. 点击 **[导出全部方案]**
2. 方案 JSON 会复制到剪贴板
3. 发送给队友，他们可以通过 **[导入]** 功能导入

---

### 操作 4：协议调试（DevOfficial 模式）

1. 切换到 **DevOfficial** 模式
2. 向下滚动找到 **"协议调试面板"**（ProtocolDebugPanel）
3. 选择 **Codec 模式**：
   - **JSON Dev Codec** — JSON 格式（易读）
   - **Protobuf Dev Codec** — 二进制 Protobuf

#### 注入测试消息

点击以下按钮注入不同类型的消息：

```
[注入 GameStatus]        → 更新比赛阶段、倒计时
[注入 GlobalUnitStatus]  → 更新基地/哨兵/空中支援状态
[注入 RobotDynamicStatus]→ 更新机器人 HP/弹药/能量
[注入 RobotPosition]     → 更新机器人位置
[注入 Event]             → 添加事件到事件流
```

**现象**：右侧数据面板会显示注入的数据

#### 测试指令发送

1. 点击 **[测试地图点击指令]**
2. 查看 **"已发布消息"** 计数器增加
3. 查看 **"最后发布"** 显示 topic 和 payload 长度

---

### 操作 5：进入实战预览模式

1. 点击 **[进入实战预览模式]** 按钮
2. 进入全屏操作手 HUD 界面
3. 查看完整的比赛 UI 布局
4. 按 **ESC** 或点击 **[退出预览]** 返回配置模式

---

## 🔍 诊断与调试

### 查看协议诊断

在配置面板向下滚动，找到 **"诊断面板"**（DiagnosticsPanel）：

```
┌─────────────────────────────┐
│  诊断信息                   │
├─────────────────────────────┤
│  📊 消息统计                │
│    GameStatus: 42 条        │
│    RobotPosition: 156 条    │
│    Event: 8 条              │
├─────────────────────────────┤
│  ⚙️ Codec 状态              │
│    模式: JSON Dev Codec     │
│    最后解码: GameStatus     │
├─────────────────────────────┤
│  🌐 MQTT 状态               │
│    连接: ✅ 已连接          │
│    订阅: 12 个 topic        │
└─────────────────────────────┘
```

### 查看 Official Readiness

点击 **[检查 Official Readiness]** 查看官方连接就绪状态：

```
状态: NOT_READY
canConnectOfficial: 否
blockingReasons: 3 个

阻塞原因：
1. Topic 表未经官方确认
2. ProtoBuf 编解码为占位实现
3. Mapper 未做真实字段映射
```

---

## 📱 桌面版（Tauri）

### 启动桌面版

```bash
npm run tauri:dev
```

桌面版会在独立窗口中打开，功能与浏览器版相同，但增加了：

- **原生窗口控制**
- **系统托盘集成**（规划中）
- **更好的性能**

### 打包桌面应用

```bash
npm run tauri:build
```

打包后的应用在 `src-tauri/target/release/bundle/` 目录。

---

## 🎓 进阶使用

### 自定义 Mock 数据

编辑 `src/adapters/mock/mockDataGenerator.ts` 修改 Mock 数据生成逻辑：

```typescript
// 修改经济增长速度
const economyGrowthRate = 10; // 每秒增加 10

// 修改机器人初始 HP
const initialHp = 600;
```

### 添加自定义协议消息

1. 在 `docs/official/protocol/official_v2_messages.yaml` 添加消息定义
2. 运行 `python scripts/generate_proto_from_yaml.py` 重新生成 `.proto`
3. 在 `officialCandidateMessageNormalizer.ts` 添加 normalizer
4. 在 `topicRegistry.ts` 注册 topic

---

## 🐛 常见问题

### Q: 点击按钮没反应？

**A**: 检查浏览器控制台（F12）是否有错误。可能是：
- 数据源未连接
- Codec 初始化失败
- 权限被阻塞

### Q: Mock 数据不更新？

**A**: 确认你在 **Mock** 模式，不是 **OfficialLocked** 模式

### Q: 如何重置所有配置？

**A**: 点击 **[重置为默认]** 按钮，或清除浏览器 localStorage

### Q: 桌面版启动失败？

**A**: 检查：
- Rust 是否已安装（`rustc --version`）
- Tauri 系统依赖是否完整（见 [docs/platform/TAURI_UBUNTU_22_04_SETUP.md](docs/platform/TAURI_UBUNTU_22_04_SETUP.md)）

---

## 📚 更多资源

- **架构设计**: [ARCHITECTURE.md](ARCHITECTURE.md)
- **贡献指南**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **协议文档**: [docs/official/protocol/](docs/official/protocol/)
- **已知限制**: [docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md](docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md)

---

## 🎬 视频演示（规划中）

我们计划录制以下演示视频：

1. ✅ **5 分钟快速上手**（本文档）
2. 🔄 协议调试工作流（10 分钟）
3. 🔄 自定义 UI 布局（8 分钟）
4. 🔄 方案系统使用（5 分钟）
5. 🔄 桌面版打包与分发（12 分钟）

---

**生成时间**: 2026-08-30  
**适用版本**: v5.4.0+  
**下次更新**: 添加截图与 GIF 演示
