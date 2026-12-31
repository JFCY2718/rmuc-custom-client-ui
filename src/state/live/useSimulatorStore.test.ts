import { afterEach, expect, it, vi } from "vitest";
import { TauriMqttClient } from "../../lib/tauri/runtime";
import { useSimulatorStore } from "./useSimulatorStore";
import { DEFAULT_SIMULATOR, TERMINAL_2027, type SimulatorConfig } from "./liveTelemetry";
import { codec27, prepareReplay } from "./recording";
import { createKeyboardCapture, neutralKeyboardFrame } from "../../protocol/season27/keyboard";
import { createOfficialV2Codec } from "../../protocol/protobuf/official-v2/createOfficialV2Codec";
import { UPLINK_TOPICS } from "../../protocol/season27/wire";

vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true }));
vi.mock("../../lib/tauri/runtime", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/tauri/runtime")>();
  return {
    ...actual,
    TauriMqttClient: vi.fn(
      class {
        connect = vi.fn(async () => undefined);
        disconnect = vi.fn(async () => undefined);
        subscribe = vi.fn(async () => () => undefined);
        publish = vi.fn(async () => undefined);
      }
    ),
  };
});
afterEach(async () => {
  const current = vi.mocked(TauriMqttClient).mock.results.at(-1)?.value;
  current?.disconnect.mockResolvedValue(undefined);
  await useSimulatorStore.getState().useDemo();
  vi.useRealTimers();
  vi.clearAllMocks();
  localStorage.clear();
});

const connection = (connected = true) => ({
  connected,
  profile: "Simulator" as const,
  reconnect_count: 0,
  dropped_inbound: 0,
});

it("keeps a partial subscription warning visible while healthy topics remain connected", async () => {
  const { changed } = await open();
  changed({ ...connection(), last_error: "MQTT 订阅被拒绝", dropped_inbound: 2 } as Parameters<
    typeof changed
  >[0]);
  expect(useSimulatorStore.getState()).toMatchObject({
    status: "connected",
    error: "MQTT 订阅被拒绝",
    dropped: 2,
  });
  changed(connection());
  expect(useSimulatorStore.getState().error).toBe("");
});
it("shows cumulative successful reconnects separately from retry attempts and terminal failure", async () => {
  const { changed, packet } = await open();
  packet("GameStatus", codec27.encode("GameStatus", { current_stage: 4 }));
  await useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 });
  changed({
    ...connection(false),
    retry_attempt: 3,
    reconnect_exhausted: false,
    reconnect_count: 0,
  } as Parameters<typeof changed>[0]);
  expect(useSimulatorStore.getState()).toMatchObject({
    status: "disconnected",
    retryAttempt: 3,
    reconnects: 0,
    reconnectExhausted: false,
  });
  expect(useSimulatorStore.getState().telemetry.seen).toEqual({});
  expect(useSimulatorStore.getState().commands[0].pending).toBe(false);
  changed({
    ...connection(),
    retry_attempt: 0,
    reconnect_count: 1,
    connection_id: "fresh-1",
  } as Parameters<typeof changed>[0]);
  changed({ ...connection(false), retry_attempt: 2, reconnect_count: 1 } as Parameters<
    typeof changed
  >[0]);
  changed({
    ...connection(),
    retry_attempt: 0,
    reconnect_count: 2,
    connection_id: "fresh-2",
  } as Parameters<typeof changed>[0]);
  expect(useSimulatorStore.getState()).toMatchObject({
    status: "connected",
    reconnects: 2,
    retryAttempt: 0,
    connectionId: "fresh-2",
  });
  changed({
    ...connection(false),
    retry_attempt: 10,
    reconnect_count: 2,
    reconnect_exhausted: true,
    last_error: "exhausted",
  } as Parameters<typeof changed>[0]);
  expect(useSimulatorStore.getState()).toMatchObject({
    status: "error",
    reconnects: 2,
    retryAttempt: 10,
    reconnectExhausted: true,
    connectionId: null,
  });
  expect(useSimulatorStore.getState().error).toContain("耗尽");
  await expect(
    useSimulatorStore.getState().send27("RuneActivateCommand", { activate: 1 })
  ).rejects.toThrow("未连接");
  expect(await useSimulatorStore.getState().useDemo()).toBe(true);
  expect(useSimulatorStore.getState()).toMatchObject({
    retryAttempt: 0,
    reconnectExhausted: false,
  });
});
async function open(config: SimulatorConfig = TERMINAL_2027) {
  await useSimulatorStore.getState().connect(config);
  const transport = vi.mocked(TauriMqttClient).mock.results.at(-1)!.value;
  const changed = vi.mocked(TauriMqttClient).mock.calls.at(-1)![1]!;
  changed(connection());
  const packet = (topic: string, payload: Uint8Array, at = Date.now()) => {
    const callback = transport.subscribe.mock.calls.find(
      (call: unknown[]) => call[0] === topic
    )?.[1];
    callback({ topic, payload, receivedAt: at });
  };
  return { transport, changed, packet };
}

