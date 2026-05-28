# ProtoBuf Message 字段审计目录 (v1.3.1)

> 从 RoboMaster 2026 通信协议 V1.3.1 PDF Section 2.2 抽取
> 最后更新：v2.3.0

## 概述

本文档记录了官方通信协议中定义的全部 36 个 ProtoBuf message 及其完整字段定义。
所有字段定义直接从 PDF 文本抽取，可作为 mapper 实现的参考材料。

**重要说明：**
- 字段类型、编号、optional/repeated 修饰符均来自 PDF 中的 message 定义代码块
- 枚举值来自 PDF 文本描述
- 嵌套消息单独列出

---

## 2.2.1 KeyboardMouseControl

用途：传输鼠标键盘输入（通过图传模块发送给机器人）。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | int32 | 鼠标 x 轴移动速度，负值向左 |
| 2 | int32 | 鼠标 y 轴移动速度，负值向下 |
| 3 | int32 | 鼠标滚轮移动速度，负值向后 |
| 4 | bool | 左键是否按下 |
| 5 | bool | 右键是否按下 |
| 6 | uint32 | 键盘按键位掩码（bit 0-15） |
| 7 | bool | 中键是否按下 |

键盘位掩码对应：
- bit 0: W | bit 1: S | bit 2: A | bit 3: D
- bit 4: Shift | bit 5: Ctrl | bit 6: Q | bit 7: E
- bit 8: R | bit 9: F | bit 10: G | bit 11: Z
- bit 12: X | bit 13: C | bit 14: V | bit 15: B

```protobuf
message KeyboardMouseControl {
  optional int32 mouse_x = 1;
  optional int32 mouse_y = 2;
  optional int32 mouse_z = 3;
  optional bool left_button_down = 4;
  optional bool right_button_down = 5;
  optional uint32 keyboard_value = 6;
  optional bool mid_button_down = 7;
}
```

---

## 2.2.2 CustomControl

用途：最大 30 字节的自定义数据（通过 0x0311 命令字发送）。

```protobuf
message CustomControl {
  optional bytes data = 1;
}
```

---

## 2.2.3 GameStatus

用途：同步比赛全局状态信息。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 当前局号（从 1 开始） |
| 2 | uint32 | 总局数 |
| 3 | uint32 | 红方得分 |
| 4 | uint32 | 蓝方得分 |
| 5 | uint32 | 当前阶段 |
| 6 | int32 | 当前阶段剩余时间（秒） |
| 7 | int32 | 当前阶段已过时间（秒） |
| 8 | bool | 是否暂停 |

current_stage 枚举值：
- 0：未开始比赛
- 1：准备阶段
- 2：十五秒裁判系统自检阶段
- 3：五秒倒计时
- 4：比赛中
- 5：比赛结算中

```protobuf
message GameStatus {
  optional uint32 current_round = 1;
  optional uint32 total_rounds = 2;
  optional uint32 red_score = 3;
  optional uint32 blue_score = 4;
  optional uint32 current_stage = 5;
  optional int32 stage_countdown_sec = 6;
  optional int32 stage_elapsed_sec = 7;
  optional bool is_paused = 8;
}
```

---

## 2.2.4 GlobalUnitStatus

用途：同步基地、前哨站和所有机器人状态。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 己方基地当前血量（0=已摧毁） |
| 2 | uint32 | 己方基地状态 |
| 3 | uint32 | 己方基地当前护盾值（0=无护盾） |
| 4 | uint32 | 己方前哨站当前血量（0=已摧毁） |
| 5 | uint32 | 己方前哨站状态 |
| 6 | uint32 | 对方基地当前血量（0=已摧毁） |
| 7 | uint32 | 对方基地状态 |
| 8 | uint32 | 对方基地当前护盾值（0=无护盾） |
| 9 | uint32 | 对方前哨站当前血量（0=已摧毁） |
| 10 | uint32 | 对方前哨站状态 |
| 11 | repeated uint32 | 所有机器人血量（己方1,2,3,4,7 + 对方1,2,3,4,7） |
| 12 | repeated int32 | 己方机器人剩余累计发弹量 |
| 13 | uint32 | 己方累计总伤害 |
| 14 | uint32 | 对方累计总伤害 |

