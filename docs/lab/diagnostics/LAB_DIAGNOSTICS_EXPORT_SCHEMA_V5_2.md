# Lab Diagnostics Export Schema v5.2

> v5.2.0 — Manual Lab Planning
>
> **⚠️ 本 schema 用于记录实验室联调证据。**

## Schema 定义

```typescript
interface ManualLabDiagnosticsExport {
  sessionId: string;
  version: "v5.2.0";
  mode: "dry-run" | "manual-lab";
  timestamp: number;
  operatorAcknowledgement: boolean;
  networkActionRequested: boolean;
  networkActionExecuted: boolean;
  
  mqtt: {
    server: string;
    port: number;
    transport: string;
    topics: string[];
    qos: number[];
    connected: boolean;
    subscribed: boolean;
    published: boolean;
    payloadBytes: number;
    decodeResult: string;
    errors: string[];
  };
  
  udp: {
    port: number;
    bindAttempted: boolean;
    packetsReceived: number;
    headerParsed: boolean;
    frameId: number;
    sliceId: number;
    frameTotalBytes: number;
    errors: string[];
  };
  
  hevc: {
    decodeAttempted: boolean;
    decodeResult: string;
  };
  
  safety: {
    canConnectOfficial: boolean;
    canOpenNetworkSockets: boolean;
    canUseInCompetition: boolean;
    officialLocked: boolean;
    labVerified: boolean;
  };
}
```

## 字段说明

### 基本字段

- **sessionId**: 会话唯一标识
- **version**: 版本号，固定为 "v5.2.0"
- **mode**: 模式，dry-run 或 manual-lab
- **timestamp**: 时间戳
- **operatorAcknowledgement**: 操作员是否确认
- **networkActionRequested**: 是否请求了网络操作
- **networkActionExecuted**: 是否执行了网络操作

### MQTT 字段

- **server**: broker 地址，192.168.12.1
- **port**: broker 端口，3333
- **transport**: 传输方式，TCP_MQTT
- **topics**: 订阅的 topic 列表
- **qos**: QoS 等级列表
- **connected**: 是否已连接
- **subscribed**: 是否已订阅
- **published**: 是否已发布
- **payloadBytes**: payload 字节数
- **decodeResult**: 解码结果
- **errors**: 错误列表

### UDP 字段

- **port**: UDP 端口，3334
- **bindAttempted**: 是否尝试 bind
- **packetsReceived**: 收到的包数
- **headerParsed**: 是否解析了包头
- **frameId**: 帧 ID
- **sliceId**: 分片 ID
- **frameTotalBytes**: 帧总字节数
- **errors**: 错误列表

### HEVC 字段

- **decodeAttempted**: 是否尝试解码
- **decodeResult**: 解码结果

### Safety 字段

- **canConnectOfficial**: 是否允许连接官方
- **canOpenNetworkSockets**: 是否允许打开网络 socket
- **canUseInCompetition**: 是否允许比赛使用
- **officialLocked**: Official 是否锁定
- **labVerified**: 实验室是否验证

## 默认值

### dry-run 模式

- mode = "dry-run"
- networkActionRequested = false
- networkActionExecuted = false
- mqtt.connected = false
- mqtt.subscribed = false
- mqtt.published = false
- udp.bindAttempted = false
- udp.packetsReceived = 0
- hevc.decodeAttempted = false
- safety.canConnectOfficial = false
- safety.canOpenNetworkSockets = false
- safety.canUseInCompetition = false
- safety.officialLocked = true
- safety.labVerified = false

## 使用场景

1. dry-run 模式：生成计划，不执行真实网络
2. manual-lab 模式：记录真实网络操作证据
3. 诊断导出：用于事后分析和审计
4. 回滚依据：用于判断是否需要回滚