it("keeps the most recent damaged packet diagnostic through state polls and clears it on a new session", async () => {
  const { changed, packet } = await open();
  packet("GameStatus", Uint8Array.of(0x80), 1200);
  changed(connection());
  const current = useSimulatorStore.getState();
  expect(current.malformed).toBe(1);
  expect(current.lastMalformed).toMatchObject({ at: 1200, bytes: 1, topic: "GameStatus" });
  expect(current.hasRecording()).toBe(false);
  await current.useDemo();
  await open();
  expect(useSimulatorStore.getState().lastMalformed).toBeUndefined();
});
it("isolates old state callbacks and inbound packets after a new session starts", async () => {
  const old = await open();
  old.packet("GameStatus", codec27.encode("GameStatus", { current_stage: 4 }));
  expect(useSimulatorStore.getState().hasRecording()).toBe(true);
  const oldId = useSimulatorStore.getState().sessionId;
  expect(await useSimulatorStore.getState().useDemo()).toBe(true);
  expect(useSimulatorStore.getState().hasRecording()).toBe(true);
  const fresh = await open({ ...TERMINAL_2027, team: "blue", robot: "hero" });
  expect(useSimulatorStore.getState().sessionId).toBeGreaterThan(oldId);
  expect(useSimulatorStore.getState().pastSessions[0]).toMatchObject({ id: oldId, count: 2 });
  expect(
    useSimulatorStore
      .getState()
      .recording(oldId)
      ?.entries.map((e) => e[1])
  ).toEqual(["GameStatus", "disconnect"]);
  expect(useSimulatorStore.getState().recording(oldId)?.config.team).toBe("red");
  expect(useSimulatorStore.getState().recording()).toBeNull();
  expect(useSimulatorStore.getState().hasRecording()).toBe(false);
  old.changed(connection(false));
  old.packet("GameStatus", codec27.encode("GameStatus", { current_stage: 5 }));
  expect(useSimulatorStore.getState()).toMatchObject({ status: "connected", received: 0 });
  expect(useSimulatorStore.getState().hasRecording()).toBe(false);
  fresh.packet("GameStatus", codec27.encode("GameStatus", { current_stage: 4 }));
  expect(useSimulatorStore.getState().recording()?.config.team).toBe("blue");
  useSimulatorStore.getState().forgetSession(oldId);
  expect(useSimulatorStore.getState().recording(oldId)).toBeNull();
  expect(useSimulatorStore.getState().recording()?.config.team).toBe("blue");
});

it("keeps the last playable recording and history after a connected but silent interval", async () => {
  vi.useFakeTimers();
  const { packet } = await open();
  const state = useSimulatorStore.getState;
  const id = state().sessionId;
  packet("RobotDynamicStatus", codec27.encode("RobotDynamicStatus", { current_health: 173 }));
  await vi.advanceTimersByTimeAsync(600001);
  expect(await state().useDemo()).toBe(true);
  expect(state().hasRecording()).toBe(true);
  expect(prepareReplay(state().recording()).frame(0).game.robots.infantry1.hp).toBe(173);
  await open();
  expect(state().hasRecording()).toBe(false);
  expect(prepareReplay(state().recording(id)).frame(0).game.robots.infantry1.hp).toBe(173);
});

it("counts rejected late packets for diagnostics but never re-times them into a replay", async () => {
  const { packet } = await open();
  const accepted = codec27.encode("RobotDynamicStatus", { current_health: 128 });
  const stale = codec27.encode("RobotDynamicStatus", { current_health: 1 });
  packet("RobotDynamicStatus", accepted, 9000);
  packet("RobotDynamicStatus", stale, 8000);
  const state = useSimulatorStore.getState();
  expect(state.received).toBe(2);
  expect(state.topicSummary(10000).find((t) => t.topic === "RobotDynamicStatus")?.received).toBe(2);
  expect(state.telemetry.game.robots.infantry1.hp).toBe(128);
  const run = prepareReplay(state.recording());
  expect(run.recording.entries).toHaveLength(1);
  expect(run.frame(0).game.robots.infantry1.hp).toBe(128);
});

