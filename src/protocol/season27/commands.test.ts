import { describe, expect, it } from "vitest";
import { createCommand, getCommandMinIntervalMs, validateCommand } from "./commands";
import { createSeason27Codec, type UplinkTopic } from "./wire";

const valid: [UplinkTopic, Record<string, unknown>][] = [
  [
    "KeyboardMouseControl",
    { keyboard_value: 65535, mouse_x: -12, mouse_y: 14, left_button_down: true },
  ],
  ["CustomControl", { data: new Uint8Array(60) }],
  [
    "MapClickCmd",
    {
      is_send_all: 0,
      robot_id: new Uint8Array([1, 7, 0, 0, 0, 0, 0]),
      mode: 4,
      ascii: 67,
      type: 1,
      map_x: 0,
      map_y: 13,
    },
  ],
  ["AssemblyCommand", { operation: 0, difficulty: 4 }],
  ["RobotPerformanceSelectionCommand", { shooter: 1, chassis: 2, sentry_control: 0 }],
  ["CommonCommand", { cmd_type: 1, param: 20 }],
  ["RuneActivateCommand", { activate: 1 }],
  ["DartCommand", { target_id: 5, open: true, launch_confirm: false }],
  ["SentryCtrlCommand", { command_id: 12 }],
];
describe("2027 operator commands", () => {
  it("does not accept inherited fields that the command factory would drop", () => {
    expect(() => createCommand("SentryCtrlCommand", Object.create({ command_id: 8 }))).toThrow(
      "普通对象"
    );
    const bare = Object.create(null);
    bare.command_id = 8;
    expect(createCommand("SentryCtrlCommand", bare).data).toEqual({ command_id: 8 });
  });
  it.each(valid)("validates and encodes %s", (topic, data) => {
    expect(() => validateCommand(topic, data)).not.toThrow();
    const command = createCommand(topic, data);
    expect(createSeason27Codec().encode(command.topic, command.data).length).toBeGreaterThan(0);
    expect(() => validateCommand(topic, { ...data, typo: 1 })).toThrow("未知字段");
  });
  it("copies byte payloads so a form cannot mutate a prepared command", () => {
    const data = new Uint8Array([1]);
    const command = createCommand("CustomControl", { data });
    data[0] = 9;
    expect(command.data.data).toEqual(new Uint8Array([1]));
  });
  it.each<[UplinkTopic, Record<string, unknown>]>([
    ["KeyboardMouseControl", { keyboard_value: 65536 }],
    ["KeyboardMouseControl", { mouse_x: 0x80000000 }],
    ["KeyboardMouseControl", { mouse_x: NaN }],
    ["KeyboardMouseControl", { left_button_down: 1 }],
    ["CustomControl", { data: new Uint8Array(61) }],
    ["CustomControl", { data: "AQ==" }],
    ["AssemblyCommand", { operation: 3, difficulty: 1 }],
    ["AssemblyCommand", { operation: 0, difficulty: 0 }],
    ["RobotPerformanceSelectionCommand", { shooter: 0 }],
    ["RobotPerformanceSelectionCommand", {}],
    ["CommonCommand", { cmd_type: 1, param: 11 }],
    ["CommonCommand", { cmd_type: 1, param: 0 }],
    ["CommonCommand", { cmd_type: 2, param: -1 }],
    ["RuneActivateCommand", { activate: 0 }],
    ["DartCommand", { target_id: 0 }],
    ["DartCommand", { launch_confirm: "true" }],
    ["SentryCtrlCommand", { command_id: 2 }],
    ["SentryCtrlCommand", { command_id: undefined }],
  ])("rejects invalid %s", (topic, data) => {
    expect(() => validateCommand(topic, data)).toThrow();
  });
  it("keeps role-specific map limits and the 75Hz limit explicit", () => {
    expect(getCommandMinIntervalMs("MapClickCmd")).toBe(3000);
    expect(getCommandMinIntervalMs("MapClickCmd", { mapSource: "gimbal" })).toBe(500);
    expect(getCommandMinIntervalMs("KeyboardMouseControl")).toBeCloseTo(13.333333);
    expect(getCommandMinIntervalMs("DartCommand")).toBe(100);
  });
  it("rejects conflicting map branches, recipient lists and custom icons", () => {
    const base = valid[2][1];
    for (const patch of [
      { robot_id: new Uint8Array(6) },
      { robot_id: new Uint8Array(7) },
      { robot_id: new Uint8Array([1, 0, 7, 0, 0, 0, 0]) },
      { robot_id: new Uint8Array([1, 107, 0, 0, 0, 0, 0]) },
      { robot_id: new Uint8Array([1, 1, 0, 0, 0, 0, 0]) },
      { is_send_all: 2 },
      { enemy_id: 101 },
      { ascii: 77 },
      { map_x: Infinity },
      { map_y: -1 },
      { type: 2, enemy_id: 101 },
    ])
      expect(() => validateCommand("MapClickCmd", { ...base, ...patch })).toThrow();
    expect(() =>
      validateCommand("MapClickCmd", {
        is_send_all: 2,
        robot_id: new Uint8Array(7),
        mode: 1,
        type: 2,
        enemy_id: 101,
      })
    ).not.toThrow();
  });
});
