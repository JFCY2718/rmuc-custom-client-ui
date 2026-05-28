# v3.9 Manual Lab Harness + Tauri Build Environment Fix

> 最后更新：v3.9.0

## v3.9 做了什么

v3.9 建立了"手动实验室网络测试"执行框架和 Tauri 构建环境修复流程。

### 具体交付

#### A. Manual lab harness 文档

1. **MANUAL_LAB_NETWORK_TEST_HARNESS.md** — 手动测试手册
2. **LAB_TEST_LOG_TEMPLATE.md** — 测试日志模板
3. **LAB_NETWORK_ROLLBACK_PLAN.md** — 回滚计划

#### B. Manual lab scripts

4. **manual-lab-env-check.mjs** — 检查 lab 环境变量
5. **manual-lab-preflight.mjs** — 实验室预检

#### C. Tauri build environment fix guide

6. **TAURI_UBUNTU_22_04_SETUP.md** — Ubuntu 22.04 安装指南
7. **tauri-env-install-hint.mjs** — 安装提示脚本

#### D. 文档升级

8. **LAB_TEST_READINESS_CHECKLIST.md 更新** — 增加 manual lab harness 链接
9. **DESKTOP_PACKAGING_QC.md 更新** — 增加 Tauri 环境修复指南
10. **RELEASE_SANITY_CHECK.md 更新** — 增加 lab 脚本检查

#### E. 版本文档

11. **V3_9_MANUAL_LAB_HARNESS_TAURI_ENV.md** — 本文档

## Manual lab harness 的作用

Manual lab harness 提供：

- 手动测试的标准化流程
- 前置条件检查清单
- 测试日志模板
- 回滚计划

**不是自动化测试框架。** 所有真实网络测试必须由操作者手动执行。

## 为什么 lab scripts 不执行真实网络

1. **安全第一** — 自动化真实网络操作风险太高
2. **需要人工确认** — 每次测试都需要操作者确认环境
3. **可追溯性** — 手动测试必须记录日志
4. **回滚能力** — 操作者必须能随时停止

## RMUC_ALLOW_LAB_NETWORK 的作用

环境变量 `RMUC_ALLOW_LAB_NETWORK` 是实验室网络操作的必要条件：

- 值必须严格等于 `I_UNDERSTAND_THIS_IS_LAB_ONLY`
- 默认未设置（disabled）
- 是 LabNetworkUnlockRequest 的必要检查项之一
- 不会自动设置，必须由操作者手动 export

## Tauri Ubuntu 环境修复流程

详见：[TAURI_UBUNTU_22_04_SETUP.md](TAURI_UBUNTU_22_04_SETUP.md)

1. 运行 `npm run qc:tauri-install-hint` 获取建议
2. 按照指南安装 Rust / Cargo / WebKitGTK
3. 运行 `npm run qc:tauri-env` 验证
4. 运行 `npm run build` 确认前端 build
5. 运行 `npm run tauri:dev` 尝试 Tauri 开发模式

## Lab test log / rollback plan

- **测试日志** — 使用 LAB_TEST_LOG_TEMPLATE.md 记录每次测试
- **回滚计划** — 参考 LAB_NETWORK_ROLLBACK_PLAN.md
- **Diagnostics export** — 每次测试前保存

## 下一步 v4.0

v4.0 可选择：

1. **如果环境准备好，可手动运行 tauri:dev**
2. **如果官方 topic/proto 准备好，可进入 official lab candidate**
3. **HEVC 解码方案评估**

## 当前仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNVERIFIED
3. **Proto 未确认** — 没有官方 .proto 文件
4. **Rust socket 代码 gated** — 默认不执行
5. **HEVC 解码未实现** — 只做规划
6. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口
