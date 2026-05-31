# Lab Token Setup Guide

> v5.4.0 — 实验室 Token 设置指南
>
> **⚠️ 没有有效的 lab token，不得执行真实网络操作。**

## 1. 什么是 Lab Token

Lab Token 是环境变量 `RMUC_ALLOW_LAB_NETWORK`，值为 `I_UNDERSTAND_THIS_IS_LAB_ONLY`。

只有这个精确的值才被接受。任何其他值都不允许真实网络操作。

## 2. 为什么需要 Lab Token

- 防止误操作
- 确保用户了解风险
- 确保在授权实验室环境
- 确保不在比赛现场

## 3. 如何设置 Lab Token

### 临时设置（当前终端）

```bash
export RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY
```

### 永久设置（不推荐）

```bash
echo 'export RMUC_ALLOW_LAB_NETWORK=I_UNDERSTAND_THIS_IS_LAB_ONLY' >> ~/.bashrc
source ~/.bashrc
```

### 在 Tauri 桌面版中设置

1. 打开终端
2. 设置环境变量
3. 启动 Tauri 桌面版：
   ```bash
   npm run tauri:dev
   ```

## 4. 如何验证 Lab Token

```bash
echo $RMUC_ALLOW_LAB_NETWORK
```

应该输出：`I_UNDERSTAND_THIS_IS_LAB_ONLY`

## 5. 如何清除 Lab Token

```bash
unset RMUC_ALLOW_LAB_NETWORK
```

## 6. 安全注意事项

- 不要在比赛中设置此 token
- 不要在生产环境设置此 token
- 测试完成后立即清除此 token
- 不要将此 token 写入版本控制
- 不要与他人分享此 token

## 7. Token 无效的情况

以下情况 token 无效：

- token 值不正确
- token 未设置
- token 已清除
- 在比赛现场
- 在非授权环境
