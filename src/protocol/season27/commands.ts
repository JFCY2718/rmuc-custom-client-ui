import type { UplinkTopic } from "./wire";

/** Official V1.0.0 §2.1; map timing additionally depends on §1.3.1 sender role. */
export const COMMAND_MIN_INTERVAL_MS: Record<UplinkTopic, number> = {
  KeyboardMouseControl: 1000 / 75,
  CustomControl: 1000 / 75,
  MapClickCmd: 3000,
  AssemblyCommand: 100,
  RobotPerformanceSelectionCommand: 100,
  CommonCommand: 100,
  RuneActivateCommand: 100,
  DartCommand: 100,
  SentryCtrlCommand: 100,
};

export function getCommandMinIntervalMs(
  topic: UplinkTopic,
  context?: { mapSource: "gimbal" | "operator" }
): number {
  return topic === "MapClickCmd" && context?.mapSource === "gimbal"
    ? 500
    : COMMAND_MIN_INTERVAL_MS[topic];
}

export const COMMAND_OPTIONS = {
  assembly: [
    [0, "开始兑换"],
    [1, "确认装配"],
    [2, "取消装配"],
  ],
  difficulty: [
    [1, "一级"],
    [2, "二级"],
    [3, "三级"],
    [4, "四级"],
  ],
  shooter: [
    [1, "冷却优先"],
    [2, "爆发优先"],
  ],
  chassis: [
    [1, "血量优先"],
    [2, "功率优先"],
  ],
  sentryControl: [
    [0, "自动控制"],
    [1, "半自动控制"],
  ],
  common: [
    [1, "兑换17mm发弹量"],
    [2, "兑换42mm发弹量"],
    [3, "确认复活"],
    [4, "兑换立即复活"],
    [5, "远程兑换允许发弹量"],
    [6, "远程兑换血量"],
  ],
  dartTarget: [
    [1, "前哨站"],
    [2, "基地固定目标"],
    [3, "基地随机固定目标"],
    [4, "基地随机移动目标"],
    [5, "基地末端移动目标"],
  ],
  sentryCommand: [
    [1, "补血点补弹"],
    [3, "远程补弹"],
    [4, "远程回血"],
    [5, "确认复活"],
    [6, "确认花费金币复活"],
    [7, "进攻姿态"],
    [8, "防御姿态"],
    [9, "移动姿态"],
    [10, "强化进攻姿态"],
    [11, "强化防御姿态"],
    [12, "强化移动姿态"],
  ],
  mapScope: [
    [0, "指定客户端"],
    [1, "除哨兵"],
    [2, "包含哨兵"],
  ],
  mapMark: [
    [1, "攻击"],
    [2, "防御"],
    [3, "警戒"],
    [4, "自定义"],
  ],
  mapType: [
    [1, "地图坐标"],
    [2, "对方机器人"],
  ],
} as const;

const fields: Record<UplinkTopic, readonly string[]> = {
  KeyboardMouseControl: [
    "mouse_x",
    "mouse_y",
    "mouse_z",
    "left_button_down",
    "right_button_down",
    "keyboard_value",
    "mid_button_down",
  ],
  CustomControl: ["data"],
  MapClickCmd: ["is_send_all", "robot_id", "mode", "enemy_id", "ascii", "type", "map_x", "map_y"],
  AssemblyCommand: ["operation", "difficulty"],
  RobotPerformanceSelectionCommand: ["shooter", "chassis", "sentry_control"],
  CommonCommand: ["cmd_type", "param"],
  RuneActivateCommand: ["activate"],
  DartCommand: ["target_id", "open", "launch_confirm"],
  SentryCtrlCommand: ["command_id"],
};
const robotIds = [1, 3, 4, 7, 101, 103, 104, 107];