base_status 枚举值：
- 0：无敌
- 1：解除无敌，护甲未展开
- 2：解除无敌，护甲展开

outpost_status 枚举值：
- 0：无敌
- 1：存活，解除无敌，中部装甲旋转
- 2：存活，解除无敌，中部装甲停转
- 3：被击毁，不可重建
- 4：被击毁，可重建
- 5：被击毁，重建中

```protobuf
message GlobalUnitStatus {
  optional uint32 base_health = 1;
  optional uint32 base_status = 2;
  optional uint32 base_shield = 3;
  optional uint32 outpost_health = 4;
  optional uint32 outpost_status = 5;
  optional uint32 enemy_base_health = 6;
  optional uint32 enemy_base_status = 7;
  optional uint32 enemy_base_shield = 8;
  optional uint32 enemy_outpost_health = 9;
  optional uint32 enemy_outpost_status = 10;
  repeated uint32 robot_health = 11;
  repeated int32 robot_bullets = 12;
  optional uint32 total_damage_ally = 13;
  optional uint32 total_damage_enemy = 14;
}
```

---

## 2.2.5 GlobalLogisticsStatus

用途：同步全局后勤信息。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 己方当前经济 |
| 2 | uint64 | 己方累计总经济 |
| 3 | uint32 | 己方科技等级（工程机器人曾装配最高难度） |
| 4 | uint32 | 己方加密等级（雷达解析信息波机制） |

```protobuf
message GlobalLogisticsStatus {
  optional uint32 remaining_economy = 1;
  optional uint64 total_economy_obtained = 2;
  optional uint32 tech_level = 3;
  optional uint32 encryption_level = 4;
}
```

---

## 2.2.6 GlobalSpecialMechanism

用途：同步正在生效的全局特殊机制。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | repeated uint32 | 正在生效的机制 ID 列表 |
| 2 | repeated int32 | 对应的时间参数（秒） |

mechanism_id 枚举值：
- 1：己方堡垒被对方占领计时
- 2：对方堡垒被己方占领计时

```protobuf
message GlobalSpecialMechanism {
  repeated uint32 mechanism_id = 1;
  repeated int32 mechanism_time_sec = 2;
}
```

---

## 2.2.7 Event

用途：全局事件通知。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | int32 | 事件编号 |
| 2 | string | 事件参数（含义随 event_id 变化） |

event_id 枚举值：
- 1：击杀事件（参数1=被击杀者，参数2=击杀者，如"1,101"=蓝方英雄击毁红方英雄）
- 2：前哨站被摧毁事件（参数=目标id，红方11，蓝方111）
- 3：大能量机关激活灯臂数/平均环数（如"10,9.6"=10灯臂，9.6环）
- 4：能量机关进入已激活状态（1=小能量机关，2=大能量机关）
- 5：己方英雄造成狙击伤害（参数=累计伤害）
- 6：对方英雄造成狙击伤害（参数=累计伤害）
- 7：对方呼叫空中支援（无参数）
- 8：对方空中支援被反制（参数=己方剩余可反制次数）
- 9：飞镖命中（参数1=命中方1红2蓝，参数2=命中目标1前哨站/2基地固定/3随机固定/4随机移动/5末端移动）
- 10：对方飞镖闸门开启（无参数）
- 11：基地遭到攻击（无参数，5s内置冷却）
- 12：对方前哨站停转（无参数）
- 13：对方基地护甲展开（无参数）
- 14：装配过程中对方请求四级装配，进入强制退出缓冲期（无参数）
- 15：装配结果事件（0成功/1拔出/2超时/3离开装配区过久/4工程战亡/5四级难度未满足时限/6主动退出/7完成但未检测到能量单元/8缓冲期到期）

