# 官方 MQTT + ProtoBuf 接入层

本目录用于接入 RMUC 2026 官方自定义客户端通信协议。

## 当前状态

**占位阶段，不可用于比赛。**

所有文件只建立接口和结构，不连接真实服务器。

## 后续需要

1. 确认 2026 通信协议 V1.3.1 的 topic 名称
2. 引入官方 .proto 文件
3. 生成 TypeScript 类型或接入 protobufjs
4. 实现 `officialMessageMapper.ts` 的真实字段映射
5. 接入真实 MQTT client（如 mqtt.js）
6. 接入 `CommandDispatcher` 的 publish 流程
