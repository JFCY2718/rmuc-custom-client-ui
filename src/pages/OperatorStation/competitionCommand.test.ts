import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UPLINK_TOPICS, type UplinkTopic } from "../../protocol/season27/wire";
import {
  emptyTelemetry,
  localTrainingConfig,
  type SimulatorConfig,
} from "../../state/live/liveTelemetry";
import { applySeason27Message } from "../../state/live/season27Telemetry";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import { asFrame, type StationFrame } from "./stationModel";
import { Commands } from "./Commands";
import {
  commandRestriction,
  dartPayload,
  firstCommand,
  mapRecipients,
  performancePayload,
  reviewCommand,
  type CompetitionPanel,
} from "./competitionCommand";

function panel(overrides: Partial<CompetitionPanel> = {}): CompetitionPanel {
  return {
    real: false,
    armed: true,
    reason: "",
    stage: 4,
    epoch: "link-a",
    dartSwitch: false,
    onDrive: vi.fn(),
    onControl: vi.fn(),
    ...overrides,
  };
}

function frameAt(
  id = 3,
  options: {
    at?: number;
    source?: SimulatorConfig["source"];
    stage?: number;
    seconds?: number;
    paused?: boolean;
    identity?: number;
    staticState?: Partial<Record<"connection_state" | "alive_state" | "field_state", number>>;
    health?: number;
    economy?: number;
    door?: number;
    dart?: number;
    dartAge?: number;
    core?: Record<string, number>;
    respawn?: Record<string, boolean | number>;
    gameAge?: number;
    staticAge?: number;
    round?: number;
  } = {}
) {
  const at = options.at ?? Date.now();
  const config = { ...localTrainingConfig(id)!, source: options.source ?? "simulator" };
  let state = emptyTelemetry(config);
  const add = (
    topic: Parameters<typeof applySeason27Message>[1],
    data: Record<string, unknown>,
    age = 0
  ) => {
    state = applySeason27Message(state, topic, data, config, at - age);
  };
  add(
    "GameStatus",
    {
      current_stage: options.stage ?? 4,
      current_round: options.round ?? 1,
      is_paused: options.paused ?? false,
      stage_countdown_sec: options.seconds ?? 401,
    },
    options.gameAge
  );
  add(
    "RobotStaticStatus",
    {
      robot_id: options.identity ?? id,
      connection_state: 1,
      field_state: 0,
      alive_state: 1,
      ...options.staticState,
    },
    options.staticAge
  );
  add("RobotDynamicStatus", { current_health: options.health ?? 200 });
  if (options.core) add("TechCoreMotionStateSync", options.core);
  if (options.respawn) add("RobotRespawnStatus", options.respawn);
  add("GlobalLogisticsStatus", { remaining_economy: options.economy ?? 320 });
  add(
    "DartSelectTargetStatusSync",
    { open: options.door ?? 0, target_id: options.dart ?? 1 },
    options.dartAge
  );
  return asFrame(state, config, at, "live");
}

const review = (
  topic: UplinkTopic,
  payload: Record<string, unknown>,
  frame = frameAt(),
  controls = panel()
) => reviewCommand(topic, payload, frame, controls, 9, "conn", false);