```protobuf
message Event {
  optional int32 event_id = 1;
  optional string param = 2;
}
```

---

## 2.2.8 RobotInjuryStat

用途：机器人一次存活期间累计受伤统计。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 该次存活累计受伤总计 |
| 2 | uint32 | 撞击伤害 |
| 3 | uint32 | 17mm 弹丸伤害 |
| 4 | uint32 | 42mm 弹丸伤害 |
| 5 | uint32 | 飞镖溅射伤害 |
| 6 | uint32 | 模块离线扣血 |
| 7 | uint32 | 异常离线扣血 |
| 8 | uint32 | 判罚扣血 |
| 9 | uint32 | 服务器强制使其战亡扣血 |
| 10 | uint32 | 击杀者 ID（未检测到为 0） |

```protobuf
message RobotInjuryStat {
  optional uint32 total_damage = 1;
  optional uint32 collision_damage = 2;
  optional uint32 small_projectile_damage = 3;
  optional uint32 large_projectile_damage = 4;
  optional uint32 dart_splash_damage = 5;
  optional uint32 module_offline_damage = 6;
  optional uint32 offline_damage = 7;
  optional uint32 penalty_damage = 8;
  optional uint32 server_kill_damage = 9;
  optional uint32 killer_id = 10;
}
```

---

## 2.2.9 RobotRespawnStatus

用途：机器人复活状态同步。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | bool | 是否处于待复活状态 |
| 2 | uint32 | 复活所需总读条 |
| 3 | uint32 | 当前复活读条进度 |
| 4 | bool | 是否可以免费复活 |
| 5 | uint32 | 花费金币复活所需金币数 |
| 6 | bool | 是否允许花费金币复活 |

```protobuf
message RobotRespawnStatus {
  optional bool is_pending_respawn = 1;
  optional uint32 total_respawn_progress = 2;
  optional uint32 current_respawn_progress = 3;
  optional bool can_free_respawn = 4;
  optional uint32 gold_cost_for_respawn = 5;
  optional bool can_pay_for_respawn = 6;
}
```

---

## 2.2.10 RobotStaticStatus

用途：机器人固定属性和配置。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 连接状态（0=未连接，1=已连接） |
| 2 | uint32 | 上场状态（0=已上场，1=未上场） |
| 3 | uint32 | 存活状态（0=未知，1=存活，2=战亡） |
| 4 | uint32 | 机器人编号 |
| 5 | uint32 | 机器人类型 |
| 6 | uint32 | 性能体系-发射机构 |
| 7 | uint32 | 性能体系-底盘 |
| 8 | uint32 | 当前等级 |
| 9 | uint32 | 最大血量 |
| 10 | uint32 | 最大热量 |
| 11 | float | 热量冷却速率（每秒） |
| 12 | uint32 | 最大功率 |
| 13 | uint32 | 最大缓冲能量 |
| 14 | uint32 | 最大底盘能量 |

performance_system_shooter 枚举值：
- 1：冷却优先
- 2：爆发优先
- 3：英雄近战优先
- 4：英雄远程优先

performance_system_chassis 枚举值：
- 1：血量优先
- 2：功率优先
- 3：英雄近战优先
- 4：英雄远程优先

```protobuf
message RobotStaticStatus {
  optional uint32 connection_state = 1;
  optional uint32 field_state = 2;
  optional uint32 alive_state = 3;
  optional uint32 robot_id = 4;
  optional uint32 robot_type = 5;
  optional uint32 performance_system_shooter = 6;
  optional uint32 performance_system_chassis = 7;
  optional uint32 level = 8;
  optional uint32 max_health = 9;
  optional uint32 max_heat = 10;
  optional float heat_cooldown_rate = 11;
  optional uint32 max_power = 12;
  optional uint32 max_buffer_energy = 13;
  optional uint32 max_chassis_energy = 14;
}
```

