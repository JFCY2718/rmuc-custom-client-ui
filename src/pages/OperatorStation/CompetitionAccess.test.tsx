// Exercise the real-profile UI with the production ControlSession. Only its IPC
// endpoint is replaced in this test. No network address or robot is contacted.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ControlSession, type ControlStatus } from "../../state/live/controlSession";
import { emptyTelemetry, localTrainingConfig } from "../../state/live/liveTelemetry";
import { applySeason27Message } from "../../state/live/season27Telemetry";
import { useSimulatorStore } from "../../state/live/useSimulatorStore";
import { unarmed } from "../../test/competitionState";
import { OperatorStation } from "./OperatorStation";

type Bridge = NonNullable<ConstructorParameters<typeof ControlSession>[3]>;
type Action = Parameters<Bridge>[0]["action"];

describe("competition terminal consent", () => {
  const original = useSimulatorStore.getState();
  let host: HTMLElement;
  let root: Root;
  let session: ControlSession;
  let state: ControlStatus;
  let requests: Action[];
  let holdGrant: Promise<void> | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    requests = [];
    holdGrant = undefined;
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    session?.dispose();
    host.remove();
    useSimulatorStore.setState(original, true);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    expect(requests.some(({ op }) => ["input", "command", "start"].includes(op))).toBe(false);
  });

  const bridge: Bridge = async ({ connectionId, action }) => {
    expect(connectionId).toBe(state.connectionId);
    state = { ...state, revision: state.revision + 1 };
    if (action.op === "status") return state;
    requests.push(action);
    if (action.op === "arm") {
      state = { ...state, epoch: state.epoch + 1, armed: true, keyboard: action.keyboard };
      const granted = state;
      await holdGrant;
      return granted;
    }
    if (action.op === "disarm") {
      state = { ...state, epoch: state.epoch + 1, armed: false, keyboard: false };
      return state;
    }
    throw Error("Unexpected input or command before manual start");
  };
  async function open(robot = 103, observedId = robot) {
    state = { ...unarmed, robot, observedId };
    const config = { ...localTrainingConfig(robot)!, source: "referee" as const };
    const game = applySeason27Message(
      emptyTelemetry(config),
      "GameStatus",
      {
        current_stage: 4,
        current_round: 1,
        stage_countdown_sec: 300,
      },
      config,
      Date.now()
    );
    const telemetry = applySeason27Message(
      game,
      "RobotStaticStatus",
      {
        robot_id: observedId,
        field_state: 0,
        connection_state: 1,
        alive_state: 1,
      },
      config,
      Date.now()
    );
    session = new ControlSession(state.connectionId, "Competition", robot, bridge);
    useSimulatorStore.setState({
      enabled: true,
      busy: false,
      status: "connected",
      config,
      telemetry,
      sessionId: 9,
      connectionId: state.connectionId,
      matchProfile: "Competition",
      control: session,
    });
    await act(async () => root.render(<OperatorStation onDeveloper={vi.fn()} />));
    const dialog = host.querySelector("dialog")!;
    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
    };
    await click("控制接管");
    expect(host.querySelector('.match-console[data-real="true"]')).not.toBeNull();
    expect(host.textContent).toContain("192.168.12.1:3333");
    expect(host.textContent).toContain("确认接管实机");
    expect(host.textContent).not.toContain("确认接管演练");
    expect(requests).toEqual([]);
  }
  function find(label: string) {
    const item = Array.from(host.querySelectorAll("button,input")).find(
      (b) =>
        b.getAttribute("aria-label") === label ||
        b.textContent?.trim() === label ||
        b.querySelector("b")?.textContent === label
    );
    if (!item) throw Error("Missing UI item " + label);
    return item as HTMLButtonElement | HTMLInputElement;
  }
  const click = async (label: string) => {
    await act(async () => find(label).click());
  };
  const identity = "已核对连接身份";
  const unique = "已确认唯一键鼠来源";
  const approve = "确认接管实机";
  const keys = "指令与键鼠";

  it.each([1, 3, 4, 6, 101, 103, 104, 106])(
    "sends an explicit real grant for %i with two checks, but never starts automatically",
    async (robot) => {
      await open(robot);
      expect(find(approve).disabled).toBe(true);
      await click(identity);
      expect(find(approve).disabled).toBe(false);
      await click(keys);
      expect(find(unique).disabled).toBe(true);
      expect(find(approve).disabled).toBe(true);
      await click("独立画面");
      expect(find(unique).disabled).toBe(false);
      expect(host.textContent).toContain("已在官方选手端选择自定义终端作为唯一键鼠来源");
      await click(approve);
      expect(requests).toEqual([]);
      await click(unique);
      expect(find(approve).disabled).toBe(false);
      await click(approve);
      expect(requests).toEqual([
        { op: "arm", robot, real: true, epoch: unarmed.epoch, keyboard: true },
      ]);
      expect(session.hasAuthority()).toBe(true);
      expect(host.querySelector(".pilot-start")?.textContent).toContain("启动键鼠");
      await act(async () => {
        window.dispatchEvent(
          new KeyboardEvent("keydown", { code: "F10", key: "F10", bubbles: true })
        );
      });
      expect(requests.at(-1)).toEqual({ op: "disarm" });
      expect(session.hasAuthority()).toBe(false);
      expect(host.querySelector(".pilot-start")).toBeNull();
    }
  );
  it.each([7, 107])("only offers individual commands on sentry %i", async (robot) => {
    await open(robot);
    expect(find(keys).disabled).toBe(true);
    await click(keys);
    await click(identity);
    await click(approve);
    expect(requests).toEqual([
      { op: "arm", robot, real: true, epoch: unarmed.epoch, keyboard: false },
    ]);
    expect(host.querySelector(".pilot-start")).toBeNull();
  });
  it("blocks consent on a telemetry mismatch even with a healthy native snapshot", async () => {
    await open(103, 104);
    expect(find(identity).disabled).toBe(true);
    await click(identity);
    expect(find(approve).disabled).toBe(true);
    await click(approve);
    expect(requests).toEqual([]);
    expect(host.querySelector(".console-warn")!.textContent).toContain("104 号机体");
  });
  it("requires fresh consent after a vision switch, epoch change and settlement", async () => {
    await open();
    await click(identity);
    await click(keys);
    await click("独立画面");
    await click(unique);
    await click("终端图传");
    expect(find(unique)).toHaveProperty("checked", false);
    await click("独立画面");
    expect(find(approve).disabled).toBe(true);
    await click(unique);
    expect(find(approve).disabled).toBe(false);
    state = { ...state, epoch: state.epoch + 1 };
    await act(async () => session.poll());
    for (const label of [identity, unique]) expect(find(label)).toHaveProperty("checked", false);
    await click(identity);
    await click(unique);
    state = { ...state, stage: 5, armBlock: "比赛结算中" };
    await act(async () => session.poll());
    for (const label of [identity, unique, approve]) expect(find(label).disabled).toBe(true);
    expect(find(unique)).toHaveProperty("checked", false);
    expect(requests).toEqual([]);
  });
  it("cancels an in-flight real grant if the panel was closed before confirmation arrived", async () => {
    await open();
    await click(identity);
    let finish!: () => void;
    holdGrant = new Promise<void>((resolve) => {
      finish = resolve;
    });
    await click(approve);
    expect(find("核对中…").disabled).toBe(true);
    await click("关闭面板");
    await act(async () => finish());
    expect(requests.map((a) => a.op)).toEqual(["arm", "disarm"]);
    expect(session.hasAuthority()).toBe(false);
    expect(host.querySelector(".pilot-arm.granted")).toBeNull();
    expect(host.querySelector("dialog[open]")).toBeNull();
  });
});
