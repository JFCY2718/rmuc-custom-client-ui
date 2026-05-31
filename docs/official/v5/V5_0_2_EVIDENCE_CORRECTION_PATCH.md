# v5.0.2 Evidence Correction Patch

> v5.0.1 补丁版本 — 证据状态纠偏
>
> **⚠️ 本版本不允许真实联网。不允许比赛使用。canConnectOfficial=false。**

## 1. 本补丁目的

v5.0.1 存在以下证据判断错误：

1. **topic strings 判断错误**：v5.0.1 把 topic 当作 TODO_VERIFY / PDF 未提供。实际上，通信协议 V1.3.1 明确指出"topic 为对应的指令名"。
2. **QoS / frequency 判断错误**：v5.0.1 把 QoS / frequency 当作 TODO_VERIFY / PDF 未提供。实际上，指令概览表已给出最高 QoS 等级和频率。
3. **broker transport 判断过度保守**：v5.0.1 把 broker transport 当作 TODO_VERIFY。实际上，示例代码使用 TCP MQTT。
4. **UDP 端口判断错误**：v5.0.1 把 6001 当作官方端口，3334 当作旧规划。实际上，3334 是通信协议 V1.3.1 确认的图传端口，6001 来源不明。

v5.0.2 用于纠正这些证据状态。

**v5.0.2 不是联网版本。不是比赛版本。不改变安全门禁。**

## 2. 纠正后的证据状态表

| 项目 | v5.0.1 状态 | v5.0.2 纠正后状态 | 依据 | 是否允许真实联网 |
|------|-------------|-------------------|------|------------------|
| MQTT topic rule | TODO_VERIFY | CONFIRMED_BY_OFFICIAL_DOC：topic 为对应指令名 | 通信协议 V1.3.1 自定义客户端协议 | 否 |
| Topic values | TODO_VERIFY | DERIVED_FROM_INSTRUCTION_NAMES：GameStatus / RobotDynamicStatus / KeyboardMouseControl 等 | 2.1 指令概览 | 否 |
| MQTT server IP | 未充分确认 | CONFIRMED_BY_OFFICIAL_DOC：192.168.12.1 | 自定义客户端协议 | 否 |
| MQTT server port | 未充分确认 | CONFIRMED_BY_OFFICIAL_DOC：3333 | 自定义客户端协议 | 否 |
| Client IP | 未充分确认 | CONFIRMED_BY_OFFICIAL_DOC：192.168.12.2 | 自定义客户端协议 | 否 |
| QoS | TODO_VERIFY | CONFIRMED_BY_OFFICIAL_DOC：指令概览表给出最高 QoS 等级 | 2.1 指令概览 | 否 |
| Frequency | TODO_VERIFY | CONFIRMED_BY_OFFICIAL_DOC：指令概览表给出频率 | 2.1 指令概览 | 否 |
| Broker transport | TODO_VERIFY | DOC_EXAMPLE_CONFIRMED：示例代码使用 TCP MQTT；真实赛事引擎仍 LAB_UNVERIFIED | 附录三示例代码 | 否 |
| UDP video port | 6001 official / 3334 old plan | CONFIRMED_BY_OFFICIAL_DOC：3334；6001 = SOURCE_UNKNOWN | 自定义客户端协议 | 否 |
| HEVC codec | LAB_UNVERIFIED | DOC_CONFIRMED_HEVC / LAB_UNVERIFIED | 自定义客户端协议 | 否 |
| UDP packet header | 未充分确认 | CONFIRMED_BY_OFFICIAL_DOC：8 bytes header | 自定义客户端协议 | 否 |
| Official standalone .proto | 未获取 | NOT_FOUND；PDF message definitions are available | 2.2 详细协议定义 | 否 |
| Real MQTT connect | LAB_UNVERIFIED | LAB_UNVERIFIED | 需要实验室 | 否 |
| Real UDP receive | LAB_UNVERIFIED | LAB_UNVERIFIED | 需要实验室 | 否 |
| Real HEVC decode | LAB_UNVERIFIED | LAB_UNVERIFIED | 需要实验室 | 否 |
| Competition usable | NOT_CONFIRMED | NOT_CONFIRMED | 需要检录/现场确认 | 否 |

## 3. 可以进入 v5.1 的范围

v5.1.0 可以进入，但只能做：

- ✅ Official schema alignment
- ✅ Derived proto from official PDF message definitions
- ✅ Readiness UI candidate
- ✅ Evidence status display correction
- ✅ Mapper / codec comparison against official PDF definitions
- ❌ No real network
- ❌ No lab MQTT
- ❌ No UDP bind
- ❌ No HEVC decode

## 4. 不能进入的范围

不能进入：

- ❌ Official MQTT Manual Lab Candidate
- ❌ UDP Video Manual Lab Candidate
- ❌ HEVC Decode / Display Candidate
- ❌ canConnectOfficial=true
- ❌ canUseInCompetition=true
- ❌ READY_FOR_LAB_TEST
- ❌ Competition Candidate

这些留到 v5.2+，且必须人工确认。

## 5. 端口纠偏

- **UDP 3334**：通信协议 V1.3.1 文档确认的图传端口。
- **6001**：当前没有可追溯官方证据，标记为 SOURCE_UNKNOWN。
- 所有涉及 6001 的文档必须标记为 SOURCE_UNKNOWN 或删除"官方"描述。
- 任何代码不得默认监听 3334 或 6001。

## 6. 仍需人工/实验室验证

- 实际赛事引擎 MQTT connect
- subscribe 指令名 topic 是否可收到数据
- publish 指令名 topic 是否被接受
- UDP 3334 真实收包
- HEVC 真实解码显示
- 比赛可用/检录确认

## 7. 安全声明

**v5.0.2 明确：**

- ❌ 不允许真实联网
- ❌ 不允许比赛使用
- ❌ 不改变 canConnectOfficial=false
- ❌ 不改变 canUseInCompetition=false
- ❌ 不改变 canOpenNetworkSockets=false
- ❌ 不解锁 OfficialLocked
- ❌ 不默认监听 UDP 3334 或 6001
- ❌ 不默认连接 192.168.12.1:3333