---

## 2.2.11 RobotDynamicStatus

用途：机器人实时数据。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 当前血量 |
| 2 | float | 当前热量 |
| 3 | float | 上一次弹丸射速 |
| 4 | uint32 | 当前剩余底盘能量 |
| 5 | uint32 | 当前缓冲能量 |
| 6 | uint32 | 当前经验值 |
| 7 | uint32 | 距离下一次升级仍需获得的经验 |
| 8 | uint32 | 累计已发弹量 |
| 9 | uint32 | 剩余允许发弹量 |
| 10 | bool | 是否处于脱战状态 |
| 11 | uint32 | 脱战状态倒计时 |
| 12 | bool | 是否可以远程补血 |
| 13 | bool | 是否可以远程补弹 |

```protobuf
message RobotDynamicStatus {
  optional uint32 current_health = 1;
  optional float current_heat = 2;
  optional float last_projectile_fire_rate = 3;
  optional uint32 current_chassis_energy = 4;
  optional uint32 current_buffer_energy = 5;
  optional uint32 current_experience = 6;
  optional uint32 experience_for_upgrade = 7;
  optional uint32 total_projectiles_fired = 8;
  optional uint32 remaining_ammo = 9;
  optional bool is_out_of_combat = 10;
  optional uint32 out_of_combat_countdown = 11;
  optional bool can_remote_heal = 12;
  optional bool can_remote_ammo = 13;
}
```

---

## 2.2.12 RobotModuleStatus

用途：机器人各模块运行状态。

所有模块状态枚举：0=离线，1=在线，2=因安装不规范被视为离线。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 电源管理模块状态 |
| 2 | uint32 | RFID 模块状态 |
| 3 | uint32 | 灯条模块状态 |
| 4 | uint32 | 17mm 发射机构状态 |
| 5 | uint32 | 42mm 发射机构状态 |
| 6 | uint32 | 定位模块(UWB)状态 |
| 7 | uint32 | 装甲模块状态 |
| 8 | uint32 | 图传模块状态 |
| 9 | uint32 | 电容模块状态 |
| 10 | uint32 | 主控状态 |
| 11 | uint32 | 激光检测模块状态 |

```protobuf
message RobotModuleStatus {
  optional uint32 power_manager = 1;
  optional uint32 rfid = 2;
  optional uint32 light_strip = 3;
  optional uint32 small_shooter = 4;
  optional uint32 big_shooter = 5;
  optional uint32 uwb = 6;
  optional uint32 armor = 7;
  optional uint32 video_transmission = 8;
  optional uint32 capacitor = 9;
  optional uint32 main_controller = 10;
  optional uint32 laser_detection_module = 11;
}
```

---

## 2.2.13 RobotPosition

用途：机器人空间坐标和朝向。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | float | 世界坐标 X 轴 |
| 2 | float | 世界坐标 Y 轴 |
| 3 | float | 世界坐标 Z 轴 |
| 4 | float | 测速模块朝向（度，正北为0） |
| 5 | uint32 | 机器人ID（6/106=空中，7/107=哨兵，仅云台手客户端） |

```protobuf
message RobotPosition {
  optional float x = 1;
  optional float y = 2;
  optional float z = 3;
  optional float yaw = 4;
  optional uint32 robot_id = 5;
}
```

---

## 2.2.14 Buff

用途：Buff 效果信息。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 机器人 ID |
| 2 | uint32 | Buff 类型 |
| 3 | int32 | Buff 增益值 |
| 4 | uint32 | Buff 最大剩余时间 |
| 5 | uint32 | Buff 剩余时间 |

buff_type 枚举值：
- 1：攻击增益
- 2：防御增益/负防御增益（易伤）
- 3：射击热量冷却增益（直接值，x/s）
- 4：底盘功率增益
- 5：回血增益
- 6：可兑换允许发弹量
- 7：地形跨越增益（预备）

