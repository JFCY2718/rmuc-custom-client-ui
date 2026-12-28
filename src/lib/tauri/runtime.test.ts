import { afterEach, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { MqttMessage } from "../../protocol/mqtt/mqttTypes";
import {
  TauriMqttClient,
  PRESET_CONFIGS,
  MQTT_RECONNECT_BUFFER_MESSAGES,
  MQTT_RECONNECT_BUFFER_BYTES,
  type ConnectionState,
} from "./runtime";
vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});
it("awaits actual CONNACK state and releases event listener on disconnect", async () => {
  vi.useFakeTimers();
  const release = vi.fn();
  vi.mocked(listen).mockResolvedValue(release);
  let ready = false;
  vi.mocked(invoke).mockImplementation(
    async (cmd) =>
      (cmd === "mqtt_get_state"
        ? { connected: ready, reconnect_count: 0, dropped_inbound: 0 }
        : undefined) as never
  );
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator);
  const promise = client.connect();
  await vi.advanceTimersByTimeAsync(300);
  expect(client.getStatus()).toBe("connecting");
  ready = true;
  await vi.advanceTimersByTimeAsync(100);
  await promise;
  expect(client.getStatus()).toBe("connected");
  await client.disconnect();
  expect(release).toHaveBeenCalledOnce();
});
it("removes listener after rejected native connect without disconnecting another owner's runtime", async () => {
  const release = vi.fn();
  vi.mocked(listen).mockResolvedValue(release);
  vi.mocked(invoke).mockRejectedValue(new Error("session exists"));
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator);
  await expect(client.connect()).rejects.toThrow("session exists");
  expect(release).toHaveBeenCalledOnce();
  expect(invoke).not.toHaveBeenCalledWith("mqtt_disconnect");
});

function harness(initial: Partial<ConnectionState> = {}) {
  let state: ConnectionState = {
    connected: true,
    profile: "Simulator",
    reconnect_count: 0,
    dropped_inbound: 0,
    connection_id: "native-1",
    retry_attempt: 0,
    ...initial,
  };
  let inbox!: (payload: Record<string, unknown>) => void;
  const release = vi.fn();
  vi.mocked(listen).mockImplementation(async (_, handler) => {
    inbox = (payload) => handler({ payload } as never);
    return release;
  });
  vi.mocked(invoke).mockImplementation(
    async (command) => (command === "mqtt_get_state" ? state : undefined) as never
  );
  return {
    get state() {
      return state;
    },
    set state(value: ConnectionState) {
      state = value;
    },
    release,
    inbound: (connection_id?: string, extra: Record<string, unknown> = {}) =>
      inbox({
        topic: "GameStatus",
        payload: [8, 4],
        timestamp: 123,
        ...(connection_id === undefined ? {} : { connection_id }),
        ...extra,
      }),
  };
}

it("checks native IDs and observes fast reconnects even when no offline poll was seen", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const states = vi.fn();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, states);
  await client.connect();
  const packet = vi.fn();
  await client.subscribe("GameStatus", packet);
  bridge.inbound("native-1");
  expect(packet).toHaveBeenCalledTimes(1);
  bridge.inbound();
  bridge.inbound("older");
  expect(packet).toHaveBeenCalledTimes(1);
  bridge.state = {
    ...bridge.state,
    connection_id: "native-2",
    reconnect_count: 1,
    last_disconnect_time: 100,
    last_connect_time: 101,
  };
  bridge.inbound("native-2");
  expect(packet).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(500);
  const reset = states.mock.calls.findIndex((call) => call[0].connected === false);
  expect(reset).toBeGreaterThanOrEqual(0);
  expect(states.mock.calls[reset + 1][0].connected).toBe(true);
  expect(packet).toHaveBeenCalledTimes(2); // The first packet in native-2 was buffered, not lost.
  bridge.inbound("native-1");
  expect(packet).toHaveBeenCalledTimes(2);
  bridge.inbound("native-2");
  expect(packet).toHaveBeenCalledTimes(3);
  await client.disconnect();
});

