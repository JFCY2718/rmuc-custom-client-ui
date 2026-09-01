# 贡献指南 / Contributing Guide

[English](#english) | [中文](#chinese)

---

## English

Thank you for your interest in contributing to RMUC Custom Client UI!

### Development Setup

1. **Fork and clone**
   ```bash
   git clone https://github.com/YOUR_USERNAME/rmuc-custom-client-ui.git
   cd rmuc-custom-client-ui
   ```

2. **Install dependencies**
   ```bash
   npm ci
   ```

3. **Create a feature branch**
   ```bash
   git checkout -b feature/my-amazing-feature
   ```

### Development Workflow

1. **Make your changes**
   - Follow existing code style and patterns
   - Add tests for new features
   - Update documentation if needed

2. **Run checks locally**
   ```bash
   npm run lint          # ESLint
   npx tsc -b            # TypeScript type check
   npm test              # Unit tests
   npm run verify:all    # All verification scripts
   ```

3. **Commit your changes**
   ```bash
   git add .
   git commit -m "feat: add amazing feature"
   ```

### Commit Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` — New feature
- `fix:` — Bug fix
- `docs:` — Documentation changes
- `test:` — Test additions or changes
- `refactor:` — Code refactoring (no functional change)
- `chore:` — Build scripts, dependencies, tooling
- `perf:` — Performance improvements
- `style:` — Code style changes (formatting, etc.)

**Examples:**
```bash
feat: add robot position tracking panel
fix: correct GameStatus phase mapping
docs: update protocol verification status
test: add normalizer unit tests for Event message
refactor: extract MQTT client configuration
```

### Code Standards

1. **TypeScript**
   - Use strict mode — no `any` types
   - Add explicit return types for exported functions
   - Document complex logic with comments

2. **React Components**
   - Use functional components with hooks
   - Extract reusable logic into custom hooks
   - Keep components focused (single responsibility)

3. **State Management**
   - Use Zustand stores for global state
   - Keep store slices small and focused
   - Document state shape with TypeScript interfaces

4. **Protocol Code**
   - Never bypass safety constraints (see README § Safety Constraints)
   - Add verification evidence for protocol changes
   - Update status tracking files when confirming protocol details

### What NOT to Change

Before making changes, read [docs/team/WHAT_NOT_TO_CHANGE.md](docs/team/WHAT_NOT_TO_CHANGE.md). These areas have frozen contracts:

- UI state shape (breaking changes blocked until v6.0)
- Zustand store interfaces
- Adapter return types
- Core protocol abstractions

### Pull Request Process

1. **Update documentation**
   - Add entries to relevant docs if protocol-related
   - Update IMPROVEMENT_PLAN.md if completing a planned task

2. **Ensure CI passes**
   - All lint, type check, and test suites must pass
   - Verification scripts must complete successfully

3. **Create PR**
   - Use a clear, descriptive title
   - Reference related issues with `Fixes #123` or `Closes #456`
   - Describe what changed and why
   - Add screenshots for UI changes

4. **Code review**
   - Address reviewer feedback
   - Keep discussion focused and respectful
   - Update PR description if scope changes

### Testing Guidelines

1. **Unit Tests**
   - Test pure functions (normalizers, mappers, validators)
   - Use vitest for all tests
   - Aim for >80% coverage on new code

2. **Protocol Tests**
   - Add test cases for every new normalizer
   - Test both valid and invalid input
   - Verify edge cases (null, undefined, wrong types)

3. **Integration Tests**
   - Test adapter → store → UI data flow
   - Verify mode switching (mock / dev_official / official_locked)

### Getting Help

- **Questions?** Open a [Discussion](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions)
- **Bug report?** Open an [Issue](https://github.com/JFCY2718/rmuc-custom-client-ui/issues)
- **Feature idea?** Discuss first, then open an Issue

---

## 中文

感谢你对 RMUC 自定义客户端 UI 的贡献兴趣！

### 开发环境设置

1. **Fork 并克隆**
   ```bash
   git clone https://github.com/YOUR_USERNAME/rmuc-custom-client-ui.git
   cd rmuc-custom-client-ui
   ```

2. **安装依赖**
   ```bash
   npm ci
   ```

3. **创建特性分支**
   ```bash
   git checkout -b feature/my-amazing-feature
   ```

### 开发流程

1. **进行修改**
   - 遵循现有代码风格和模式
   - 为新功能添加测试
   - 必要时更新文档

2. **本地运行检查**
   ```bash
   npm run lint          # ESLint 检查
   npx tsc -b            # TypeScript 类型检查
   npm test              # 单元测试
   npm run verify:all    # 全部验证脚本
   ```

3. **提交更改**
   ```bash
   git add .
   git commit -m "feat: 添加惊艳功能"
   ```

### Commit 规范

遵循 [Conventional Commits](https://www.conventionalcommits.org/)：

- `feat:` — 新功能
- `fix:` — Bug 修复
- `docs:` — 文档变更
- `test:` — 测试相关
- `refactor:` — 重构（无功能变更）
- `chore:` — 构建脚本、依赖、工具链
- `perf:` — 性能优化
- `style:` — 代码格式（不影响逻辑）

**示例：**
```bash
feat: 添加机器人位置追踪面板
fix: 修正 GameStatus 阶段映射
docs: 更新协议验证状态
test: 为 Event 消息添加 normalizer 单元测试
refactor: 提取 MQTT 客户端配置
```

### 代码规范

1. **TypeScript**
   - 使用严格模式 — 禁止 `any` 类型
   - 为导出函数添加显式返回类型
   - 用注释记录复杂逻辑

2. **React 组件**
   - 使用函数组件 + Hooks
   - 提取可复用逻辑到自定义 Hook
   - 保持组件专注（单一职责）

3. **状态管理**
   - 全局状态使用 Zustand store
   - 保持 store 切片小而专注
   - 用 TypeScript 接口记录状态形状

4. **协议代码**
   - 绝不绕过安全约束（见 README § 安全约束）
   - 为协议变更添加验证证据
   - 确认协议细节时更新状态跟踪文件

### 不要改动的部分

修改前请阅读 [docs/team/WHAT_NOT_TO_CHANGE.md](docs/team/WHAT_NOT_TO_CHANGE.md)。以下区域有冻结契约：

- UI 状态形状（破坏性变更阻塞至 v6.0）
- Zustand store 接口
- Adapter 返回类型
- 核心协议抽象

### Pull Request 流程

1. **更新文档**
   - 如涉及协议，添加条目到相关文档
   - 如完成计划任务，更新 IMPROVEMENT_PLAN.md

2. **确保 CI 通过**
   - 所有 lint、类型检查、测试套件必须通过
   - 验证脚本必须成功完成

3. **创建 PR**
   - 使用清晰、描述性的标题
   - 用 `Fixes #123` 或 `Closes #456` 引用相关 issue
   - 描述改了什么、为什么改
   - UI 变更附上截图

4. **代码评审**
   - 回应评审者反馈
   - 保持讨论专注、尊重
   - 如范围变化，更新 PR 描述

### 测试指南

1. **单元测试**
   - 测试纯函数（normalizers、mappers、validators）
   - 所有测试使用 vitest
   - 新代码力争 >80% 覆盖率

2. **协议测试**
   - 每个新 normalizer 添加测试用例
   - 测试有效和无效输入
   - 验证边界情况（null、undefined、错误类型）

3. **集成测试**
   - 测试 adapter → store → UI 数据流
   - 验证模式切换（mock / dev_official / official_locked）

### 获取帮助

- **有疑问？** 开一个 [Discussion](https://github.com/JFCY2718/rmuc-custom-client-ui/discussions)
- **Bug 报告？** 开一个 [Issue](https://github.com/JFCY2718/rmuc-custom-client-ui/issues)
- **功能建议？** 先讨论，然后开 Issue

---

**谢谢你的贡献！ / Thank you for contributing!**
