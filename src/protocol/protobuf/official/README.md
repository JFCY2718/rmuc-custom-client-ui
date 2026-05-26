# 官方 .proto 文件目录

本目录用于存放 RoboMaster 2026 通信协议 V1.3.1 对应的 `.proto` 文件。

## 当前状态

**目录为空。官方 .proto 文件尚未导入。**

## 放入 .proto 前的要求

1. 必须确认来源为官方 RoboMaster 2026 通信协议 V1.3.1
2. 必须确认版本号和日期
3. 不得混用旧赛季串口协议附录（如 V1.9.0）的定义
4. 所有文件必须对应 `docs/OFFICIAL_BASELINE.md` 中确认的官方基线

## 文件命名建议

建议按消息类型命名，例如：

- `game_status.proto`
- `global_unit_status.proto`
- `robot_dynamic_status.proto`
- `robot_position.proto`
- `event.proto`
- `penalty_info.proto`
- `map_click.proto`
- `robot_performance_selection_command.proto`
- `dart_command.proto`
- `sentry_ctrl_command.proto`
- `airsupport_command.proto`
- `projectile_exchange_command.proto`（需确认官方命名）

## 注意

- 在官方 .proto 导入前，`PlaceholderProtoCodec` 保持现状
- 在官方 .proto 确认前，不允许连接真实 MQTT 服务器