```protobuf
message Buff {
  optional uint32 robot_id = 1;
  optional uint32 buff_type = 2;
  optional int32 buff_level = 3;
  optional uint32 buff_max_time = 4;
  optional uint32 buff_left_time = 5;
}
```

---

## 2.2.15 PenaltyInfo

用途：判罚信息同步。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 当前受罚类型 |
| 2 | uint32 | 当前受罚效果时长（秒） |
| 3 | uint32 | 当前判罚数量 |

penalty_type 枚举值：
- 1：黄牌
- 2：双方黄牌
- 3：红牌
- 4：超功率
- 5：超热量
- 6：超射速

```protobuf
message PenaltyInfo {
  optional uint32 penalty_type = 1;
  optional uint32 penalty_effect_sec = 2;
  optional uint32 total_penalty_num = 3;
}
```

---

## 2.2.16 RobotPathPlanInfo

用途：哨兵轨迹规划信息。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 哨兵意图（1=攻击，2=防守，3=移动） |
| 2 | uint32 | 起始点 X 坐标（分米） |
| 3 | uint32 | 起始点 Y 坐标（分米） |
| 4 | repeated int32 | 相对起始点 X 增量数组（-128~+127，长度49） |
| 5 | repeated int32 | 相对起始点 Y 增量数组（-128~+127，长度49） |
| 6 | uint32 | 发送者 ID |

```protobuf
message RobotPathPlanInfo {
  optional uint32 intention = 1;
  optional uint32 start_pos_x = 2;
  optional uint32 start_pos_y = 3;
  repeated int32 offset_x = 4 [packed = true];
  repeated int32 offset_y = 5 [packed = true];
  optional uint32 sender_id = 6;
}
```

---

## 2.2.17 MapClickInfo

用途：地图点击标记信息同步。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 发送范围（0=指定客户端，1=除哨兵，2=包含哨兵） |
| 2 | bytes | 目标机器人 ID 列表（固定7字节） |
| 3 | uint32 | 标记模式（1=地图，2=对方机器人） |
| 4 | uint32 | 标定的对方 ID |
| 5 | uint32 | 自定义图标 ASCII 码（仅type=4时有效，C-L/N/O-Q-Z） |
| 6 | uint32 | 标记类型（1=攻击，2=防御，3=警戒，4=自定义） |
| 7 | float | 地图坐标 X |
| 8 | float | 地图坐标 Y |

```protobuf
message MapClickInfo {
  optional uint32 is_send_all = 1;
  optional bytes robot_id = 2;
  optional uint32 mode = 3;
  optional uint32 enemy_id = 4;
  optional uint32 ascii = 5;
  optional uint32 type = 6;
  optional float map_x = 7;
  optional float map_y = 8;
}
```

---

## 2.2.18 MapClickCmd

用途：地图点击标记指令（字段与 MapClickInfo 相同）。

```protobuf
message MapClickCmd {
  optional uint32 is_send_all = 1;
  optional bytes robot_id = 2;
  optional uint32 mode = 3;
  optional uint32 enemy_id = 4;
  optional uint32 ascii = 5;
  optional uint32 type = 6;
  optional float map_x = 7;
  optional float map_y = 8;
}
```

---

## 2.2.19 RadarInfoToClient

用途：雷达发送的机器人位置信息。

每次触发按对方1,2,3,4,6,7 + 己方1,2,3,4,6,7顺序发送。

```protobuf
message RadarInfoToClient {
  repeated uint32 robot_info = 1;
}

message RadarSingleRobotInfo {
  optional uint32 target_pos_x = 1;
  optional uint32 target_pos_y = 2;
  optional uint32 is_high_light = 3;  // 0=否, 1=是, 2=是但定位离线
}
```

---

## 2.2.20 CustomByteBlock

用途：自定义数据流（最大 2.4 kbit）。

```protobuf
message CustomByteBlock {
  optional bytes data = 1;
}
```

---