it("keeps wrong-identity packets diagnosable without confirming sentry commands across identities", async () => {
  const { packet, transport } = await open();
  const state = useSimulatorStore.getState;
  const send = () => state().send27("SentryCtrlCommand", { command_id: 8 });
  const reply = () =>
    packet(
      "SentryCtrlResult",
      codec27.encode("SentryCtrlResult", { command_id: 8, result_code: 0 })
    );
  const robot = (robot_id: number) =>
    packet("RobotStaticStatus", codec27.encode("RobotStaticStatus", { robot_id }));
  await send();
  robot(103);
  expect(state().commands[0].pending).toBe(false);
  expect(state().commands[0].text).toContain("身份不匹配");
  reply();
  expect(state().commands[0].text).toContain("未知");
  await expect(send()).rejects.toThrow(/身份不匹配/);
  await expect(state().send27("RuneActivateCommand", { activate: 1 })).rejects.toThrow(
    /身份不匹配/
  );
  await state().sendSentry(9);
  expect(state().error).toContain("身份不匹配");
  robot(3);
  reply();
  expect(state().commands[0].text).toContain("未知");
  await expect(send()).rejects.toThrow(/结果未知/);
  expect(transport.publish).toHaveBeenCalledTimes(1);
  expect(
    state()
      .recording()
      ?.entries.map((e) => e[1])
  ).toEqual(["RobotStaticStatus", "SentryCtrlResult", "RobotStaticStatus", "SentryCtrlResult"]);
});

it.each([
  ["red", "hero", "1"],
  ["red", "infantry1", "3"],
  ["red", "infantry2", "4"],
  ["red", "aerial", "6"],
  ["red", "sentry", "7"],
  ["blue", "hero", "101"],
  ["blue", "infantry1", "103"],
  ["blue", "infantry2", "104"],
  ["blue", "aerial", "106"],
  ["blue", "sentry", "107"],
] as const)("uses the 2027 %s %s identity %s", async (team, robot, id) => {
  const { transport } = await open({ ...TERMINAL_2027, team, robot });
  expect(TauriMqttClient).toHaveBeenLastCalledWith(
    expect.objectContaining({ client_id: id, broker_host: "127.0.0.1" }),
    expect.any(Function)
  );
  await useSimulatorStore.getState().send27("CustomControl", { data: new Uint8Array([1]) });
  expect(transport.publish).toHaveBeenCalledTimes(1);
});

it("rejects all 2027 writes on a referee connection, including the legacy entry point", async () => {
  const { transport } = await open({ ...TERMINAL_2027, source: "referee" });
  for (const topic of UPLINK_TOPICS)
    await expect(useSimulatorStore.getState().send27(topic, {})).rejects.toThrow("本机模拟器");
  await useSimulatorStore.getState().sendSentry(8);
  expect(transport.publish).not.toHaveBeenCalled();
});

it("keeps a failed disconnect owned and reports useDemo failure for retry", async () => {
  const { transport, changed } = await open();
  transport.disconnect.mockRejectedValueOnce(new Error("cleanup failed"));
  expect(await useSimulatorStore.getState().useDemo()).toBe(false);
  expect(useSimulatorStore.getState()).toMatchObject({
    enabled: true,
    status: "error",
    busy: false,
  });
  changed(connection());
  expect(useSimulatorStore.getState().status).toBe("error");
  await expect(
    useSimulatorStore.getState().send27("RuneActivateCommand", { activate: 1 })
  ).rejects.toThrow("未连接");
  await useSimulatorStore.getState().connect(TERMINAL_2027);
  expect(TauriMqttClient).toHaveBeenCalledTimes(1);
  expect(await useSimulatorStore.getState().useDemo()).toBe(true);
  expect(useSimulatorStore.getState().enabled).toBe(false);
  expect(transport.disconnect).toHaveBeenCalledTimes(2);
});

it("marks pending results unknown immediately during disconnect and keeps late replies ignored", async () => {
  vi.useFakeTimers();
  const { packet, changed } = await open();
  await useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 });
  changed(connection(false));
  expect(useSimulatorStore.getState().commands[0]).toMatchObject({ pending: false });
  expect(useSimulatorStore.getState().commands[0].text).toContain("未知");
  changed(connection());
  packet("SentryCtrlResult", codec27.encode("SentryCtrlResult", { command_id: 8, result_code: 0 }));
  await vi.advanceTimersByTimeAsync(5001);
  expect(useSimulatorStore.getState().commands[0].text).toContain("连接中断");
  await expect(
    useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 })
  ).rejects.toThrow("未知");
});