describe("2027 competition command preview", () => {
  it("requires the live connection, current lock and fresh matching telemetry even with other streams active", () => {
    const ok = frameAt();
    expect(commandRestriction("CommonCommand", ok, panel())).toBe("");
    expect(
      commandRestriction(
        "CommonCommand",
        frameAt(103, { source: "referee" }),
        panel({ real: true })
      )
    ).toBe("");
    for (const stale of [
      frameAt(3, { source: "referee" }),
      frameAt(3, { gameAge: 1000 }),
      frameAt(3, { staticAge: 3000 }),
      frameAt(3, { seconds: 0 }),
      frameAt(3, { paused: true }),
      frameAt(3, { identity: 103 }),
      { ...ok, source: "replay" as const },
      { ...ok, source: "demo" as const },
    ])
      expect(commandRestriction("CommonCommand", stale, panel())).not.toBe("");
    expect(commandRestriction("CommonCommand", ok, panel({ real: true }))).not.toBe("");
    expect(commandRestriction("CommonCommand", ok, panel({ armed: false, reason: "未接管" }))).toBe(
      "未接管"
    );
    expect(commandRestriction("CommonCommand", ok, panel({ stage: 1 }))).not.toBe("");
    expect(() =>
      reviewCommand("CommonCommand", { cmd_type: 1, param: 10 }, ok, panel(), 9, null, false)
    ).toThrow("连接");
  });

  it.each([1, 3, 4, 6, 7, 101, 103, 104, 106, 107])(
    "routes only legal live and pre-game controls on slot %i",
    (id) => {
      const role = id % 100;
      const match: UplinkTopic[] = ["MapClickCmd", "CustomControl"];
      if (role !== 7) match.push("KeyboardMouseControl");
      if ([1, 3, 4].includes(role)) match.push("CommonCommand");
      if (role === 1) match.push("AssemblyCommand");
      if ([3, 4].includes(role)) match.push("RuneActivateCommand");
      if ([6, 7].includes(role)) match.push("SentryCtrlCommand");
      if (role === 6) match.push("DartCommand");
      const live = frameAt(id),
        setup = frameAt(id, { stage: 1, seconds: 31 });
      for (const topic of UPLINK_TOPICS) {
        expect(!commandRestriction(topic, live, panel())).toBe(match.includes(topic));
        expect(!commandRestriction(topic, setup, panel({ stage: 1 }))).toBe(
          (topic === "KeyboardMouseControl" && [1, 3, 4].includes(role)) ||
            (topic === "RobotPerformanceSelectionCommand" && role !== 1)
        );
      }
      expect(
        commandRestriction(
          "KeyboardMouseControl",
          frameAt(id, { stage: 1, seconds: 30 }),
          panel({ stage: 1 })
        )
      ).not.toBe("");
      expect(() => review("KeyboardMouseControl", { keyboard_value: 0 }, live)).toThrow();
    }
  );

  it("binds confirmation to identity, session, epoch, match round and wire bytes but not ordinary ticks", () => {
    const payload = { cmd_type: 1, param: 10 };
    const binding = review("CommonCommand", payload).binding;
    expect(review("CommonCommand", payload, frameAt(3, { seconds: 390 })).binding).toBe(binding);
    for (const changed of [
      review("CommonCommand", payload, frameAt(103)),
      review("CommonCommand", payload, frameAt(3, { round: 2 })),
      review("CommonCommand", payload, frameAt(), panel({ epoch: "link-b" })),
      review("CommonCommand", { ...payload, param: 20 }),
      reviewCommand("CommonCommand", payload, frameAt(), panel(), 10, "conn", false),
      reviewCommand("CommonCommand", payload, frameAt(), panel(), 9, "other", false),
    ])
      expect(changed.binding).not.toBe(binding);
  });

  it("locks custom input offline or dead without blocking a legal respawn", () => {
    for (const staticState of [
      { connection_state: 0 },
      { alive_state: 2 },
      { field_state: 1 },
      { alive_state: 0 },
    ]) {
      const state = frameAt(4, { staticState, health: 0 });
      for (const topic of ["CustomControl", "KeyboardMouseControl"] as const)
        expect(commandRestriction(topic, state, panel())).toContain("未上场");
      expect(review("CommonCommand", { cmd_type: 3 }, state).rows.join()).toContain("确认复活");
    }
  });

  it("limits new assembly starts when the other core has priority and binds review to each step", () => {
    const core = (enemy: number, level = 4, step = 0) =>
      frameAt(1, {
        core: {
          basic_state: 1,
          maximum_difficulty_level: level,
          enemy_core_status: enemy,
          putin_state: step,
          move_state: 0,
        },
      });
    const start = (difficulty: number) => ({ operation: 0, difficulty });
    for (const d of [1, 2, 3, 4]) {
      expect(() => review("AssemblyCommand", start(d), core(2))).toThrow("对方正在四级");
      if (d < 4) {
        expect(() => review("AssemblyCommand", start(d), core(1))).not.toThrow();
        expect(() => review("AssemblyCommand", start(d), core(2, 3))).not.toThrow();
      }
    }
    expect(() => review("AssemblyCommand", start(4), core(1))).toThrow("暂不能选择四级");
    const binding = (frame: StationFrame) => review("AssemblyCommand", start(1), frame).binding;
    expect(binding(core(0))).not.toEqual(binding(core(1)));
    expect(binding(core(0))).not.toEqual(binding(core(0, 4, 1)));
    const cancel = (frame: StationFrame) =>
      review("AssemblyCommand", { operation: 2 }, frame).binding;
    expect(cancel(core(2))).toEqual(cancel(core(0, 4, 1)));
  });

  it("rechecks paid respawn permission, quoted price and the free alternative", () => {
    const paid = { cmd_type: 4, param: 0 };
    const revive = (overrides: Record<string, number | boolean> = {}) =>
      frameAt(4, {
        health: 0,
        respawn: {
          is_pending_respawn: true,
          can_free_respawn: false,
          can_pay_for_respawn: true,
          gold_cost_for_respawn: 80,
          ...overrides,
        },
      });
    expect(review("CommonCommand", paid, revive()).rows.join()).toContain("80 金币");
    expect(() => review("CommonCommand", paid, revive({ can_free_respawn: true }))).toThrow(
      "免费复活已就绪"
    );
    expect(() => review("CommonCommand", paid, revive({ can_pay_for_respawn: false }))).toThrow(
      "暂不能兑换"
    );
    expect(() => review("CommonCommand", paid, frameAt(4, { health: 0 }))).toThrow("请等待");
    expect(review("CommonCommand", paid, revive()).binding).not.toEqual(
      review("CommonCommand", paid, revive({ gold_cost_for_respawn: 100 })).binding
    );
  });

  it("tracks actual clock-dependent fees without carrying displayed stale permission into a new review", () => {
    const heal = (seconds: number) =>
      review("CommonCommand", { cmd_type: 6 }, frameAt(4, { seconds }));
    expect(heal(420).rows.join()).toContain("50 金币");
    expect(heal(419).rows.join()).toContain("51 金币");
    expect(heal(419).binding).toEqual(heal(417).binding);
    expect(heal(419).binding).not.toEqual(heal(416).binding);
    expect(() =>
      review("CommonCommand", { cmd_type: 6 }, frameAt(4, { seconds: 416, economy: 51 }))
    ).toThrow("金币不足");
  });

  it("selects only explicit performance fields and preserves zero-valued sentry auto mode", () => {
    const infantry = frameAt(104, { stage: 1 }),
      commander = frameAt(6, { stage: 1 });
    const setup = panel({ stage: 1 });
    expect(firstCommand("CommonCommand", "infantry2", 1)).toBe("RobotPerformanceSelectionCommand");
    expect(firstCommand("MapClickCmd", "aerial", 4)).toBe("MapClickCmd");
    expect(firstCommand("CommonCommand", "sentry", 4)).toBe("SentryCtrlCommand");
    expect(performancePayload("infantry2", { shooter: 0, chassis: 2, sentry_control: 0 })).toEqual({
      chassis: 2,
    });
    expect(performancePayload("infantry1", { shooter: 1, chassis: 0 })).toEqual({ shooter: 1 });
    expect(() => performancePayload("infantry1", { shooter: 0, chassis: 0 })).toThrow();
    expect(performancePayload("aerial", { shooter: 2, chassis: 2, sentry_control: 0 })).toEqual({
      sentry_control: 0,
    });
    expect(
      review("RobotPerformanceSelectionCommand", { sentry_control: 0 }, commander, setup).bytes
    ).toBe(2);
    expect(() =>
      review("RobotPerformanceSelectionCommand", { sentry_control: 1 }, infantry, setup)
    ).toThrow();
    expect(() =>
      review("RobotPerformanceSelectionCommand", { shooter: 1 }, commander, setup)
    ).toThrow();
  });

  it("keeps non-commander recipients local, maps alliance IDs and protects field bounds", () => {
    const infantry = frameAt(103),
      commander = frameAt(106);
    const own = mapRecipients(infantry.config, 2, 255);
    expect(own.is_send_all).toBe(0);
    expect([...own.robot_id]).toEqual([103, 0, 0, 0, 0, 0, 0]);
    const group = mapRecipients(commander.config, 0, 2 | 8 | 128);
    expect([...group.robot_id]).toEqual([101, 103, 107, 0, 0, 0, 0]);
    expect(() => mapRecipients(commander.config, 0, 0)).toThrow();
    const pos = { ...own, type: 1, mode: 2, map_x: 28, map_y: 15 };
    expect(review("MapClickCmd", pos, infantry).rows.join()).toContain("103");
    expect(review("MapClickCmd", { ...pos, ...group }, commander).rows.join()).toContain(
      "101 / 103 / 107"
    );
    expect(() => review("MapClickCmd", { ...pos, ...group }, infantry)).toThrow("仅可");
    expect(() => review("MapClickCmd", { ...pos, map_y: 15.1 }, infantry)).toThrow("标准");
    expect(() =>
      review("MapClickCmd", pos, { ...infantry, config: { ...infantry.config, mapWidth: 29 } })
    ).toThrow("标准");
    expect(() =>
      review("MapClickCmd", { ...pos, robot_id: new Uint8Array([3, 0, 0, 0, 0, 0, 0]) }, infantry)
    ).toThrow("对方");
    const enemy = { ...own, type: 2, mode: 4, ascii: 67, enemy_id: 4 };
    expect(review("MapClickCmd", enemy, infantry).rows.join()).toContain("对方 4 号");
    expect(() => review("MapClickCmd", { ...enemy, enemy_id: 104 }, infantry)).toThrow("对方");
  });

  it("rejects unsupported exchanges, insufficient economy and invalid byte counts", () => {
    const change = { cmd_type: 1, param: 10 };
    expect(review("CommonCommand", change).rows.join()).toContain("10 金币");
    expect(() => review("CommonCommand", change, frameAt(3, { economy: 9 }))).toThrow("不足");
    expect(() => review("CommonCommand", change, frameAt(1))).toThrow("不匹配");
    expect(() => review("CommonCommand", { cmd_type: 2, param: 101 }, frameAt(1))).toThrow("上限");
    expect(() => review("CommonCommand", { cmd_type: 4 })).toThrow("待复活");
    expect(() => review("CommonCommand", change, frameAt(3, { health: 0 }))).toThrow("复活");
    expect(review("CustomControl", { data: new Uint8Array([0, 8, 255]) }).rows.join()).toContain(
      "00 08 FF"
    );
    for (const n of [0, 61])
      expect(() => review("CustomControl", { data: new Uint8Array(n) })).toThrow();
  });

  it("isolates target, gate and launch operations with a fresh matching gate report", () => {
    const command = (action: number, target = 3) => dartPayload(action, target);
    expect(command(3)).toEqual({ target_id: 3 });
    expect(command(1)).toEqual({ open: true });
    expect(command(0)).toEqual({ open: false });
    expect(command(2)).toEqual({ target_id: 3, launch_confirm: true });
    const active = frameAt(6, { door: 2, dart: 3 });
    expect(review("DartCommand", command(2), active).launch).toBe(true);
    expect(review("DartCommand", command(0), active).launch).toBe(false);
    for (const stale of [
      frameAt(6, { door: 0, dart: 3 }),
      frameAt(6, { door: 1, dart: 3 }),
      frameAt(6, { door: 2, dart: 2 }),
      frameAt(6, { door: 2, dart: 3, dartAge: 2500 }),
    ])
      expect(() => review("DartCommand", command(2), stale)).toThrow();
    for (const change of [command(3), command(1), { ...command(2), open: true }])
      expect(() => review("DartCommand", change, active)).toThrow();
    expect(review("DartCommand", command(1), frameAt(6)).rows.join()).toContain("前哨站");
    const controls = panel({ dartOpenBlock: "开门冷却中" });
    expect(() => review("DartCommand", command(1), frameAt(6), controls)).toThrow("开门冷却中");
    const waiting = panel({ dartPending: "等待目标回传" });
    expect(() => review("DartCommand", command(2), active, waiting)).toThrow("等待目标回传");
    expect(review("DartCommand", command(0), active, waiting).launch).toBe(false);
  });

  it("only allows a manual mid-opening retarget with explicit hit permission and only to a base", () => {
    const controls = panel({ dartSwitch: true });
    const open = frameAt(6, { door: 2, dart: 1 });
    const target = { target_id: 2 };
    expect(review("DartCommand", target, open, controls).rows.join()).toContain("限一次");
    expect(() => review("DartCommand", target, open)).toThrow();
    expect(() => review("DartCommand", { target_id: 1 }, open, controls)).toThrow();
    expect(() =>
      review("DartCommand", target, frameAt(6, { door: 1, dart: 1 }), controls)
    ).toThrow();
    expect(() =>
      review("DartCommand", target, frameAt(6, { door: 2, dart: 3 }), controls)
    ).toThrow();
  });
});

