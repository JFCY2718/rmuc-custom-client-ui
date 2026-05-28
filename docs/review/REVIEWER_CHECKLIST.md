# Reviewer Checklist

> v4.6.0 — 审查清单
>
> **⚠️ NOT COMPETITION-READY. 不能用于比赛。**

## 架构审查

- [ ] UI 层：React + TypeScript + Vite 结构合理
- [ ] 状态管理：Zustand store 模式一致
- [ ] 协议层：ProtoCodec 接口抽象清晰
- [ ] 适配器：OfficialMqttProtoAdapter 依赖注入模式
- [ ] 运行时：三模式（Mock / DevOfficial / OfficialLocked）切换逻辑

## 协议审查

- [ ] topic 证据登记表存在且完整
- [ ] 所有 topic 为 UNKNOWN / TODO_VERIFY
- [ ] official-candidate proto 不在 official/ 目录
- [ ] PlaceholderProtoCodec 未被替换
- [ ] ProtoMessageName 覆盖所有消息类型

## 安全门禁审查

- [ ] canConnectOfficial 硬编码为 false
- [ ] OfficialLabGate 默认 enabled=false
- [ ] 所有真实网络操作需要 RMUC_ALLOW_LAB_NETWORK token
- [ ] topics.ts 未被修改为 confirmed 值
- [ ] 没有自动连接官方服务器的代码路径

## Tauri 桌面审查

- [ ] src-tauri/ 结构完整
- [ ] Cargo.toml 依赖正确
- [ ] tauri.conf.json 配置正确
- [ ] 所有 Rust commands 为 dry-run
- [ ] 无真实 UdpSocket::bind / TcpStream::connect

## 图传 dry-run 审查

- [ ] VideoStreamPanel 显示 dry-run 状态
- [ ] UDP 3334 socket 未打开
- [ ] HEVC 解码未实现
- [ ] 计划端口 3334 正确记录

## 诊断导出审查

- [ ] DiagnosticsPanel export 功能可用
- [ ] JSON 格式正确
- [ ] 包含足够调试信息

## 回滚流程审查

- [ ] 回滚文档存在
- [ ] git tag 可追溯
- [ ] diagnostics export 可保存
- [ ] 没有持久化的真实网络状态

## 明确问题

| 问题 | 答案 |
|------|------|
| official topic 是否有证据？ | 否，所有 topic 为 UNKNOWN |
| official proto 是否有官方文件？ | 否，只有 official-candidate schema |
| readiness 为什么仍 locked？ | topic 未确认、proto 未确认、codec/mapper 未正式 |
| candidate codec 是否只是 candidate？ | 是，不是官方 codec |
| 能否用于比赛？ | 不能 |
| 能否连接官方服务器？ | 不能 |