it("drops an old native emitter envelope after manual reconnect on the same client", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator);
  await client.connect();
  await client.disconnect();
  bridge.state = { ...bridge.state, connection_id: "native-new" };
  await client.connect();
  const packet = vi.fn();
  await client.subscribe("GameStatus", packet);
  bridge.inbound("native-1");
  expect(packet).not.toHaveBeenCalled();
  bridge.inbound("native-new");
  expect(packet).toHaveBeenCalledOnce();
  await client.disconnect();
});

it("retains legacy untagged runtime compatibility without accepting it in tagged sessions", async () => {
  const bridge = harness({ connection_id: undefined });
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator);
  await client.connect();
  const packet = vi.fn();
  await client.subscribe("GameStatus", packet);
  bridge.inbound();
  expect(packet).toHaveBeenCalledOnce();
  bridge.inbound("different");
  expect(packet).toHaveBeenCalledOnce();
  await client.disconnect();
});

it("reports exhausted reconnects as an error and stops polling an exhausted loop", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const states = vi.fn();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, states);
  await client.connect();
  bridge.state = {
    ...bridge.state,
    connected: false,
    retry_attempt: 10,
    reconnect_exhausted: true,
    last_error: "refused",
  };
  await vi.advanceTimersByTimeAsync(500);
  expect(client.getStatus()).toBe("error");
  expect(states.mock.calls.at(-1)?.[0]).toMatchObject({
    retry_attempt: 10,
    reconnect_exhausted: true,
  });
  const calls = vi.mocked(invoke).mock.calls.length;
  await vi.advanceTimersByTimeAsync(5000);
  expect(invoke).toHaveBeenCalledTimes(calls);
  await expect(client.publish("CommonCommand", new Uint8Array())).rejects.toThrow("not connected");
  await client.disconnect();
});

it("keeps cumulative counters when native polling fails and blocks inbound until recovery", async () => {
  vi.useFakeTimers();
  const bridge = harness({ reconnect_count: 3, dropped_inbound: 7 });
  const states = vi.fn();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, states);
  await client.connect();
  const packet = vi.fn();
  await client.subscribe("GameStatus", packet);
  vi.mocked(invoke).mockRejectedValueOnce(new Error("bridge failed"));
  await vi.advanceTimersByTimeAsync(500);
  expect(states.mock.calls.at(-1)?.[0]).toMatchObject({
    connected: false,
    reconnect_count: 3,
    dropped_inbound: 7,
  });
  bridge.inbound("native-1");
  expect(packet).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(500);
  bridge.inbound("native-1");
  expect(packet).toHaveBeenCalledTimes(2);
  await client.disconnect();
});

it("ignores a late failed poll after disconnect without changing the stopped status", async () => {
  vi.useFakeTimers();
  harness();
  const states = vi.fn();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, states);
  await client.connect();
  let reject!: (reason: Error) => void;
  vi.mocked(invoke).mockImplementationOnce(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }) as never
  );
  await vi.advanceTimersByTimeAsync(500);
  await client.disconnect();
  const calls = states.mock.calls.length;
  reject(new Error("late"));
  await vi.advanceTimersByTimeAsync(1);
  expect(client.getStatus()).toBe("disconnected");
  expect(states).toHaveBeenCalledTimes(calls);
});

it("does not open a native transport after cancellation while the listener was still being installed", async () => {
  let install!: (release: () => void) => void;
  const release = vi.fn();
  vi.mocked(listen).mockImplementation(
    () =>
      new Promise((done) => {
        install = done;
      }) as never
  );
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator);
  const pending = client.connect();
  const failed = expect(pending).rejects.toThrow("cancelled");
  await client.disconnect();
  await expect(client.connect()).rejects.toThrow("already active");
  install(release);
  await failed;
  expect(invoke).not.toHaveBeenCalled();
  expect(release).toHaveBeenCalledOnce();
});

it("keeps Lab read-only in the bridge and rejects Official without native calls", async () => {
  harness({ profile: "Lab" });
  const client = new TauriMqttClient(PRESET_CONFIGS.Lab);
  await client.connect();
  await expect(client.publish("SentryCtrlCommand", new Uint8Array([8, 8]))).rejects.toThrow("只读");
  expect(vi.mocked(invoke).mock.calls.some((call) => call[0] === "mqtt_publish")).toBe(false);
  await client.disconnect();
  vi.mocked(invoke).mockClear();
  await expect(new TauriMqttClient(PRESET_CONFIGS.Official).connect()).rejects.toThrow("未开放");
  expect(invoke).not.toHaveBeenCalled();
});

