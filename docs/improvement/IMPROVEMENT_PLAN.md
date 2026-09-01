# RMUC Custom Client UI — 改进计划

**生成时间**: 2026-08-30  
**项目**: https://github.com/JFCY2718/rmuc-custom-client-ui

---

## 改进优先级矩阵

| 优先级 | 类别 | 项目 | 工作量 | 影响 | 状态 |
|--------|------|------|--------|------|------|
| P0 | 基础设施 | CI/CD (lint + typecheck + build) | 低 | 高 | ✅ 已完成 |
| P0 | 文档 | README 重写（中英双语） | 低 | 高 | ⏳ 进行中 |
| P0 | 基础设施 | LICENSE 文件 | 极低 | 中 | 待开始 |
| P1 | 协议 | V2.0.0 proto schema 生成 | 中 | 高 | ✅ 已完成 |
| P1 | 协议 | V2.0.0 changelog 文档 | 低 | 高 | ✅ 已完成 |
| P1 | 协议 | GameStatus V2 normalizer | 中 | 高 | 待开始 |
| P1 | 测试 | Protocol normalizer 单元测试 | 高 | 高 | 待开始 |
| P2 | 类型安全 | 严格 TypeScript 配置 | 中 | 中 | 待开始 |
| P2 | 工程化 | Prettier + ESLint 规则 | 低 | 中 | 待开始 |
| P2 | 文档 | 贡献指南 (CONTRIBUTING.md) | 低 | 中 | 待开始 |
| P3 | 性能 | 前端性能监控 | 中 | 低 | 待规划 |
| P3 | 可观测性 | Sentry 错误追踪 | 中 | 低 | 待规划 |

---

## 详细改进方案

### 1. ✅ CI/CD 流水线（已完成第一部分）

**目标**: 自动化代码质量检查与构建验证

**已完成**:
- [x] 创建 `.github/workflows/ci.yml`
- [x] Lint + Typecheck + Build 流程
- [x] PR 触发 + main 分支保护

**待完成**:
- [ ] 推送到远程仓库（需等待网络恢复）
- [ ] 添加构建产物缓存（减少 CI 时间）
- [ ] 添加测试覆盖率报告

---

### 2. ⏳ README 重写（进行中）

**目标**: 清晰的项目介绍，吸引贡献者

**当前问题**:
- 版本号堆砌（v5.1, v5.2, v5.3, v5.4...）
- 缺少快速开始指南
- 缺少架构图
- 缺少贡献指南链接

**改进方案**:
```markdown
# RMUC Custom Client UI

[English](#english) | [中文](#chinese)

## 🎯 项目简介

RoboMaster 大学生机甲大师赛的自定义指挥客户端 UI，支持：
- 实时比赛状态监控
- 机器人位置追踪与可视化
- MQTT/UDP 双协议支持
- 开发模式（Mock 数据）与官方模式切换

## 🚀 快速开始

### 前置要求
- Node.js 18+
- pnpm 8+
- Rust (for Tauri backend)

### 安装
\`\`\`bash
pnpm install
pnpm tauri dev
\`\`\`

### 构建
\`\`\`bash
pnpm tauri build
\`\`\`

## 📚 文档

- [架构设计](docs/ARCHITECTURE.md)
- [协议文档](docs/official/protocol/)
- [贡献指南](CONTRIBUTING.md)
- [更新日志](CHANGELOG.md)

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！详见 [CONTRIBUTING.md](CONTRIBUTING.md)

## 📄 许可证

MIT License - 详见 [LICENSE](LICENSE)
```

---

### 3. 协议改进

#### 3.1 ✅ V2.0.0 Proto Schema（已完成）

- [x] 从 YAML 生成 36 条官方消息的 `.proto` 文件
- [x] 字段编号、类型、注释完整
- [x] 提交到 `src/protocol/protobuf/schema-draft/official-v2/`

#### 3.2 ✅ V2.0.0 Changelog（已完成）

- [x] 记录 5 条修改的消息（GameStatus、SentryStatusSync、SentryCtrlCommand、AirSupportStatusSync、AirSupportCommand）
- [x] Breaking changes 分析
- [x] 提交到 `docs/official/protocol/V2_CHANGELOG.md`

#### 3.3 GameStatus V2 Normalizer（待开始）

**当前状态**: V1.3.1 candidate normalizer 只处理 8 个字段

**V2.0.0 新增字段**:
```typescript
// V2.0.0 新增
game_result: uint32    // 0=未结束, 1=红方胜, 2=蓝方胜, 3=平局
end_reason: uint32     // 0=未结束, 1-5 不同结束原因
```

**实现计划**:
1. 创建 `officialV2MessageNormalizer.ts`
2. 复用 V1.3.1 的大部分逻辑
3. 添加 `game_result` 和 `end_reason` 映射
4. 单元测试覆盖

#### 3.4 单元测试（待开始）

**目标**: 100% normalizer 覆盖率