it("enforces the operator's 3-second map interval across quick actions", async () => {
  vi.useFakeTimers();
  await open();
  const payload = {
    is_send_all: 2,
    robot_id: new Uint8Array(7),
    mode: 1,
    type: 1,
    map_x: 1,
    map_y: 2,
  };
  await useSimulatorStore.getState().send27("MapClickCmd", payload);
  await vi.advanceTimersByTimeAsync(2999);
  await expect(useSimulatorStore.getState().send27("MapClickCmd", payload)).rejects.toThrow("过快");
  await vi.advanceTimersByTimeAsync(1);
  await expect(
    useSimulatorStore.getState().send27("MapClickCmd", payload)
  ).resolves.toBeUndefined();
});

it("uses actual monotonic intervals despite wall-clock jumps, including a final keyboard release", async () => {
  vi.useFakeTimers();
  const { transport } = await open();
  const times: number[] = [];
  transport.publish.mockImplementation(async () => {
    times.push(performance.now());
  });
  await useSimulatorStore.getState().send27("CustomControl", { data: new Uint8Array() });
  vi.setSystemTime(Date.now() + 60_000);
  await expect(
    useSimulatorStore.getState().send27("CustomControl", { data: new Uint8Array() })
  ).rejects.toThrow("过快");
  await vi.advanceTimersByTimeAsync(14);
  vi.setSystemTime(Date.now() - 120_000);
  await useSimulatorStore.getState().send27("CustomControl", { data: new Uint8Array() });
  const region = document.createElement("div");
  document.body.append(region);
  const capture = createKeyboardCapture({ send: useSimulatorStore.getState().send27 });
  capture.attach(region);
  capture.setConnected(true);
  capture.start();
  region.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
  await vi.advanceTimersByTimeAsync(1);
  capture.stop();
  await vi.advanceTimersByTimeAsync(14);
  expect(times[3] - times[2]).toBeGreaterThanOrEqual(1000 / 75);
  const sent = transport.publish.mock.calls.at(-1);
  expect(codec27.decode(sent[0], sent[1])).toEqual(neutralKeyboardFrame());
  capture.dispose();
  region.remove();
});

it("blocks uncertain retries after a timeout, until the late reply or a reconnect decides", async () => {
  vi.useFakeTimers();
  const { transport, changed, packet } = await open();
  await useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 });
  packet("SentryCtrlResult", codec27.encode("SentryCtrlResult", { command_id: 7, result_code: 0 }));
  expect(useSimulatorStore.getState().commands[0].pending).toBe(true);
  await vi.advanceTimersByTimeAsync(5000);
  expect(useSimulatorStore.getState().commands[0].text).toContain("超时");
  await expect(
    useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 })
  ).rejects.toThrow("未知");
  packet("SentryCtrlResult", codec27.encode("SentryCtrlResult", { command_id: 8, result_code: 0 }));
  expect(useSimulatorStore.getState().commands[0].text).toBe("模拟器确认成功");
  await useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 });
  await vi.advanceTimersByTimeAsync(5000);
  changed(connection(false));
  changed(connection());
  await expect(
    useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 })
  ).rejects.toThrow("未知");
  await useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 9 });
  packet("SentryCtrlResult", codec27.encode("SentryCtrlResult", { command_id: 9, result_code: 0 }));
  expect(useSimulatorStore.getState().commands[0]).toMatchObject({
    pending: false,
    text: "模拟器确认成功",
  });
  expect(transport.publish).toHaveBeenCalledTimes(3);
});

it("starts over when the system clock is set back instead of showing old readings as fresh", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(100000);
  const { packet } = await open();
  const hp = (current_health: number) =>
    packet("RobotDynamicStatus", codec27.encode("RobotDynamicStatus", { current_health }));
  const read = () => useSimulatorStore.getState().telemetry.game.robots.infantry1.hp;
  hp(128);
  vi.setSystemTime(99000);
  hp(127);
  expect(read()).toBe(128);
  vi.setSystemTime(40000);
  hp(126);
  expect(read()).toBe(126);
});