/** Validate operator intent before protobuf's permissive conversions. Does not infer game state. */
export function validateCommand(topic: UplinkTopic, data: Record<string, unknown>): void {
  const fail = (message: string): never => {
    throw new Error(`${topic}: ${message}`);
  };
  if (!Object.hasOwn(fields, topic)) fail("未知上行指令");
  if (!data || typeof data !== "object" || Array.isArray(data)) fail("指令必须为对象");
  if (Object.getPrototypeOf(data) !== Object.prototype && Object.getPrototypeOf(data) !== null)
    fail("指令必须为普通对象");
  for (const key of Object.keys(data)) {
    if (!fields[topic].includes(key)) fail(`未知字段 ${key}`);
    if (data[key] === undefined || data[key] === null) fail(`${key} 不能为空`);
  }
  const has = (key: string) => Object.hasOwn(data, key);
  const integer = (key: string, min = 0, max = 0xffffffff) => {
    const value = data[key];
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max)
      fail(`${key} 必须为 ${min}–${max} 范围的整数`);
    return value as number;
  };
  const choice = (key: string, values: readonly number[]) => {
    const value = integer(key);
    if (!values.includes(value)) fail(`${key} 不在允许的枚举范围`);
    return value;
  };
  const optionalChoice = (key: string, values: readonly number[]) => {
    if (has(key)) choice(key, values);
  };
  const bool = (key: string) => {
    if (has(key) && typeof data[key] !== "boolean") fail(`${key} 必须为布尔值`);
  };
  switch (topic) {
    case "KeyboardMouseControl":
      if (!Object.keys(data).length) fail("键鼠帧不能为空");
      for (const key of ["mouse_x", "mouse_y", "mouse_z"])
        if (has(key)) integer(key, -0x80000000, 0x7fffffff);
      if (has("keyboard_value")) integer("keyboard_value", 0, 0xffff);
      for (const key of ["left_button_down", "right_button_down", "mid_button_down"]) bool(key);
      break;
    case "CustomControl":
      if (!(data.data instanceof Uint8Array) || data.data.length > 60)
        fail("data 必须为不超过60字节的 Uint8Array");
      break;
    case "MapClickCmd": {
      const scope = choice("is_send_all", [0, 1, 2]);
      const mode = choice("mode", [1, 2, 3, 4]);
      const type = choice("type", [1, 2]);
      if (!(data.robot_id instanceof Uint8Array) || data.robot_id.length !== 7)
        fail("robot_id 必须为固定7字节");
      const ids = [...(data.robot_id as Uint8Array)];
      let padding = false;
      const selected: number[] = [];
      for (const id of ids) {
        if (!id) {
          padding = true;
          continue;
        }
        if (padding || !robotIds.includes(id) || selected.includes(id))
          fail("robot_id 必须为合法且不重复的机器人ID，末尾补0");
        selected.push(id);
      }
      if (selected.some((id) => id < 100) && selected.some((id) => id > 100))
        fail("robot_id 不能混合红蓝双方");
      if (scope === 0 && !selected.length) fail("指定客户端时必须选择接收者");
      if (scope !== 0 && selected.length) fail("群发时 robot_id 应全部填0");
      if (mode === 4)
        choice(
          "ascii",
          Array.from("CDEFGHIJKLNOQRSTUVWXYZ", (char) => char.charCodeAt(0))
        );
      else if (has("ascii") && data.ascii !== 0) fail("只有自定义标记可设置 ascii");
      if (type === 1) {
        for (const key of ["map_x", "map_y"]) {
          const value = data[key];
          if (
            typeof value !== "number" ||
            !Number.isFinite(value) ||
            value < 0 ||
            !Number.isFinite(Math.fround(value))
          )
            fail(`${key} 必须为非负有限 float`);
        }
        if (has("enemy_id") && data.enemy_id !== 0) fail("坐标模式不能同时指定 enemy_id");
      } else {
        choice("enemy_id", robotIds);
        for (const key of ["map_x", "map_y"])
          if (has(key) && data[key] !== 0) fail("机器人模式不能同时指定地图坐标");
      }
      break;
    }
    case "AssemblyCommand":
      choice("operation", [0, 1, 2]);
      if (data.operation !== 2 || has("difficulty")) choice("difficulty", [1, 2, 3, 4]);
      break;
    case "RobotPerformanceSelectionCommand":
      if (!Object.keys(data).length) fail("至少选择一项性能或控制方式");
      optionalChoice("shooter", [1, 2]);
      optionalChoice("chassis", [1, 2]);
      optionalChoice("sentry_control", [0, 1]);
      break;
    case "CommonCommand":
      choice("cmd_type", [1, 2, 3, 4, 5, 6]);
      if (data.cmd_type === 1) {
        if (integer("param", 1) % 10 !== 0) fail("17mm发弹量必须为10的正整数倍");
      } else if (data.cmd_type === 2) integer("param", 1);
      else if (has("param")) integer("param");
      break;
    case "RuneActivateCommand":
      choice("activate", [1]);
      break;
    case "DartCommand":
      if (!Object.keys(data).length) fail("飞镖指令不能为空");
      optionalChoice("target_id", [1, 2, 3, 4, 5]);
      bool("open");
      bool("launch_confirm");
      break;
    case "SentryCtrlCommand":
      choice("command_id", [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      break;
  }
}

export function createCommand(topic: UplinkTopic, data: Record<string, unknown>) {
  validateCommand(topic, data);
  return {
    topic,
    data: Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        value instanceof Uint8Array ? value.slice() : value,
      ])
    ),
  };
}
