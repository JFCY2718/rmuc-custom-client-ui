# RMUC Custom Client UI - Handoff to Next Session

> 最后更新：v5.4.6

## Current Version

* 当前最新 tag：v5.4.6
* 当前分支：main
* 远程：origin/main (https://github.com/JFCY2718/rmuc-custom-client-ui.git)
* 工作区预期：clean

## Current Status Summary

v5.4.0 已完成 Controlled Real Read-Only Lab Execution：

* 用户已提供授权语句 ✅
* 授权语句验证模型
* 受控真实执行计划
* 执行指南
* Lab Token 设置指南
* 手动执行清单
* 安全规则
* UI 显示授权已接收
* 自动化流程不执行真实网络（真实网络操作必须由人工手动执行）
* 真实网络必须由用户手动触发
* 仍不能比赛
* canConnectOfficial 仍 false
* OfficialLocked 仍锁定

v5.3.1 已完成 Operator Review + UI Freeze Acceptance Pack：

* UI 第一阶段完成
* UI Freeze Acceptance Pack 通过
* No real network UI safety checklist 通过
* no real network execution — 仍不得默认真实联网
* v5.4 需要用户授权实验室环境
* 没有授权不得真实 MQTT
* 没有授权不得真实 UDP
* 没有授权不得 HEVC decode
* READY_FOR_LAB_TEST 仍不得通过
* 6001 是 SOURCE_UNKNOWN，不是 official

v5.3.0 已完成 Combined Manual Lab Dry-Run + Controlled Read-Only Candidate：

* Combined Manual Lab Read-Only Candidate 文档
* Dry-Run Preview 模型
* Controlled Read-Only Lab 模型
* Controlled Read-Only Diagnostics 模型
* Controlled Read-Only Candidate dry-run plan
* Authorization checklist preview
* Session manifest preview
* Diagnostics preview
* MQTT GameStatus read-only candidate prepared but disabled
* UDP 3334 receive-only candidate prepared but disabled
* 6001 SOURCE_UNKNOWN
* MQTT publish = forbidden
* HEVC decode = forbidden
* Competition use = forbidden
* canConnectOfficial 仍 false
* canOpenNetworkSockets 仍 false
* canUseInCompetition 仍 false
* OfficialLocked 仍锁定
* 不能用于比赛
* No real network execution during development
* 真实测试需要用户明确授权后由人工触发

## Completed Major Milestones

| 版本 | 摘要 |
|------|------|
| v1.0.0 | UI 客户端壳基线版 |
| v1.1.0 | GameState 统一状态模型骨架 |
| v1.2.0 | Mock 数据迁移到 GameState |
| v1.3.0 | CommandIntent 命令映射调度骨架 |
| v1.4.0 | MQTT / ProtoBuf 占位层 |
| v1.5.0 | 官方 topic 审计状态 |
| v1.6.0 | ProtoBuf 工作流 scaffold |
| v1.7.0 | GameState 全局状态扩展 |
| v1.8.0 | Dev Protocol Integration（FakeMqttClient） |
| v2.0.0 | Minimal Client Runtime（Mock/DevOfficial/OfficialLocked） |
| v2.1.0 | Official Protocol Asset Grounding |
| v2.2.0 | Communication Protocol V1.3.1 提取 |
| v2.3.0 | 37 个 ProtoBuf message 字段审计 |
| v2.4.0 | ProtoBuf 工具链策略（protobufjs） |
| v2.5.0 | Dev proto candidate + local verification |
| v2.6.0 | Dev binary protocol integration |
| v2.7.0 | Dev mapper coverage（13 个消息映射） |
| v2.8.0 | Command binary publish（5 个命令） |
| v2.9.0 | Official topic readiness / rate guard |
| v3.0.0 | Official adapter lab gate |
| v3.1.0 | MQTT client evaluation（lab-disabled） |
| v3.2.0 | Tauri bridge feasibility scaffold |
| v3.3.0 | Tauri minimal desktop shell |
| v3.4.0 | Tauri network bridge dry-run channels |
| v3.5.0 | Video stream state placeholder（UDP 3334 / HEVC） |
| v3.6.0 | Desktop runtime guards + diagnostics |
| v3.7.0 | Packaging / lab readiness / diagnostics export |
| v3.8.0 | Gated Rust networking scaffold（UDP bind / TCP connect） |
| v3.9.0 | Manual lab harness + Tauri env fix guide |
| v4.0.0 | Tauri runtime validation + Desktop RC Gate |
| v4.1.0 | Tauri build passed（.deb / .rpm / .AppImage） |
| v4.2.0 | Official confirmation matrix + official-candidate schema |
| v4.3.0 | Official-candidate codec + mapper candidate |
| v4.4.0 | Official topic evidence + lab unlock criteria |
| v4.5.0 | Locked desktop lab candidate release |
| v4.6.0 | Demo / review candidate polish |
| v4.7.0 | UI/UX freeze + team handoff candidate |
| v5.0.0 | Official topic / proto evidence patch |
| v5.0.1 | Evidence gap closure + v5.1 entry gate |
| v5.0.2 | Evidence correction patch |
| v5.1.0 | Official schema alignment + readiness UI candidate |
| v5.2.0 | Manual MQTT + UDP video lab candidate planning |
| v5.2.1 | Manual lab authorization gate |
| v5.3.0 | Combined manual lab dry-run + controlled read-only candidate |
| v5.3.1 | Operator review + UI freeze acceptance pack |
| v5.4.0 | Controlled real read-only lab execution（用户已授权） |
| v5.4.1 | Handoff / no-real-network wording fix |
| v5.4.2 | Operator HUD layout preview |
| v5.4.3 | Operator HUD data binding + mock match state |
| v5.4.4 | Operator HUD scenario playback + preset polish |
| v5.4.5 | Operator review / HUD usability acceptance |
| v5.4.6 | Operator feedback triage + HUD usability fix plan |

## Absolute Safety Rules

新会话必须遵守：

* 不修改 `src/protocol/topics.ts`，除非有官方来源
* 不解锁 OfficialLocked（canConnectOfficial 必须为 false）
* 不替换 PlaceholderProtoCodec 为正式实现
* 不把 dev proto 当 official proto
* 不把 official-candidate proto 当 official proto
* 不把 UNKNOWN topic 当 official topic
* 不默认打开 UDP/TCP socket
* 不默认执行 `UdpSocket::bind`
* 不默认执行 `TcpStream::connect`
* 不自动连接官方服务器
* 不做真实 HEVC 解码
* 所有真实网络只能 manual-only，并要求 `RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY`

## Key v5.4.6 Files

```
docs/operator/OPERATOR_FEEDBACK_RESULT_V5_4_6.md                     — Operator Feedback Result 模板
docs/operator/HUD_USABILITY_ISSUE_REGISTER_V5_4_6.md                 — HUD Usability Issue Register
docs/operator/HUD_USABILITY_FIX_PLAN_V5_4_6.md                       — HUD Usability Fix Plan
docs/operator/PRESET_FEEDBACK_SUMMARY_V5_4_6.md                      — Preset Feedback Summary
docs/operator/ALERT_PRIORITY_FEEDBACK_SUMMARY_V5_4_6.md              — Alert Priority Feedback Summary
docs/release/V5_4_6_OPERATOR_FEEDBACK_TRIAGE_HUD_FIX_PLAN.md         — Release 文档
docs/official/v5/V5_4_6_OPERATOR_FEEDBACK_TRIAGE_HUD_FIX_PLAN.md     — Official v5 文档
src/ui/operatorHud/operatorHudFeedbackTriage.ts                      — Feedback Triage 模型
src/ui/operatorHud/operatorHudIssueRegister.ts                       — Issue Register 模型
src/ui/operatorHud/operatorHudFixPlan.ts                             — Fix Plan 模型
scripts/review/verify-v5-4-6-feedback-triage-docs.mjs                — Feedback Triage Docs QC
scripts/review/verify-v5-4-6-feedback-triage-models.mjs              — Feedback Triage Models QC
scripts/review/verify-v5-4-6-no-real-network-no-fake-feedback.mjs    — No Real Network + No Fake Feedback QC
```

## Key v5.4.5 Files

```
docs/operator/HUD_USABILITY_ACCEPTANCE_PACK_V5_4_5.md                 — HUD Usability Acceptance Pack
docs/operator/OPERATOR_5_MINUTE_DEMO_SCRIPT_V5_4_5.md                 — 5-Minute Demo Script
docs/operator/SCENARIO_PLAYBACK_ACCEPTANCE_CHECKLIST_V5_4_5.md        — Scenario Playback Acceptance Checklist
docs/operator/PRESET_SELECTION_GUIDE_V5_4_5.md                        — Preset Selection Guide
docs/operator/ALERT_PRIORITY_REVIEW_CHECKLIST_V5_4_5.md               — Alert Priority Review Checklist
docs/operator/HUD_SCREENSHOT_CHECKLIST_V5_4_5.md                      — HUD Screenshot Checklist
docs/operator/OPERATOR_FEEDBACK_FORM_V5_4_5.md                        — Operator Feedback Form
docs/release/V5_4_5_OPERATOR_REVIEW_HUD_USABILITY_ACCEPTANCE.md       — Release 文档
docs/official/v5/V5_4_5_OPERATOR_REVIEW_HUD_USABILITY_ACCEPTANCE.md   — Official v5 文档
src/ui/operatorHud/operatorHudUsabilityReview.ts                      — Usability Review 模型
src/ui/operatorHud/operatorHudAcceptanceCriteria.ts                    — Acceptance Criteria 模型
src/ui/operatorHud/operatorHudFeedbackForm.ts                          — Feedback Form 模型
scripts/review/verify-v5-4-5-operator-usability-docs.mjs               — Operator Usability Docs QC
scripts/review/verify-v5-4-5-usability-review-models.mjs               — Usability Review Models QC
scripts/review/verify-v5-4-5-no-real-network.mjs                      — No Real Network QC
```

## Key v5.4.4 Files

```
src/ui/operatorHud/operatorHudScenarioPlayback.ts                    — Scenario Playback 控制模型
src/ui/operatorHud/operatorHudTimeline.ts                            — Mock Timeline 模型
src/ui/operatorHud/operatorHudAlertPriority.ts                       — Alert Priority 模型
src/ui/operatorHud/operatorHudPresetReview.ts                        — Preset Review 模型
docs/ui/OPERATOR_HUD_SCENARIO_PLAYBACK_PLAN.md                      — Scenario Playback Plan
docs/ui/OPERATOR_HUD_TIMELINE_MODEL.md                              — Timeline Model 文档
docs/ui/OPERATOR_HUD_ALERT_PRIORITY_RULES.md                        — Alert Priority Rules 文档
docs/ui/OPERATOR_HUD_PRESET_REVIEW_GUIDE.md                         — Preset Review Guide 文档
docs/release/V5_4_4_OPERATOR_HUD_SCENARIO_PLAYBACK_PRESET_POLISH.md  — Release 文档
docs/official/v5/V5_4_4_OPERATOR_HUD_SCENARIO_PLAYBACK_PRESET_POLISH.md — Official v5 文档
scripts/review/verify-v5-4-4-scenario-playback.mjs                   — Scenario Playback QC
scripts/review/verify-v5-4-4-alert-priority-preset-review.mjs        — Alert Priority + Preset Review QC
scripts/review/verify-v5-4-4-no-real-network.mjs                     — No Real Network QC
```

## Key v5.4.3 Files

```
src/ui/operatorHud/operatorHudMockState.ts                           — Mock Match State 模型
src/ui/operatorHud/operatorHudDataBinding.ts                         — HUD Data Binding 模型
src/ui/operatorHud/operatorHudAlerts.ts                              — Alert 模型
src/ui/operatorHud/operatorHudMockScenarios.ts                       — Mock Scenarios 模型
docs/ui/OPERATOR_HUD_DATA_BINDING_PLAN.md                           — Data Binding Plan
docs/ui/OPERATOR_HUD_MOCK_MATCH_STATE.md                            — Mock Match State 文档
docs/ui/OPERATOR_HUD_ALERT_MODEL.md                                 — Alert Model 文档
docs/release/V5_4_3_OPERATOR_HUD_DATA_BINDING_MOCK_STATE.md         — Release 文档
docs/official/v5/V5_4_3_OPERATOR_HUD_DATA_BINDING_MOCK_STATE.md     — Official v5 文档
scripts/review/verify-v5-4-3-hud-mock-state.mjs                     — HUD Mock State QC
scripts/review/verify-v5-4-3-hud-data-binding.mjs                   — HUD Data Binding QC
scripts/review/verify-v5-4-3-no-real-network.mjs                    — No Real Network QC
```

## Key v5.4.2 Files

```
docs/ui/OPERATOR_HUD_LAYOUT_PREVIEW_PLAN.md                         — Operator HUD Layout Preview Plan
docs/ui/OPERATOR_HUD_LAYOUT_PRESET_SCHEMA.md                        — Layout Preset Schema
docs/ui/OPERATOR_HUD_FRAME_SCENE_MODEL.md                           — Frame / Scene Model
docs/ui/DIAGNOSTICS_REPLAY_PREVIEW_PLAN.md                          — Diagnostics Replay Preview Plan
docs/research/NUAA_RM_UI_DESIGNER_REFERENCE_STUDY.md                — 南航参考研究
docs/release/V5_4_2_OPERATOR_HUD_LAYOUT_PREVIEW.md                  — Release 文档
docs/official/v5/V5_4_2_OPERATOR_HUD_LAYOUT_PREVIEW.md              — Official v5 文档
src/ui/operatorHud/operatorHudLayout.ts                              — HUD Layout 模型
src/ui/operatorHud/operatorHudPresets.ts                             — HUD Presets 模型
src/ui/operatorHud/operatorHudScenes.ts                             — HUD Scenes 模型
src/ui/operatorHud/operatorHudDiagnosticsReplay.ts                   — Diagnostics Replay 模型
src/components/OperatorHudPreview/OperatorHudPreview.tsx              — Operator HUD Preview 组件
scripts/review/verify-v5-4-2-operator-hud-preview.mjs                — Operator HUD Preview QC
scripts/review/verify-v5-4-2-no-gpl-copy-no-real-network.mjs        — No GPL Copy + No Real Network QC
```

## Key v5.4 Files

```
docs/lab/v5.4/CONTROLLED_REAL_EXECUTION_GUIDE.md                  — Controlled Real Execution Guide
docs/lab/v5.4/LAB_TOKEN_SETUP_GUIDE.md                            — Lab Token Setup Guide
docs/lab/v5.4/MANUAL_EXECUTION_CHECKLIST.md                       — Manual Execution Checklist
docs/lab/v5.4/CONTROLLED_REAL_SAFETY_RULES.md                     — Safety Rules
docs/release/V5_4_CONTROLLED_REAL_READ_ONLY_LAB_EXECUTION.md      — Release 文档
docs/official/v5/V5_4_CONTROLLED_REAL_READ_ONLY_LAB_EXECUTION.md  — Official v5 文档
src/protocol/official/labAuthorizationVerifier.ts                  — Authorization Verifier
src/protocol/official/controlledRealExecution.ts                   — Controlled Real Execution
src/protocol/official/controlledRealDiagnostics.ts                 — Controlled Real Diagnostics
scripts/lab/verify-v5-4-controlled-real.mjs                        — Controlled Real QC
scripts/lab/verify-v5-4-authorization.mjs                          — Authorization QC
```

## Key v5.3.1 Files

```
docs/lab/v5.3.1/UI_FREEZE_ACCEPTANCE_PACK.md                        — UI Freeze Acceptance Pack
docs/operator/OPERATOR_REVIEW_GUIDE_V5_3_1.md                       — Operator Review Guide
docs/review/UI_SCREENSHOT_CHECKLIST_V5_3_1.md                       — Screenshot Checklist
docs/review/NO_REAL_NETWORK_UI_SAFETY_CHECKLIST_V5_3_1.md           — No-Real-Network UI Safety Checklist
docs/team/V5_3_1_TEAMMATE_HANDOFF_CHECKLIST.md                      — Teammate Handoff Checklist
docs/release/V5_3_1_OPERATOR_REVIEW_UI_FREEZE.md                    — Release 文档
docs/official/v5/V5_3_1_OPERATOR_REVIEW_UI_FREEZE.md                — Official v5 文档
scripts/review/verify-v5-3-1-ui-freeze-acceptance.mjs                — UI Freeze Acceptance QC
scripts/review/verify-v5-3-1-operator-handoff.mjs                    — Operator Handoff QC
scripts/review/verify-v5-3-1-no-real-network-ui.mjs                  — No Real Network UI QC
```

## Key v5.3 Files

```
docs/lab/v5.3/COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md             — Combined Manual Lab Read-Only Candidate 文档
docs/release/V5_3_COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md         — Release 文档
docs/official/v5/V5_3_COMBINED_MANUAL_LAB_READONLY_CANDIDATE.md     — Official v5 文档
docs/lab/dry-run/DRY_RUN_UX_POLISH_V5_3.md                         — Dry-Run UX Polish 文档
docs/lab/dry-run/DRY_RUN_SESSION_PREVIEW_GUIDE.md                   — Session Preview Guide
docs/lab/dry-run/DRY_RUN_CHECKLIST_PREVIEW_GUIDE.md                 — Checklist Preview Guide
docs/lab/dry-run/DRY_RUN_DIAGNOSTICS_PREVIEW_GUIDE.md               — Diagnostics Preview Guide
docs/lab/controlled-readonly/MQTT_READONLY_CONTROLLED_TEST_RUNBOOK.md — MQTT Read-Only Runbook
docs/lab/controlled-readonly/UDP_3334_RECEIVE_ONLY_CONTROLLED_TEST_RUNBOOK.md — UDP 3334 Runbook
docs/lab/controlled-readonly/CONTROLLED_READONLY_ROLLBACK_PLAN.md    — Rollback Plan
docs/lab/controlled-readonly/CONTROLLED_READONLY_FAILURE_MODES.md    — Failure Modes
src/protocol/official/labDryRunPreview.ts                            — Dry-Run Preview 模型
src/protocol/official/controlledReadOnlyLab.ts                       — Controlled Read-Only Lab 模型
src/protocol/official/controlledReadOnlyDiagnostics.ts               — Controlled Read-Only Diagnostics 模型
src/protocol/official/controlledReadOnlyCandidate.ts                 — Controlled Read-Only Candidate dry-run plan
scripts/lab/verify-v5-3-combined-candidate.mjs                       — Combined Candidate 检查脚本
scripts/lab/verify-v5-3-dry-run-preview.mjs                          — Dry-Run Preview 检查脚本
scripts/lab/verify-v5-3-controlled-readonly.mjs                      — Controlled Read-Only 检查脚本
scripts/lab/verify-v5-3-no-real-network.mjs                          — No Real Network 检查脚本
```

## Key v5.2.1 Files

```
docs/lab/v5.2.1/MANUAL_LAB_AUTHORIZATION_GATE.md                   — Manual Lab Authorization Gate 文档
docs/lab/authorization/MANUAL_LAB_AUTHORIZATION_CHECKLIST.md        — Manual Lab Authorization Checklist
docs/lab/session/LAB_SESSION_MANIFEST_TEMPLATE.md                   — Lab Session Manifest Template
src/protocol/official/manualLabAuthorization.ts                     — Manual Lab Authorization 状态模型
scripts/lab/verify-v5-2-1-authorization-gate.mjs                    — Authorization Gate 检查脚本
scripts/lab/verify-v5-2-1-no-authorization-no-network.mjs           — No Authorization No Network 检查脚本
scripts/lab/verify-v5-2-1-session-manifest.mjs                      — Session Manifest 检查脚本
```

## Key v5.2 Files

```
docs/official/v5/V5_2_MANUAL_MQTT_UDP_LAB_CANDIDATE_PLANNING.md     — Manual Lab Planning 文档
docs/lab/v5.2/MQTT_MANUAL_LAB_RUNBOOK.md                            — MQTT Manual Lab Runbook
docs/lab/v5.2/UDP_3334_MANUAL_LAB_RUNBOOK.md                        — UDP 3334 Manual Lab Runbook
docs/lab/v5.2/NO_REAL_NETWORK_SAFETY_RULES.md                       — No Real Network Safety Rules
docs/lab/diagnostics/LAB_DIAGNOSTICS_EXPORT_SCHEMA_V5_2.md          — Lab Diagnostics Export Schema
src/protocol/official/manualLabReadiness.ts                         — Manual Lab Readiness 状态模型
src/protocol/official/manualLabDiagnostics.ts                       — Manual Lab Diagnostics 导出模型
scripts/official/verify-v5-2-manual-lab-planning.mjs                — Manual Lab Planning 检查脚本
scripts/lab/verify-v5-2-no-real-network.mjs                         — No Real Network 检查脚本
scripts/lab/verify-v5-2-diagnostics-schema.mjs                      — Diagnostics Schema 检查脚本
```

## Key v5.1 Files

```
docs/official/schema-alignment/OFFICIAL_SCHEMA_ALIGNMENT_REPORT_V5_1.md — Schema 对齐报告
src/protocol/official/officialSchemaAlignment.ts                        — Schema 对齐状态模型
scripts/official/verify-v5-1-schema-alignment.mjs                       — Schema 对齐检查脚本
scripts/official/verify-v5-1-readiness-ui.mjs                           — Readiness UI 检查脚本
```

## Key v5.0.2 Files

```
docs/official/v5/V5_0_2_EVIDENCE_CORRECTION_PATCH.md              — 证据纠偏文档
scripts/official/verify-v5-0-2-evidence-correction.mjs             — 证据纠偏检查脚本
```

## Key v5.0.1 Files

```
docs/official/v5/V5_0_1_EVIDENCE_GAP_CLOSURE.md                   — 证据缺口收敛文档（已更新 v5.0.2 纠偏说明）
docs/planning/COMPRESSED_VERSION_ROADMAP.md                        — 压缩路线文档（已更新 v5.0.2）
scripts/official/verify-v5-1-entry-gate.mjs                        — v5.1 入口检查脚本（已更新 v5.0.2）
```

## Key v5.0 Files

```
docs/official/assets/OFFICIAL_ASSET_INVENTORY.md                   — 官方资产清单（更新）
docs/official/topic-evidence/TOPIC_CONFIRMATION_PATCH_V5_0.md      — Topic 证据补丁
docs/official/proto-source/OFFICIAL_PROTO_SOURCE_REPORT_V5_0.md    — Proto 来源报告
src/protocol/official/officialEvidenceStatus.ts                    — Official Evidence Status 状态模型
scripts/official/verify-official-topic-patch.mjs                   — Topic patch 验证脚本
scripts/official/verify-official-proto-source.mjs                  — Proto source 验证脚本
scripts/official/verify-v5-evidence-patch.mjs                      — Evidence patch 验证脚本
docs/release/V5_0_OFFICIAL_TOPIC_PROTO_EVIDENCE_PATCH.md           — v5.0 版本说明
```

## Key v4.7 Files

```
docs/team/TEAM_HANDOFF_GUIDE.md                                    — 团队交接指南
docs/team/LOCAL_SETUP_FOR_TEAMMATES.md                             — 本地环境配置
docs/team/DEMO_FLOW_FOR_REVIEW.md                                  — 演示流程指南
docs/team/KNOWN_LIMITATIONS.md                                     — 已知限制
docs/team/WHAT_NOT_TO_CHANGE.md                                    — 禁止修改清单
docs/team/UI_UX_FREEZE_NOTES.md                                    — UI/UX 冻结说明
scripts/team/verify-team-handoff.mjs                               — 团队交接验证脚本
```

## Key v4.6 Files

```
src/state/review/reviewCandidateStatus.ts                          — ReviewCandidateStatus 状态模型
docs/review/DEMO_REVIEW_SCRIPT.md                                  — 演示脚本
docs/review/REVIEWER_CHECKLIST.md                                  — 审查清单
docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md                      — 已知限制
docs/release/V4_6_DEMO_REVIEW_CANDIDATE.md                         — v4.6 版本说明
docs/release/ARTIFACT_INTEGRITY_REPORT.md                          — 产物完整性报告
scripts/release/generate-artifact-integrity-report.mjs              — 完整性报告生成
scripts/release/verify-artifact-integrity-report.mjs               — 完整性报告验证
scripts/review/verify-demo-review-candidate.mjs                    — 演示候选验证
scripts/review/review-candidate-summary.mjs                        — 审查候选 QC 汇总
```

## Key v4.5 Files

```
src/state/release/labCandidateStatus.ts                            — LabCandidateStatus 状态模型
docs/release/DESKTOP_LAB_CANDIDATE_MANIFEST.md                     — 候选包清单
docs/release/OPERATOR_DRY_RUN_RUNBOOK.md                           — 操作员 dry-run 手册
docs/release/LOCKED_CANDIDATE_ROLLBACK_AND_RECOVERY.md             — 回滚与恢复指南
docs/release/V4_5_LOCKED_DESKTOP_LAB_CANDIDATE.md                  — v4.5 版本说明
scripts/release/collect-release-artifact-inventory.mjs              — 构建产物清单
scripts/release/verify-locked-lab-candidate.mjs                    — 候选包验证
scripts/release/locked-candidate-qc-summary.mjs                    — QC 汇总
```

## Key v4.4 Files

```
docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md   — topic 证据登记表
docs/official/topic-evidence/TOPIC_GAP_ACTION_PLAN.md              — topic 缺口行动计划
docs/official/confirmation/READY_FOR_LAB_TEST_CRITERIA.md          — 解锁条件定义
src/protocol/official/officialReadiness.ts                         — getOfficialUnlockCriteriaReport()
src/protocol/official/topicRegistry.ts                             — evidenceStatus / evidenceSource
src/protocol/official/ratePolicy.ts                                — evidenceStatus / evidenceSource
scripts/official/verify-topic-evidence-register.mjs                — topic 证据验证
scripts/official/verify-lab-unlock-criteria.mjs                    — 解锁条件验证
scripts/official/verify-topic-registry-safety.mjs                  — topic 安全验证
docs/protocol/V4_4_OFFICIAL_TOPIC_EVIDENCE_UNLOCK_CRITERIA.md     — v4.4 版本说明
```

## Key v4.3 Files

```
src/protocol/protobuf/official-candidate/protobufJsOfficialCandidateCodec.ts    — official-candidate codec
src/protocol/protobuf/official-candidate/createProtobufJsOfficialCandidateCodec.ts — codec 工厂
src/protocol/official/officialCandidateMessageNormalizer.ts                     — official-candidate normalizer
src/protocol/protobuf/protoCodec.ts                                             — ProtoMessageName（25 个）
src/adapters/official/dev/createDevOfficialAdapter.ts                           — 3 种 codec 模式
src/components/ProtocolDebugPanel/ProtocolDebugPanel.tsx                        — 3 种 codec 切换 UI
scripts/official/verify-official-candidate-codec.mjs                            — codec smoke test
scripts/official/verify-official-candidate-binary-flow.mjs                      — binary flow 测试
scripts/official/verify-official-candidate-mapper.mjs                           — mapper 覆盖率测试
docs/protocol/V4_3_OFFICIAL_CANDIDATE_CODEC_MAPPER.md                          — v4.3 版本说明
```

## Key v4.2 Files

```
docs/official/confirmation/OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md  — 40 个消息确认矩阵
docs/official/confirmation/OFFICIAL_TOPIC_CONFIRMATION_NOTES.md      — topic 确认状态说明
docs/official/confirmation/OFFICIAL_PROTO_CONFIRMATION_NOTES.md      — proto 确认状态说明
src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto — 25 个消息 official-candidate schema
src/protocol/protobuf/schema-draft/official-candidate/README.md     — 目录说明
src/protocol/official/officialProtocolStatus.ts                     — 36 个消息核对状态
src/protocol/official/officialReadiness.ts                          — readiness 评估（5 类阻断原因）
src/protocol/official/topicRegistry.ts                              — topic 注册表
scripts/official/verify-official-confirmation-matrix.mjs            — 矩阵验证脚本
scripts/official/verify-official-candidate-proto.mjs                — proto 验证脚本
scripts/official/compare-dev-and-official-candidate-proto.mjs       — schema 比较脚本
docs/protocol/V4_2_OFFICIAL_PROTOCOL_CONFIRMATION.md                — v4.2 版本说明
```

## Key Directories

```
src/protocol/                — 协议层（topics, protobuf, mqtt, commands）
src/state/runtime/           — 运行时状态（officialLabGate, clientRuntime）
src/state/video/             — 视频流状态
src/state/diagnostics/       — 诊断状态
src/platform/tauri/          — Tauri bridge
src-tauri/                   — Rust 后端（lib.rs, commands.rs, network_guard, lab_env）
src-tauri/src/commands.rs    — 17 个 dry-run Tauri commands
scripts/protocol/            — 协议验证脚本
scripts/platform/            — 平台验证脚本
scripts/qc/                  — QC 脚本
scripts/lab/                 — 手动实验室脚本
scripts/official/            — 官方协议确认脚本
docs/official/confirmation/  — 官方确认矩阵和说明
docs/protocol/               — 协议文档
docs/platform/               — 平台文档
docs/lab/                    — 实验室文档
```

## Required Verification Commands

```bash
# Protocol 层
npm run protocol:check
npm run protocol:assets
npm run protocol:field-audit
npm run protocol:dev-proto
npm run protocol:dev-binary-flow
npm run protocol:dev-mapper
npm run protocol:dev-command
npm run protocol:readiness
npm run protocol:lab-gate
npm run protocol:mqtt-eval

# Official 层
npm run official:matrix
npm run official:candidate-proto
npm run official:compare-schema
npm run official:candidate-codec
npm run official:candidate-binary-flow
npm run official:candidate-mapper
npm run official:topic-evidence
npm run official:unlock-criteria
npm run official:topic-safety
npm run official:topic-patch
npm run official:proto-source
node scripts/official/verify-v5-evidence-patch.mjs
node scripts/official/verify-v5-1-entry-gate.mjs

# Release 层
npm run release:artifact-inventory
npm run release:locked-candidate
npm run release:locked-summary
npm run release:artifact-integrity
npm run release:verify-artifact-integrity
npm run review:demo-candidate
npm run review:summary

# Team 层
npm run team:handoff

# Platform 层
npm run platform:tauri-check
npm run platform:tauri-shell
npm run platform:tauri-network
npm run platform:video-scaffold

# QC 层
npm run qc:desktop-runtime
npm run qc:tauri-env
npm run qc:tauri-install-hint
npm run qc:release-sanity
npm run qc:full-local
npm run qc:network-gate
npm run qc:tauri-runtime
npm run qc:desktop-rc-gate
npm run qc:tauri-actual-build

# Lab 层
npm run lab:env-check
npm run lab:preflight

# v5.3 Lab 层
node scripts/lab/verify-v5-3-combined-candidate.mjs
node scripts/lab/verify-v5-3-dry-run-preview.mjs
node scripts/lab/verify-v5-3-controlled-readonly.mjs
node scripts/lab/verify-v5-3-no-real-network.mjs

# 构建
npm run build
```

## Next Recommended Sprint

**v5.4.0 用户已授权，准备进入真实实验室测试。**

建议下一步：

* **用户需要手动执行：**
  1. 设置 RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
  2. 确认本机 IP = 192.168.12.2
  3. 确认 broker 192.168.12.1:3333 可达
  4. 执行 dry-run preflight
  5. 手动触发 MQTT connect
  6. 手动触发 subscribe GameStatus
  7. 记录结果
  8. 导出 diagnostics
  9. 手动断开连接
  10. 清除 RMUC_ALLOW_LAB_NETWORK

* **如果 MQTT 只读测试成功：** 可以进入 UDP 3334 receive-only 测试
* **如果 MQTT/UDP 只读测试都成功：** 可以进入 v5.5.0 HEVC Packet / Decode Preparation
* **如果测试失败：** 记录失败 diagnostics，回滚到 v5.3.1
* 自动化流程不执行真实网络（真实网络操作必须由人工手动执行）
* 所有真实网络必须由用户手动触发

压缩路线详见：[docs/planning/COMPRESSED_VERSION_ROADMAP.md](docs/planning/COMPRESSED_VERSION_ROADMAP.md)

## New Session Boot Instructions

新会话开始时只读取：

1. `docs/HANDOFF_TO_NEXT_SESSION.md`（本文件）
2. `agent 指令文件`（已移除）
3. `README.md`
4. `package.json`
5. `docs/PROTOCOL_GAP_REGISTER.md`
6. `docs/protocol/V4_2_OFFICIAL_PROTOCOL_CONFIRMATION.md`
7. `docs/official/confirmation/OFFICIAL_PROTOCOL_CONFIRMATION_MATRIX.md`
8. `src/protocol/protobuf/schema-draft/official-candidate/rmuc_official_candidate.proto`
9. `src/protocol/official/officialReadiness.ts`

## System Environment Notes

当前系统（Ubuntu 22.04）：
- Node.js v22.22.3 ✅
- npm 10.9.8 ✅
- Rust 1.96.0 ✅（已安装，需 source $HOME/.cargo/env）
- Cargo 1.96.0 ✅
- webkit2gtk-4.1 2.50.4 ✅
- javascriptcoregtk-4.1 2.50.4 ✅
- tauri:build 已验证通过（.deb / .rpm / .AppImage）

QC 脚本中 Rust/Cargo 显示 WARNING 是因为 shell 环境未 source cargo env，实际已安装。