it("propagates a strict publish failure without leaking its late rejection into a later session", async () => {
  const old = await open();
  let reject!: (error: Error) => void;
  old.transport.publish.mockImplementationOnce(
    () =>
      new Promise<void>((_, fail) => {
        reject = fail;
      })
  );
  const sending = useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 });
  const rejected = expect(sending).rejects.toThrow("late failure");
  await useSimulatorStore.getState().useDemo();
  const fresh = await open();
  await useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 });
  reject(new Error("late failure"));
  await rejected;
  expect(useSimulatorStore.getState().commands[0]).toMatchObject({
    pending: true,
    text: "等待模拟器回执",
  });
  fresh.packet(
    "SentryCtrlResult",
    codec27.encode("SentryCtrlResult", { command_id: 8, result_code: 0 })
  );
  expect(useSimulatorStore.getState().commands[0].pending).toBe(false);
});

it("reports a strict sentry publish failure and prevents ambiguous same-command retries", async () => {
  const { transport } = await open();
  transport.publish.mockRejectedValueOnce(new Error("publish failed"));
  await expect(
    useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 })
  ).rejects.toThrow("publish failed");
  expect(useSimulatorStore.getState().commands[0]).toMatchObject({ pending: false });
  expect(useSimulatorStore.getState().commands[0].text).toContain("结果未知");
  await expect(
    useSimulatorStore.getState().send27("SentryCtrlCommand", { command_id: 8 })
  ).rejects.toThrow("未知");
});

it("retains 2026 binary command and telemetry compatibility without allowing the 2027 entry point", async () => {
  const { transport, packet } = await open(DEFAULT_SIMULATOR);
  expect(TauriMqttClient).toHaveBeenLastCalledWith(
    expect.objectContaining({
      client_id: expect.stringMatching(/^rmuc-local-/),
      broker_port: 1883,
    }),
    expect.any(Function)
  );
  await expect(
    useSimulatorStore.getState().send27("RuneActivateCommand", { activate: 1 })
  ).rejects.toThrow("2027");
  await useSimulatorStore.getState().sendSentry(8);
  const [topic, bytes] = transport.publish.mock.calls[0];
  expect(createOfficialV2Codec().decode(topic, bytes)).toMatchObject({ command_id: 8 });
  packet(
    "SentryCtrlResult",
    createOfficialV2Codec().encode("SentryCtrlResult", { command_id: 8, result_code: 0 })
  );
  expect(useSimulatorStore.getState().commands[0].pending).toBe(false);
  expect(useSimulatorStore.getState().recording()?.config.season).toBe(2026);
});

it("connects with the real robot ID and prevents simulator commands on the referee session", async () => {
  await useSimulatorStore.getState().connect({
    ...DEFAULT_SIMULATOR,
    source: "referee",
    port: 3333,
    team: "blue",
    robot: "sentry",
  });
  expect(TauriMqttClient).toHaveBeenCalledWith(
    expect.objectContaining({
      profile: "Lab",
      broker_host: "192.168.12.1",
      broker_port: 3333,
      client_id: "107",
    }),
    expect.any(Function)
  );
  useSimulatorStore.setState({ status: "connected" });
  await useSimulatorStore.getState().sendSentry(8);
  expect(useSimulatorStore.getState().error).toContain("只读");
  const instance = vi.mocked(TauriMqttClient).mock.results[0].value;
  expect(instance.publish).not.toHaveBeenCalled();
  expect(instance.subscribe).toHaveBeenCalledWith("RobotDynamicStatus", expect.any(Function));
  expect(useSimulatorStore.getState().commands).toEqual([]);
  expect(JSON.parse(localStorage.getItem("rmuc-simulator-config")!).source).toBe("referee");
});

it("rejects a referee configuration with the simulator port before opening transport", async () => {
  await useSimulatorStore.getState().connect({ ...DEFAULT_SIMULATOR, source: "referee" });
  expect(TauriMqttClient).not.toHaveBeenCalled();
});

it("keeps the previous desktop endpoint when explicitly launching the bundled local training", async () => {
  const saved = JSON.stringify({
    ...TERMINAL_2027,
    source: "referee",
    team: "blue",
    robot: "sentry",
  });
  localStorage.setItem("rmuc-simulator-config", saved);
  await useSimulatorStore.getState().connect(TERMINAL_2027, { remember: false });
  expect(vi.mocked(TauriMqttClient).mock.calls[0][0]).toMatchObject({
    profile: "Simulator",
    broker_host: "127.0.0.1",
    broker_port: 3333,
    client_id: "3",
  });
  expect(localStorage.getItem("rmuc-simulator-config")).toBe(saved);
});
