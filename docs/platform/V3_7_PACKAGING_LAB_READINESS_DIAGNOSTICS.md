# v3.7 Packaging + Lab Readiness + Diagnostics Export

> 最后更新：v3.7.0

## v3.7 做了什么

v3.7 合并了原计划中的 3 个阶段，建立了 Tauri 打包环境检查、实验室测试前置清单、诊断导出能力、发布前 QC 汇总脚本。

### 具体交付

#### A. Tauri packaging / build environment QC

1. **tauri-build-env-qc.mjs** — Tauri 构建环境 QC 脚本
2. **release-sanity-qc.mjs** — 发布前 sanity check 脚本

#### B. Diagnostics export

3. **diagnosticsExport.ts** — 诊断导出工具（snapshot / JSON / summary）
4. **diagnosticsSelfTest.ts** — 诊断自测工具（覆盖所有 category）
5. **DiagnosticsPanel.tsx 增强** — 新增 Export JSON / Copy Summary 按钮

#### C. Lab readiness checklist

6. **LAB_TEST_READINESS_CHECKLIST.md** — 实验室测试前置清单
7. **DESKTOP_PACKAGING_QC.md** — 桌面打包 QC 文档
8. **RELEASE_SANITY_CHECK.md** — 发布前 sanity check 文档

#### D. Lab readiness UI summary

9. **ConfigPanel.tsx 增强** — 新增 Lab Readiness / Release QC 折叠区

#### E. 聚合 QC 脚本

10. **full-local-qc-summary.mjs** — 完整本地 QC 汇总脚本

#### F. 文档

11. **V3_7_PACKAGING_LAB_READINESS_DIAGNOSTICS.md** — 本文档
12. **PROTOCOL_GAP_REGISTER.md** — 更新 v3.7 状态
13. **README.md** — 更新 v3.7 说明

## Tauri build env QC

`scripts/qc/tauri-build-env-qc.mjs` 检查：

- node / npm 可用性
- rustc / cargo 可用性（WARNING only）
- webkit2gtk-4.1 / javascriptcoregtk-4.1 可用性（WARNING only）
- src-tauri/ 基础文件完整性
- package.json 中 tauri:dev / tauri:build 脚本

**Rust/Cargo/WebKitGTK 缺失只输出 WARNING，不失败。**

## Diagnostics export

`src/state/diagnostics/diagnosticsExport.ts` 提供：

- `createDiagnosticsSnapshot(events)` — 创建 snapshot
- `exportDiagnosticsAsJson(events)` — 导出 JSON string
- `createDiagnosticsSummary(events)` — 创建摘要

`src/state/diagnostics/diagnosticsSelfTest.ts` 提供：

- `createDemoDiagnosticsBatch()` — 覆盖所有 8 个 category

**不引入新依赖，不写文件系统。**

## Lab readiness checklist

`docs/qc/LAB_TEST_READINESS_CHECKLIST.md` 列出：

- 10 项 lab test 前必须确认的检查项
- 7 个手动测试步骤
- 明确禁止事项

**当前所有检查项均为未确认或需手动验证。**

## Release sanity QC

`scripts/qc/release-sanity-qc.mjs` 检查：

- 关键文档存在性
- README 包含比赛警告
- 关键组件存在性
- topics.ts 安全检查

## 为什么仍不运行真实网络

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNVERIFIED
3. **Proto 未确认** — 没有官方 .proto 文件
4. **安全第一** — 先建立 QC 体系，再考虑实现

## 为什么 tauri:dev / tauri:build 不作为本版本强制通过项

1. **系统依赖** — Rust/Cargo/WebKitGTK 需要手动安装
2. **平台差异** — 不同 OS 依赖不同
3. **渐进式** — 先验证 QC 体系，再验证构建
4. **不破坏版本** — 缺失依赖只记录 warning

## 下一步 v3.8

v3.8 可选择：

1. **如果环境具备，执行 Tauri build 手动验证**
2. **实现 gated Rust socket lab implementation**
3. **HEVC 解码方案评估**

## 当前仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNVERIFIED
3. **Proto 未确认** — 没有官方 .proto 文件
4. **Rust commands 只有 dry-run** — 不连接真实网络
5. **HEVC 解码未实现** — 只做规划
6. **真实网络未连接** — 不连接 MQTT broker 或 UDP 端口