```typescript
// tests/protocol/officialCandidateNormalizer.test.ts
describe("officialCandidateNormalizeMessage", () => {
  describe("GameStatus", () => {
    it("should normalize V1.3.1 GameStatus", () => {
      const input = {
        current_round: 1,
        total_rounds: 3,
        red_score: 100,
        blue_score: 50,
        current_stage: 4,
        stage_countdown_sec: 300,
        stage_elapsed_sec: 60,
        is_paused: false,
      };
      const result = officialCandidateNormalizeMessage("GameStatus", input);
      expect(result).toEqual({
        phase: "running",
        remainingSeconds: 300,
        economy: 0,
      });
    });
  });

  describe("RobotDynamicStatus", () => {
    // ...
  });

  // ... 其他 36 条消息
});
```

---

### 4. 类型安全强化（待开始）

**目标**: 消除 TypeScript `any` 和隐式类型

#### 4.1 严格 TypeScript 配置

```json
// tsconfig.json 增强
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

#### 4.2 类型审计

运行以下命令找出所有 `any`:
```bash
grep -rn ": any\|as any" src/ --include="*.ts" --include="*.tsx" | wc -l
```

**预估**: ~50 处需要修复

---

### 5. 代码质量工具（待开始）

#### 5.1 Prettier 配置

```json
// .prettierrc
{
  "printWidth": 100,
  "tabWidth": 2,
  "useTabs": false,
  "semi": true,
  "singleQuote": false,
  "trailingComma": "es5",
  "bracketSpacing": true,
  "arrowParens": "always"
}
```

#### 5.2 ESLint 规则

```json
// .eslintrc.json 增强
{
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:react/recommended",
    "plugin:react-hooks/recommended",
    "prettier"
  ],
  "rules": {
    "@typescript-eslint/no-explicit-any": "error",
    "@typescript-eslint/explicit-function-return-type": "warn",
    "react-hooks/exhaustive-deps": "error"
  }
}
```

---

### 6. 文档完善（待开始）

#### 6.1 贡献指南 (CONTRIBUTING.md)

```markdown
# 贡献指南

## 开发流程

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/amazing-feature`)
3. 提交变更 (`git commit -m 'feat: add amazing feature'`)
4. 推送到分支 (`git push origin feature/amazing-feature`)
5. 创建 Pull Request

## Commit 规范

遵循 Conventional Commits:
- `feat:` 新功能
- `fix:` Bug 修复
- `docs:` 文档更新
- `test:` 测试相关
- `refactor:` 重构
- `chore:` 构建/工具链变更

## 代码规范

- 运行 `pnpm lint` 检查代码风格
- 运行 `pnpm typecheck` 检查类型错误
- 运行 `pnpm test` 执行单元测试
```

#### 6.2 架构文档 (ARCHITECTURE.md)

```markdown
# 架构设计

## 技术栈

- **前端**: React 18 + TypeScript + Zustand
- **后端**: Tauri (Rust)
- **协议**: MQTT (官方模式) + Mock (开发模式)
- **构建**: Vite

## 目录结构

\`\`\`
src/
├── components/          # React 组件
│   ├── ConfigPanel/     # 配置面板
│   ├── VideoStreamPanel/# 视频流
│   └── DiagnosticsPanel/# 诊断面板
├── state/               # Zustand 状态管理
│   ├── game/            # 比赛状态
│   ├── runtime/         # 运行时配置
│   └── uiConfig/        # UI 配置
├── protocol/            # 协议层
│   ├── mqtt/            # MQTT 客户端
│   ├── official/        # 官方协议
│   └── protobuf/        # Protobuf 定义
└── adapters/            # 数据适配器
    ├── mock/            # Mock 数据源
    └── official/        # 官方数据源
\`\`\`

## 数据流

\`\`\`
MQTT Server → Protobuf Decoder → Normalizer → Zustand Store → React Components
\`\`\`
```

---

### 7. 性能与可观测性（待规划）

#### 7.1 性能监控

- React DevTools Profiler
- Lighthouse CI
- Web Vitals 指标追踪

#### 7.2 错误追踪

- Sentry 集成
- 源码映射（source maps）
- 用户反馈收集

---

## 执行时间线

### 第 1 周（当前）
- [x] CI/CD 基础设施
- [x] V2.0.0 proto schema
- [x] V2.0.0 changelog
- [ ] README 重写
- [ ] LICENSE 文件
- [ ] GameStatus V2 normalizer

### 第 2 周
- [ ] 单元测试框架搭建
- [ ] Normalizer 测试覆盖
- [ ] 严格 TypeScript 配置
- [ ] 类型错误修复（第一批）

### 第 3 周
- [ ] Prettier + ESLint 配置
- [ ] 代码格式化
- [ ] CONTRIBUTING.md
- [ ] ARCHITECTURE.md

### 第 4 周
- [ ] 性能监控集成
- [ ] Sentry 错误追踪
- [ ] 文档完善
- [ ] 发布 v1.0.0

---

**生成工具**: Claude Opus 5  
**更新频率**: 每周日更新进度
