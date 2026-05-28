# v4.4 Official Topic Evidence + Lab Unlock Criteria

> v4.4.0

## v4.4 做了什么

v4.4 建立了 official topic 证据链管理和 READY_FOR_LAB_TEST 解锁条件代码化。

### 具体交付

#### A. Topic Evidence Register

1. **OFFICIAL_TOPIC_EVIDENCE_REGISTER.md** — 37 条消息的 topic 证据登记表
2. **TOPIC_GAP_ACTION_PLAN.md** — topic 缺口分析与行动计划

#### B. Lab Unlock Criteria

3. **READY_FOR_LAB_TEST_CRITERIA.md** — 10 项解锁条件定义
4. **officialReadiness.ts** — 新增 `getOfficialUnlockCriteriaReport()` 函数

#### C. Evidence Fields

5. **topicRegistry.ts** — 新增 `evidenceStatus` / `evidenceSource` 字段
6. **ratePolicy.ts** — 新增 `evidenceStatus` / `evidenceSource` 字段

#### D. Verification Scripts

7. **verify-topic-evidence-register.mjs** — topic 证据表验证
8. **verify-lab-unlock-criteria.mjs** — 解锁条件验证
9. **verify-topic-registry-safety.mjs** — topic 注册表安全验证

#### E. UI

10. **ConfigPanel.tsx** — 新增 "Official Lab Unlock Criteria" 摘要区域

#### F. Documentation

11. **V4_4_OFFICIAL_TOPIC_EVIDENCE_UNLOCK_CRITERIA.md** — 本文档
12. **OFFICIAL_TOPIC_CONFIRMATION_NOTES.md** — 增加 topic evidence register 链接

### 新增 npm scripts

```bash
npm run official:topic-evidence    # topic 证据表验证
npm run official:unlock-criteria   # 解锁条件验证
npm run official:topic-safety      # topic 注册表安全验证
```

### 当前为什么仍 LOCKED

| 条件 | 状态 | 说明 |
|------|------|------|
| topicStatus 全部 CONFIRMED | ❌ | 所有 topic 为 UNKNOWN |
| QoS 已确认 | ❌ | PDF 未提供 |
| frequency 已确认 | ❌ | PDF 未提供 |
| official proto 已附加 | ❌ | 只有 official-candidate |
| Lab Gate 手动开启 | ❌ | 默认 enabled=false |

### 哪些证据缺失

1. **官方 topic 字符串** — PDF 未提供任何 MQTT topic
2. **QoS 级别** — PDF 未指定
3. **消息频率** — PDF 未指定
4. **broker transport** — MQTT TCP / WebSocket 未确认

### 为什么仍不更新 topics.ts

1. 没有官方 topic 字符串
2. message name ≠ MQTT topic
3. dev placeholder topics 是推测
4. Can Update topics.ts? = NO（全部 37 条）

### 为什么仍不连接 MQTT / UDP

1. topic 未确认 — 不知道订阅哪个 topic
2. QoS 未确认 — 不知道用什么 QoS
3. broker 未确认 — 不知道连接哪个 broker
4. canConnectOfficial = false — OfficialLocked 继续锁定

### 下一步 v4.5

- 如果 topic 证据补齐：进入 Topic Confirmation Patch
- 否则：先做 Integrated Desktop Lab Candidate QC

### 当前仍不能用于比赛

1. **Official Locked** — canConnectOfficial=false
2. **Topic 未确认** — 所有 topic 为 UNKNOWN
3. **Proto 未确认** — 只有 official-candidate
4. **Codec 未正式** — 不替换 PlaceholderProtoCodec
5. **Mapper 未正式** — 所有映射为 candidate-only
6. **HEVC 解码未实现**
7. **真实网络未连接**