it("confirms a new native ID immediately, invalidates the old session before delivering its first event", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const order: string[] = [];
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, (state) =>
    order.push(state.connected ? "online:" + state.connection_id : "offline")
  );
  await client.connect();
  const handler = vi.fn((message: MqttMessage) => {
    order.push("event");
    return message;
  });
  await client.subscribe("Event", handler);
  bridge.state = { ...bridge.state, connection_id: "native-2", reconnect_count: 1 };
  const bytes = [8, 10];
  bridge.inbound("native-2", { topic: "Event", payload: bytes, timestamp: 200 });
  bytes[1] = 99;
  expect(handler).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(0);
  expect(handler).toHaveBeenCalledOnce();
  expect([...handler.mock.calls[0][0].payload]).toEqual([8, 10]);
  expect(order.slice(-3)).toEqual(["offline", "online:native-2", "event"]);
  bridge.inbound("native-1", { topic: "Event" });
  bridge.inbound(undefined, { topic: "Event" });
  expect(handler).toHaveBeenCalledOnce();
  await client.disconnect();
});

it("shares an in-flight old poll, then rechecks before releasing any queued old or new envelopes", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const states = vi.fn();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, states);
  await client.connect();
  const handler = vi.fn();
  await client.subscribe("GameStatus", handler);
  const old = { ...bridge.state };
  let resolve!: (state: ConnectionState) => void;
  vi.mocked(invoke).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }) as never
  );
  await vi.advanceTimersByTimeAsync(500);
  const calls = vi.mocked(invoke).mock.calls.length;
  bridge.state = { ...old, connection_id: "native-2", reconnect_count: 1 };
  bridge.inbound("native-2", { timestamp: 201 });
  bridge.inbound("native-1", { timestamp: 202 });
  expect(invoke).toHaveBeenCalledTimes(calls);
  expect(handler).not.toHaveBeenCalled();
  resolve(old);
  await vi.advanceTimersByTimeAsync(0);
  expect(handler).toHaveBeenCalledOnce();
  expect(handler.mock.calls[0][0].receivedAt).toBe(201);
  expect(states.mock.calls.at(-1)?.[0].connection_id).toBe("native-2");
  // A later obsolete state must never roll the bridge back to retired native-1.
  vi.mocked(invoke).mockResolvedValueOnce(old as never);
  await vi.advanceTimersByTimeAsync(500);
  expect(states.mock.calls.at(-1)?.[0].connection_id).toBe("native-2");
  bridge.inbound("native-2");
  expect(handler).toHaveBeenCalledTimes(2);
  await client.disconnect();
});

it("bounds queued packet count, preserves remaining FIFO order and reports aggregate overflow", async () => {
  vi.useFakeTimers();
  const bridge = harness({ dropped_inbound: 7 });
  const states = vi.fn();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, states);
  await client.connect();
  const handler = vi.fn();
  await client.subscribe("GameStatus", handler);
  bridge.state = { ...bridge.state, connection_id: "native-2" };
  let resolve!: (state: ConnectionState) => void;
  vi.mocked(invoke).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }) as never
  );
  for (let i = 0; i < MQTT_RECONNECT_BUFFER_MESSAGES + 4; i++)
    bridge.inbound("native-2", { timestamp: i });
  expect(handler).not.toHaveBeenCalled();
  resolve(bridge.state);
  await vi.advanceTimersByTimeAsync(0);
  expect(handler).toHaveBeenCalledTimes(MQTT_RECONNECT_BUFFER_MESSAGES);
  expect(handler.mock.calls.map((call) => call[0].receivedAt)).toEqual(
    Array.from({ length: MQTT_RECONNECT_BUFFER_MESSAGES }, (_, i) => i + 4)
  );
  expect(states.mock.calls.at(-1)?.[0]).toMatchObject({
    dropped_inbound: 11,
    frontend_dropped_inbound: 4,
  });
  await client.disconnect();
});