## 2.2.21 AssemblyCommand

用途：工程装配指令。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 装配操作类型（0=开始兑换，1=确认装配，2=取消装配） |
| 2 | uint32 | 选中的装配难度 |

```protobuf
message AssemblyCommand {
  optional uint32 operation = 1;
  optional uint32 difficulty = 2;
}
```

---

## 2.2.22 TechCoreMotionStateSync

用途：科技核心运动状态同步。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 当前可选择的最高装配难度等级 |
| 2 | uint32 | 科技核心基础状态（1=初始，2=运动中，3=已到达） |
| 3 | uint32 | 能量单元放入状态（0=未放入，1=已放入） |
| 4 | uint32 | 能量单元平移状态（0=未平移，1=已平移） |
| 5 | uint32 | 能量单元旋转状态（0=未旋转，1=已旋转） |
| 6 | uint32 | 对方科技核心状态（0=未装配，1=非四级，2=四级） |
| 7 | uint32 | 己方装配总剩余时长（仅四级装配时有效） |
| 8 | uint32 | 己方单个步骤装配间隔剩余时长 |

```protobuf
message TechCoreMotionStateSync {
  optional uint32 maximum_difficulty_level = 1;
  optional uint32 basic_state = 2;
  optional uint32 putin_state = 3;
  optional uint32 move_state = 4;
  optional uint32 rotate_state = 5;
  optional uint32 enemy_core_status = 6;
  optional uint32 remain_time_all = 7;
  optional uint32 remain_time_step = 8;
}
```

---

## 2.2.23 RobotPerformanceSelectionCommand

用途：地面机器人选择性能体系或控制方式。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 发射机构性能体系 |
| 2 | uint32 | 底盘性能体系 |
| 3 | uint32 | 哨兵控制方式选择 |

sentry_control 枚举值：0=自动控制，1=半自动控制

```protobuf
message RobotPerformanceSelectionCommand {
  optional uint32 shooter = 1;
  optional uint32 chassis = 2;
  optional uint32 sentry_control = 3;
}
```

---

## 2.2.24 RobotPerformanceSelectionSync

用途：步兵/英雄性能体系状态同步。

```protobuf
message RobotPerformanceSelectionSync {
  optional uint32 shooter = 1;
  optional uint32 chassis = 2;
  optional uint32 sentry_control = 3;
}
```

---

## 2.2.25 CommonCommand

用途：机器人多种常用指令。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 命令类型 |
| 2 | uint32 | 命令参数 |

cmd_type 枚举值：
- 1：兑换 17mm 发弹量（参数必须为10的倍数）
- 2：兑换 42mm 发弹量
- 3：确认复活
- 4：兑换立即复活
- 5：远程兑换允许发弹量
- 6：远程兑换血量

```protobuf
message CommonCommand {
  optional uint32 cmd_type = 1;
  optional uint32 param = 2;
}
```

---

## 2.2.26 HeroDeployModeEventCommand

用途：英雄部署模式指令。

```protobuf
message HeroDeployModeEventCommand {
  optional uint32 mode = 1;  // 0=退出，1=进入
}
```

---

## 2.2.27 DeployModeStatusSync

用途：英雄部署模式状态同步。

```protobuf
message DeployModeStatusSync {
  optional uint32 status = 1;  // 0=未部署，1=已部署
}
```

---

## 2.2.28 RuneActivateCommand

用途：能量机关激活指令。

```protobuf
message RuneActivateCommand {
  optional uint32 activate = 1;  // 1=开启
}
```

---

## 2.2.29 RuneStatusSync

用途：能量机关状态同步。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 当前能量机关状态 |
| 2 | uint32 | 当前已激活的灯臂数量 |
| 3 | float | 平均环数（仅大能量机关激活时有效） |

rune_status 枚举值：1=未激活，2=正在激活，3=已激活

```protobuf
message RuneStatusSync {
  optional uint32 rune_status = 1;
  optional uint32 activated_arms = 2;
  optional float average_rings = 3;
}
```

