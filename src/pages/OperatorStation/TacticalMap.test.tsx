import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyTelemetry, localTrainingConfig } from "../../state/live/liveTelemetry";
import { applySeason27Message } from "../../state/live/season27Telemetry";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import { calibrationStorageKey, fitCalibration, saveCalibration } from "./calibration";
import { OperatorStation } from "./OperatorStation";

// Mount the real station and drawer against an in-memory snapshot. No native
// bridge, network connection or keyboard/mouse authority is needed to plan a pin.
describe("competition tactical map", () => {
  const original = useSimulatorStore.getState();
  const config = { ...localTrainingConfig(103)!, source: "referee" as const };
  const storageKey = calibrationStorageKey(config);
  const send27 = vi.fn(async () => {});
  let host: HTMLElement;
  let root: Root;
  let previousCalibration: string | null;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    previousCalibration = localStorage.getItem(storageKey);
    localStorage.removeItem(storageKey);
    send27.mockClear();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    useSimulatorStore.setState(original, true);
    if (previousCalibration === null) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, previousCalibration);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    expect(send27).not.toHaveBeenCalled();
  });

  function show(profile: "Competition" | "Rehearsal" | "readonly" | "offline" = "Competition") {
    const current = profile === "Rehearsal" ? { ...config, source: "simulator" as const } : config;
    const game = applySeason27Message(
      emptyTelemetry(current),
      "GameStatus",
      { current_stage: 4, current_round: 1, stage_countdown_sec: 380 },
      current,
      Date.now()
    );
    const telemetry = applySeason27Message(
      game,
      "RobotStaticStatus",
      { robot_id: 103 },
      current,
      Date.now()
    );
    const connected = profile !== "offline";
    useSimulatorStore.setState({
      enabled: connected,
      busy: false,
      status: connected ? "connected" : "idle",
      config: current,
      sessionId: 7,
      connectionId: connected ? "link-a" : null,
      matchProfile: profile === "Competition" || profile === "Rehearsal" ? profile : undefined,
      control: undefined,
      telemetry,
      send27,
    });
    act(() => root.render(<OperatorStation onDeveloper={vi.fn()} />));
    // jsdom does not implement the modal methods.
    const modal = host.querySelector("dialog")!;
    modal.showModal = () => {
      modal.open = true;
    };
    modal.close = () => {
      modal.open = false;
    };
    click(connected ? "战术地图" : "赛事复盘");
  }

  function find(label: string) {
    return Array.from(host.querySelectorAll("button")).find(
      (b) => b.getAttribute("aria-label") === label || b.textContent?.trim() === label
    );
  }
  function click(label: string) {
    const button = find(label);
    expect(button, label).toBeDefined();
    act(() => button!.click());
  }
  function key(key: string) {
    act(() => {
      host
        .querySelector(".battle-map")!
        .dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    });
  }
  function place() {
    click("本地标记");
    key("ArrowRight");
    key("Enter");
    expect(host.querySelector(".map-waypoint")).not.toBeNull();
  }
  function update(
    topic: "GameStatus" | "RobotStaticStatus" | "RadarInfoToClient",
    data: Record<string, unknown>
  ) {
    act(() => {
      const { telemetry, config } = useSimulatorStore.getState();
      useSimulatorStore.setState({
        telemetry: applySeason27Message(telemetry, topic, data, config, Date.now()),
      });
    });
  }
  function noPoint() {
    expect(host.querySelector(".map-waypoint")).toBeNull();
    expect(find("标记指令")).toBeUndefined();
    expect(find("取消标记")).toBeUndefined();
  }

  it.each(["Competition", "Rehearsal"] as const)(
    "%s exposes the pin drawer for manual review and never sends automatically",
    (profile) => {
      show(profile);
      place();
      click("标记指令");
      const drawer = host.querySelector("dialog[open]")!;
      expect(drawer.textContent).toContain("地图标记");
      expect(drawer.textContent).toContain("蓝方 103 号");
      expect(drawer.textContent).toContain("13.72 , 7.5 m");
      expect(drawer.textContent).toContain(
        profile === "Competition" ? "192.168.12.1:3333" : "127.0.0.1:3333"
      );
      expect(find("前往接管")).toBeDefined();
      expect(find("核对指令")?.disabled).toBe(true);
    }
  );

  it.each(["readonly", "offline"] as const)("keeps %s local-only", (profile) => {
    show(profile);
    place();
    expect(find("标记指令")).toBeUndefined();
    key("c");
    expect(host.querySelector("dialog[open]")).toBeNull();
  });

  it("keeps a pin across sparse telemetry and view rotation, but expires both pin and cursor on reconnect", () => {
    show();
    place();
    update("GameStatus", { current_stage: 4, stage_countdown_sec: 379 });
    click("切换地图视角");
    expect(find("标记指令")).toBeDefined();
    click("本地标记");
    key("ArrowLeft");
    act(() => useSimulatorStore.setState({ connectionId: "link-b" }));
    key("Enter");
    noPoint();
    place();
    act(() => useSimulatorStore.setState({ connectionId: "link-c" }));
    noPoint();
  });

  it("does not offer the previous round's coordinates even in an open drawer", () => {
    show();
    place();
    click("标记指令");
    update("GameStatus", { current_stage: 4, current_round: 2, stage_countdown_sec: 418 });
    expect(host.querySelector("dialog")?.textContent).toContain("请先在战术地图放置本地标记");
    click("关闭面板");
    noPoint();
    place();
    update("GameStatus", { current_stage: 5 });
    noPoint();
  });

  it("cannot present a previous coordinate as the selected enemy's command", () => {
    show();
    place();
    update("RadarInfoToClient", {
      RadarSingleRobotInfo: Array.from({ length: 8 }, (_, index) =>
        index === 0 ? { target_pos_x: 1000, target_pos_y: 500, is_high_light: 1 } : {}
      ),
    });
    // Positions are ordinary readings and appear with the next redraw.
    act(() => vi.advanceTimersByTime(50));
    if (find("显示对方位置")) click("显示对方位置");
    click("查看对方重装");
    expect(find("标记指令")).toBeUndefined();
    expect(host.querySelector(".map-hint")?.textContent).toContain("对方 01");
    click("查看对方重装");
    expect(find("标记指令")).toBeDefined();
  });

  it("invalidates marks across identity loss and recovery, even on the same connection", () => {
    show();
    place();
    update("RobotStaticStatus", { robot_id: 3 });
    noPoint();
    expect(find("本地标记")?.disabled).toBe(true);
    update("RobotStaticStatus", { robot_id: 103 });
    update("GameStatus", { current_stage: 4, current_round: 1, stage_countdown_sec: 372 });
    noPoint();
    expect(find("本地标记")?.disabled).toBe(false);
  });

  function calibratedMap() {
    const controls = [
      [0, 0],
      [100, 0],
      [0, 100],
      [100, 100],
    ].map(([x, y], index) => ({
      id: String(index),
      world: { x, y },
      map: { x: x * 0.8 + 10, y },
    }));
    saveCalibration(config, { enabled: true, controls, fit: fitCalibration(controls) });
    show();
  }

  it("never commits the previous cursor when Enter is pressed outside the calibrated field", () => {
    calibratedMap();
    click("本地标记");
    const area = host.querySelector(".battle-map")!;
    vi.spyOn(area, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
    const hover = (clientX: number) =>
      act(() => {
        area.dispatchEvent(new MouseEvent("mousemove", { clientX, clientY: 50, bubbles: true }));
      });
    hover(55);
    hover(98);
    key("Enter");
    expect(host.querySelector(".map-hint")?.textContent).toContain("超出标定范围");
    expect(find("标记指令")).toBeUndefined();
    hover(70);
    key("Enter");
    click("标记指令");
    expect(host.querySelector("dialog[open]")?.textContent).toContain("7 , 7.5 m");
  });

  it("discards a pin when calibration is disabled, without reviving it when re-enabled", () => {
    calibratedMap();
    place();
    click("设置");
    click("地图标定");
    const enabled = host.querySelector<HTMLInputElement>(".calibration-enable input")!;
    expect(enabled.checked).toBe(true);
    act(() => enabled.click());
    noPoint();
    act(() => enabled.click());
    click("关闭面板");
    noPoint();
  });
});
