# 待办清单 - 下一步行动

## 🔥 立即执行（今天）

- [ ] 等待 git 分类器恢复（或手动执行）
- [ ] 运行提交脚本：`chmod +x scripts/commit-batch1.sh && ./scripts/commit-batch1.sh`
- [ ] 检查 CI 状态：https://github.com/JFCY2718/rmuc-custom-client-ui/actions
- [ ] 清理临时文件已包含在脚本中

## 📱 体验客户端（10 分钟）

- [ ] `cd rmuc-custom-client-ui`
- [ ] `npm ci`
- [ ] `npm run dev`
- [ ] 打开 http://localhost:5173
- [ ] 尝试 5 个核心操作（见 `docs/USAGE_DEMO.md`）

## 🎯 本周内（P1 高优先级）

- [ ] **创建 GameStatus V2 Normalizer**
  - 文件：`src/protocol/official/officialV2MessageNormalizer.ts`
  - 处理新字段：`game_result`, `end_reason`
  - 参考：`src/protocol/official/officialCandidateMessageNormalizer.ts`

- [ ] **编写单元测试**
  - `npm install -D vitest @vitest/ui`
  - 创建 `tests/protocol/normalizers.test.ts`
  - 目标：80% 覆盖率

## 📅 下周（P2 中优先级）

- [ ] **启用严格 TypeScript**
  ```json
  // tsconfig.json
  {
    "compilerOptions": {
      "strict": true,
      "noImplicitAny": true,
      "strictNullChecks": true
    }
  }
  ```

- [ ] **配置 Prettier + ESLint**
  - `npm install -D prettier eslint-config-prettier`
  - 创建 `.prettierrc`
  - 更新 `.eslintrc.json`

- [ ] **消除所有 any 类型**
  ```bash
  grep -rn ": any\|as any" src/ --include="*.ts" --include="*.tsx"
  ```

## 📆 本月内（P3 低优先级）

- [ ] **性能监控**
  - 集成 React DevTools Profiler
  - 添加性能基准测试

- [ ] **错误追踪**
  - 注册 Sentry 账号
  - `npm install @sentry/react`
  - 集成 Sentry SDK

## 🎨 可选改进

- [ ] 添加截图到 README
  - `docs/assets/screenshots/main-interface.png`
  - `docs/assets/screenshots/config-panel.png`
  - `docs/assets/screenshots/protocol-debug.png`

- [ ] 创建 GitHub 模板
  - `.github/ISSUE_TEMPLATE/bug_report.md`
  - `.github/ISSUE_TEMPLATE/feature_request.md`
  - `.github/pull_request_template.md`

- [ ] 添加 GitHub Topics
  ```
  robomaster, tauri, react, typescript, mqtt, protobuf, robotics
  ```

- [ ] 录制演示视频（5-10 分钟）

## 📚 参考文档

| 文档 | 用途 |
|------|------|
| `docs/USAGE_DEMO.md` | 使用演示指南 |
| `docs/ANSWER_TO_YOUR_QUESTION.md` | 回答你的两个问题 |
| `docs/improvement/IMPROVEMENT_PLAN.md` | 完整改进计划 |
| `docs/improvement/FINAL_REPORT.md` | 执行报告 |
| `ARCHITECTURE.md` | 架构设计 |
| `CONTRIBUTING.md` | 贡献指南 |

---

**创建时间**: 2026-08-30  
**更新频率**: 每完成一项就勾选