---

## 2.2.30 SentryStatusSync

用途：哨兵姿态和弱化状态。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 姿态 ID（1=进攻，2=防御，3=移动） |
| 2 | bool | 是否弱化 |

```protobuf
message SentryStatusSync {
  optional uint32 posture_id = 1;
  optional bool is_weakened = 2;
}
```

---

## 2.2.31 DartCommand

用途：飞镖控制指令。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 目标 ID（1=前哨站，2=基地固定，3=随机固定，4=随机移动，5=末端移动） |
| 2 | bool | 闸门开关 |
| 3 | bool | 是否确认发射 |

```protobuf
message DartCommand {
  optional uint32 target_id = 1;
  optional bool open = 2;
  optional bool launch_confirm = 3;
}
```

---

## 2.2.32 DartSelectTargetStatusSync

用途：飞镖目标选择状态同步。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 目标 ID |
| 2 | uint32 | 闸门状态（0=关闭，1=开启中，2=已开启） |

```protobuf
message DartSelectTargetStatusSync {
  optional uint32 target_id = 1;
  optional uint32 open = 2;
}
```

---

## 2.2.33 SentryCtrlCommand

用途：哨兵控制指令请求。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 指令编号 |

command_id 枚举值：
- 0：无效
- 1：补血点补弹
- 2：补给站实体补弹
- 3：远程补弹
- 4：远程回血
- 5：确认复活
- 6：确认花费金币复活
- 7：切换为进攻姿态
- 8：切换为防御姿态
- 9：切换为移动姿态

```protobuf
message SentryCtrlCommand {
  optional uint32 command_id = 1;
}
```

---

## 2.2.34 SentryCtrlResult

用途：哨兵控制指令结果反馈。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 对应的指令编号 |
| 2 | uint32 | 执行结果码（0=成功，其他=失败） |

```protobuf
message SentryCtrlResult {
  optional uint32 command_id = 1;
  optional uint32 result_code = 2;
}
```

---

## 2.2.35 AirSupportCommand

用途：空中支援指令。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 指令类型 |

command_id 枚举值：0=取消，1=免费呼叫，2=花费金币呼叫

```protobuf
message AirSupportCommand {
  optional uint32 command_id = 1;
}
```

---

## 2.2.36 AirSupportStatusSync

用途：空中支援状态反馈。

| 数据编号 | 数据类型 | 数据用途 |
|----------|----------|----------|
| 1 | uint32 | 空中支援状态 |
| 2 | uint32 | 免费空中支援剩余时间 |
| 3 | uint32 | 付费空中支援已花费金币 |
| 4 | uint32 | 激光检测模块是否正在检测到被照射（0=未被，1=被照射） |
| 5 | uint32 | 空中机器人被反制状态 |

airsupport_status 枚举值：0=未进行，1=正在空中支援

shooter_status 枚举值：0=因雷达反制被锁定，1=正常未被反制

```protobuf
message AirSupportStatusSync {
  optional uint32 airsupport_status = 1;
  optional uint32 left_time = 2;
  optional uint32 cost_coins = 3;
  optional uint32 is_being_targeted = 4;
  optional uint32 shooter_status = 5;
}
```

---

## 消息分类汇总

### Server -> Client（接收/解析）