describe("competition review workflow", () => {
  let root: Root;
  let host: HTMLDivElement;
  const saved = useSimulatorStore.getState();
  const send27 = vi.fn(async () => {});
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    send27.mockClear();
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    useSimulatorStore.setState(saved, true);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function show(frame: StationFrame, controls = panel(), topic: UplinkTopic = "CommonCommand") {
    act(() => {
      useSimulatorStore.setState({
        enabled: true,
        status: "connected",
        busy: false,
        connectionId: "native-12",
        sessionId: 8,
        telemetry: frame.raw,
        config: frame.config,
        send27,
      });
      root.render(
        createElement(Commands, {
          frame,
          unit: frame.units.find((u) => u.id === frame.config.robot)!,
          waypoint: null,
          calibrated: false,
          initial: topic,
          onTraining: vi.fn(),
          onMap: vi.fn(),
          competition: controls,
        })
      );
    });
  }
  const button = (title: string) => {
    const item = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === title);
    if (!item) throw new Error("Missing button " + title + " · " + host.textContent);
    return item;
  };
  async function click(title: string, detail = 1) {
    const element = button(title);
    await act(async () => {
      element.dispatchEvent(new MouseEvent("click", { bubbles: true, detail }));
    });
  }
  const wait = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  const choose = (label: string, value: string) => {
    const dropdown = host.querySelector<HTMLSelectElement>('select[aria-label="' + label + '"]')!;
    act(() => {
      dropdown.value = value;
      dropdown.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  const reviewed = () => host.querySelector(".competition-review");

  it("shows the real destination and identity, blocks immediate/double click, then sends once only", async () => {
    const f = frameAt(103, { source: "referee" });
    show(f, panel({ real: true }));
    await click("核对指令");
    expect(reviewed()?.textContent).toContain("蓝方 103 号");
    expect(reviewed()?.textContent).toContain("192.168.12.1:3333");
    expect(button("确认发送至实机").disabled).toBe(true);
    await click("确认发送至实机");
    wait(460);
    const repeat = new KeyboardEvent("keydown", {
      key: "Enter",
      code: "Enter",
      repeat: true,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      button("确认发送至实机").dispatchEvent(repeat);
    });
    expect(repeat.defaultPrevented).toBe(true);
    await click("确认发送至实机", 2);
    expect(send27).not.toHaveBeenCalled();
    await click("确认发送至实机");
    expect(send27).toHaveBeenCalledExactlyOnceWith("CommonCommand", { cmd_type: 1, param: 10 });
    expect(reviewed()).toBeNull();
    expect(host.textContent).toContain("已提交实机指令");
  });

  it("cancels on input edits, blur, expiry, lost authorization, new round, or changed epoch", async () => {
    show(frameAt());
    await click("核对指令");
    choose("操作类型", "5");
    expect(reviewed()).toBeNull();
    await click("核对指令");
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    expect(reviewed()).toBeNull();
    await click("核对指令");
    wait(8001);
    expect(reviewed()).toBeNull();
    for (const [controls, f] of [
      [panel({ armed: false }), frameAt()],
      [panel({ epoch: "rotated" }), frameAt()],
      [panel(), frameAt(3, { round: 2 })],
    ] as const) {
      show(frameAt());
      await click("核对指令");
      expect(reviewed()).not.toBeNull();
      show(f, controls);
      expect(reviewed()).toBeNull();
    }
    expect(send27).not.toHaveBeenCalled();
  });

  it("rechecks live data at the click even when the visible frame has not updated", async () => {
    show(frameAt());
    await click("核对指令");
    wait(460);
    act(() => {
      useSimulatorStore.setState({ telemetry: frameAt(3, { paused: true }).raw });
    });
    await click("确认发送至本机");
    expect(send27).not.toHaveBeenCalled();
    expect(host.textContent).toContain("比赛已暂停");
  });

  it("passes the reviewed target as a local precondition, keeping the open wire body separate", async () => {
    show(frameAt(106, { door: 0, dart: 3 }), panel(), "DartCommand");
    choose("操作", "1");
    await click("核对指令");
    wait(500);
    await click("确认发送至本机");
    expect(send27).toHaveBeenCalledExactlyOnceWith("DartCommand", { open: true }, 3);
  });

  it("requires explicit gate consent again after a target update", async () => {
    show(frameAt(106, { door: 2, dart: 2 }), panel(), "DartCommand");
    choose("操作", "2");
    await click("核对指令");
    wait(460);
    expect(button("确认发送至本机").disabled).toBe(true);
    const check = () => host.querySelector<HTMLInputElement>(".review-consent input")!;
    act(() => check().click());
    expect(button("确认发送至本机").disabled).toBe(false);
    show(frameAt(106, { door: 2, dart: 3 }));
    expect(reviewed()).toBeNull();
    choose("飞镖目标", "3");
    await click("核对指令");
    wait(480);
    expect(check().checked).toBe(false);
    act(() => check().click());
    await click("确认发送至本机");
    expect(send27).toHaveBeenCalledExactlyOnceWith("DartCommand", {
      target_id: 3,
      launch_confirm: true,
    });
  });

  it("encodes only the selected pre-game setting and keeps the current settings visible", async () => {
    const setup = frameAt(104, { stage: 1 });
    show(setup, panel({ stage: 1 }));
    await click("核对指令");
    expect(reviewed()).toBeNull();
    expect(host.textContent).toContain("至少选择");
    choose("发射机构", "1");
    await click("核对指令");
    expect(reviewed()?.textContent).toContain("冷却优先");
    wait(455);
    await click("确认发送至本机");
    expect(send27).toHaveBeenCalledExactlyOnceWith("RobotPerformanceSelectionCommand", {
      shooter: 1,
    });
  });

  it("lets the commander address exactly the selected team members with sentry cost warning", async () => {
    show(frameAt(106), panel(), "MapClickCmd");
    choose("标记模式", "2");
    await click("01 重装");
    await click("核对指令");
    expect(reviewed()?.textContent).toContain("101 / 107");
    expect(reviewed()?.textContent).toContain("50 金币");
    wait(455);
    await click("确认发送至本机");
    expect(send27).toHaveBeenCalledExactlyOnceWith(
      "MapClickCmd",
      expect.objectContaining({
        is_send_all: 0,
        enemy_id: 3,
        robot_id: Uint8Array.of(101, 107, 0, 0, 0, 0, 0),
      })
    );
    expect(button("3 秒后可用").disabled).toBe(true);
  });

  it("reviews 60 custom bytes exactly, cancels on edits, and leaves no payload in the log", async () => {
    show(frameAt(3), panel(), "CustomControl");
    const input = host.querySelector("textarea")!;
    const write = (text: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(
          input,
          text
        );
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    expect(input.value).toBe("");
    write("00 ff 7b");
    await click("核对指令");
    expect(reviewed()?.textContent).toContain("00 FF 7B");
    write("00 ff 7c");
    expect(reviewed()).toBeNull();
    const bytes = Uint8Array.from({ length: 60 }, (_, index) => index);
    write(Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join(" "));
    await click("核对指令");
    expect(reviewed()?.textContent).toContain("60 字节");
    expect(reviewed()?.textContent).toContain("38 39 3A 3B");
    wait(455);
    await click("确认发送至本机");
    expect(send27).toHaveBeenCalledExactlyOnceWith("CustomControl", { data: bytes });
    expect(host.querySelector(".action-log")?.textContent).not.toContain("38 39 3A 3B");
  });

  it("sends only the sentry request, then waits for a separate outcome", async () => {
    show(frameAt(7));
    choose("哨兵指令", "9");
    await click("核对指令");
    expect(reviewed()?.textContent).toContain("移动姿态");
    wait(455);
    await click("确认发送至本机");
    expect(send27).toHaveBeenCalledExactlyOnceWith("SentryCtrlCommand", { command_id: 9 });
    act(() => {
      useSimulatorStore.setState({
        commands: [{ id: 11, commandId: 9, at: Date.now(), text: "等待回执", pending: true }],
      });
    });
    expect(button("等待回执").disabled).toBe(true);
    expect(host.textContent).not.toContain("成功");
  });

  it("never sends after the source changes or a confirmation is canceled", async () => {
    show(frameAt(4), panel(), "RuneActivateCommand");
    await click("核对指令");
    await click("取消");
    expect(reviewed()).toBeNull();
    await click("核对指令");
    wait(455);
    act(() => {
      useSimulatorStore.setState({ config: frameAt(4, { source: "referee" }).config });
    });
    await click("确认发送至本机");
    expect(send27).not.toHaveBeenCalled();
    show(frameAt(4), panel(), "RuneActivateCommand");
    await click("核对指令");
    wait(455);
    await click("确认发送至本机");
    expect(send27).toHaveBeenCalledExactlyOnceWith("RuneActivateCommand", { activate: 1 });
  });

  it("does not approve or report success after a bridge failure", async () => {
    show(frameAt(1), panel(), "AssemblyCommand");
    send27.mockRejectedValueOnce(new Error("连接已变更"));
    await click("核对指令");
    wait(455);
    await click("确认发送至本机");
    expect(send27).toHaveBeenCalledExactlyOnceWith("AssemblyCommand", {
      operation: 0,
      difficulty: 1,
    });
    expect(host.textContent).toContain("连接已变更");
    expect(reviewed()).toBeNull();
    expect(host.textContent).not.toContain("已提交");
  });

  it("hands off lock and drive actions without exposing the simulator keyboard sender", async () => {
    const controls = panel({ armed: false });
    show(frameAt(), controls, "KeyboardMouseControl");
    await click("前往接管");
    expect(controls.onControl).toHaveBeenCalledTimes(1);
    show(frameAt(), { ...controls, armed: true }, "KeyboardMouseControl");
    expect(host.querySelector(".input-zone")).toBeNull();
    await click("返回作战视图");
    expect(controls.onDrive).toHaveBeenCalledTimes(1);
    expect(send27).not.toHaveBeenCalled();
  });
});
