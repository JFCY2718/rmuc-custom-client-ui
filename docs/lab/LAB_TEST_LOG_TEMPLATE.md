# Lab Test Log Template

> 最后更新：v3.9.0

## 测试记录

| 字段 | 值 |
|------|-----|
| **Test ID** | LAB-YYYY-MM-DD-NNN |
| **Date / Time** | |
| **Operator** | |
| **Machine** | |
| **OS** | |
| **Git commit** | |
| **Git tag** | |
| **Network** | |
| **Environment token present?** | |
| **Test type** | |
| **Command executed** | |
| **Expected result** | |
| **Actual result** | |
| **Logs** | |
| **Decision** | PASS / FAIL / BLOCKED |
| **Rollback notes** | |

## 测试分类

- [ ] A. UDP bind smoke test
- [ ] B. MQTT TCP connect smoke test
- [ ] C. UDP video receive future test
- [ ] D. HEVC decode future test

## 环境信息

```
node -v:
npm -v:
rustc --version:
cargo --version:
pkg-config --modversion webkit2gtk-4.1:
Git commit:
Git tag:
RMUC_ALLOW_LAB_NETWORK set: yes/no
```

## 测试结果

### 测试 1

| 字段 | 值 |
|------|-----|
| Test ID | |
| Command | |
| Result | |
| Notes | |

## 决策

- [ ] 继续测试
- [ ] 停止测试
- [ ] 回滚到安全状态

## 回滚步骤（如需要）

1. Unset RMUC_ALLOW_LAB_NETWORK
2. 关闭 Tauri app
3. 确认没有 socket 继续运行
4. 恢复到最近 tag
5. 保存 diagnostics export