| # | 消息名称 | 用途 | GameState 映射目标 |
|---|---------|------|-------------------|
| 3 | GameStatus | 比赛全局状态 | match.* |
| 4 | GlobalUnitStatus | 基地/前哨站/机器人状态 | global.* |
| 5 | GlobalLogisticsStatus | 后勤信息 | global.logistics.* |
| 6 | GlobalSpecialMechanism | 全局特殊机制 | global.mechanisms.* |
| 7 | Event | 全局事件 | events[] |
| 8 | RobotInjuryStat | 受伤统计 | robots[id].injuryStat.* |
| 9 | RobotRespawnStatus | 复活状态 | robots[id].respawn.* |
| 10 | RobotStaticStatus | 固定属性 | robots[id].static.* |
| 11 | RobotDynamicStatus | 实时数据 | robots[id].* |
| 12 | RobotModuleStatus | 模块状态 | robots[id].modules.* |
| 13 | RobotPosition | 空间坐标 | robots[id].position.* |
| 14 | Buff | Buff 效果 | robots[id].buffs[] |
| 15 | PenaltyInfo | 判罚信息 | events[] (penalty) |
| 16 | RobotPathPlanInfo | 哨兵轨迹 | (待定) |
| 19 | RadarInfoToClient | 雷达位置 | radar.* |
| 22 | TechCoreMotionStateSync | 科技核心状态 | (待定) |
| 24 | RobotPerformanceSelectionSync | 性能体系同步 | robots[id].performance.* |
| 27 | DeployModeStatusSync | 英雄部署状态 | (待定) |
| 29 | RuneStatusSync | 能量机关状态 | (待定) |
| 30 | SentryStatusSync | 哨兵姿态 | (待定) |
| 32 | DartSelectTargetStatusSync | 飞镖目标状态 | (待定) |
| 34 | SentryCtrlResult | 哨兵控制结果 | (待定) |
| 36 | AirSupportStatusSync | 空中支援状态 | (待定) |

### Client -> Server（发送/构造）

| # | 消息名称 | 用途 |
|---|---------|------|
| 1 | KeyboardMouseControl | 键鼠输入 |
| 2 | CustomControl | 自定义数据 |
| 17 | MapClickInfo | 地图标记信息 |
| 18 | MapClickCmd | 地图标记指令 |
| 20 | CustomByteBlock | 自定义数据流 |
| 21 | AssemblyCommand | 工程装配指令 |
| 23 | RobotPerformanceSelectionCommand | 性能体系选择 |
| 25 | CommonCommand | 常用指令 |
| 26 | HeroDeployModeEventCommand | 英雄部署指令 |
| 28 | RuneActivateCommand | 能量机关激活 |
| 31 | DartCommand | 飞镖控制 |
| 33 | SentryCtrlCommand | 哨兵控制 |
| 35 | AirSupportCommand | 空中支援 |

### 嵌套消息

| 消息名称 | 父消息 | 用途 |
|---------|--------|------|
| RadarSingleRobotInfo | RadarInfoToClient | 单个机器人雷达信息 |

---

## 附录：ID 编号规范

### 机器人 ID

| ID | 角色 | 阵营 |
|----|------|------|
| 1 | 英雄 | 红方 |
| 2 | 工程 | 红方 |
| 3/4/5 | 步兵 | 红方 |
| 6 | 空中 | 红方 |
| 7 | 哨兵 | 红方 |
| 8 | 飞镖 | 红方 |
| 9 | 雷达 | 红方 |
| 10 | 前哨站 | 红方 |
| 11 | 基地 | 红方 |
| 101 | 英雄 | 蓝方 |
| 102 | 工程 | 蓝方 |
| 103/104/105 | 步兵 | 蓝方 |
| 106 | 空中 | 蓝方 |
| 107 | 哨兵 | 蓝方 |
| 108 | 飞镖 | 蓝方 |
| 109 | 雷达 | 蓝方 |
| 110 | 前哨站 | 蓝方 |
| 111 | 基地 | 蓝方 |

### 选手端 ID

| ID | 角色 |
|----|------|
| 0x0101 | 红方英雄 |
| 0x0102 | 红方工程 |
| 0x0103/0x0104/0x0105 | 红方步兵 |
| 0x0106 | 红方空中 |
| 0x0165 | 蓝方英雄 |
| 0x0166 | 蓝方工程 |
| 0x0167/0x0168/0x0169 | 蓝方步兵 |
| 0x016A | 蓝方空中 |
| 0x8080 | 裁判系统服务器 |