it("bounds queued bytes and rejects a single oversized envelope with diagnostics", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const states = vi.fn();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, states);
  await client.connect();
  const handler = vi.fn();
  await client.subscribe("GameStatus", handler);
  bridge.state = { ...bridge.state, connection_id: "native-2" };
  let resolve!: (state: ConnectionState) => void;
  vi.mocked(invoke).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }) as never
  );
  const chunk = Array(MQTT_RECONNECT_BUFFER_BYTES / 4).fill(0);
  for (let i = 0; i < 5; i++) bridge.inbound("native-2", { payload: chunk, timestamp: i });
  bridge.inbound("native-2", { payload: Array(MQTT_RECONNECT_BUFFER_BYTES + 1).fill(0) });
  resolve(bridge.state);
  await vi.advanceTimersByTimeAsync(0);
  expect(handler).toHaveBeenCalledTimes(4);
  expect(handler.mock.calls[0][0].receivedAt).toBe(1);
  expect(states.mock.calls.at(-1)?.[0]).toMatchObject({
    dropped_inbound: 2,
    frontend_dropped_inbound: 2,
  });
  await client.disconnect();
});

it("clears pending packets on disconnect and ignores a late confirmation after a new manual session", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const states = vi.fn();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, states);
  await client.connect();
  const oldHandler = vi.fn();
  await client.subscribe("GameStatus", oldHandler);
  let resolve!: (state: ConnectionState) => void;
  vi.mocked(invoke).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }) as never
  );
  bridge.inbound("native-2");
  await client.disconnect();
  bridge.state = { ...bridge.state, connection_id: "native-3" };
  await client.connect();
  const fresh = vi.fn();
  await client.subscribe("GameStatus", fresh);
  const count = states.mock.calls.length;
  resolve({ ...bridge.state, connection_id: "native-2" });
  await vi.advanceTimersByTimeAsync(0);
  expect(oldHandler).not.toHaveBeenCalled();
  expect(fresh).not.toHaveBeenCalled();
  expect(states).toHaveBeenCalledTimes(count);
  bridge.inbound("native-2");
  expect(fresh).not.toHaveBeenCalled();
  bridge.inbound("native-3");
  expect(fresh).toHaveBeenCalledOnce();
  await client.disconnect();
});

it("keeps unconfirmed packets private when state confirmation fails and releases them only after recovery", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const states = vi.fn();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, states);
  await client.connect();
  const handler = vi.fn();
  await client.subscribe("GameStatus", handler);
  bridge.state = { ...bridge.state, connection_id: "native-2" };
  vi.mocked(invoke).mockRejectedValueOnce(new Error("temporary IPC error"));
  bridge.inbound("native-2");
  await vi.advanceTimersByTimeAsync(0);
  expect(handler).not.toHaveBeenCalled();
  expect(client.getStatus()).toBe("error");
  await vi.advanceTimersByTimeAsync(500);
  expect(handler).toHaveBeenCalledOnce();
  expect(client.getStatus()).toBe("connected");
  await client.disconnect();
});

it("recovers the first event when the last poll had already observed an offline connection", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator);
  await client.connect();
  const handler = vi.fn();
  await client.subscribe("Event", handler);
  bridge.state = { ...bridge.state, connected: false };
  await vi.advanceTimersByTimeAsync(500);
  expect(client.getStatus()).toBe("disconnected");
  bridge.state = { ...bridge.state, connected: true, connection_id: "native-2" };
  bridge.inbound("native-2", { topic: "Event", timestamp: 400 });
  await vi.advanceTimersByTimeAsync(0);
  expect(handler).toHaveBeenCalledOnce();
  expect(client.getStatus()).toBe("connected");
  await client.disconnect();
});

it("does not deliver a cached packet or restore online state if an observer disconnects during invalidation", async () => {
  vi.useFakeTimers();
  const bridge = harness();
  const observed: boolean[] = [];
  let stop: Promise<void> | undefined;
  const client = new TauriMqttClient(PRESET_CONFIGS.Simulator, (state) => {
    observed.push(state.connected);
    if (!state.connected) stop = client.disconnect();
  });
  await client.connect();
  const handler = vi.fn();
  await client.subscribe("Event", handler);
  bridge.state = { ...bridge.state, connection_id: "native-2" };
  bridge.inbound("native-2", { topic: "Event" });
  await vi.advanceTimersByTimeAsync(0);
  await stop;
  expect(handler).not.toHaveBeenCalled();
  expect(observed).toEqual([true, false]);
  expect(client.getStatus()).toBe("disconnected");
});
