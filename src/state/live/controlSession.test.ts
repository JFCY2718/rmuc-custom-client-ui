import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { unarmed as idle } from "../../test/competitionState";
import type { DriveFrame } from "../../protocol/season27/driveInput";
import { ControlSession, type ControlStatus } from "./controlSession";

type Bridge = NonNullable<ConstructorParameters<typeof ControlSession>[3]>;

const armed = { ...idle, revision: 2, epoch: 3, armed: true, keyboard: true };
const driving = { ...armed, revision: 3, epoch: 4, driving: true };
const stopped = { ...armed, revision: 5, epoch: 5 };
const released = { ...idle, revision: 6, epoch: 6 };
const neutral: DriveFrame = {
  mouse_x: 0,
  mouse_y: 0,
  mouse_z: 0,
  keyboard_value: 0,
  left_button_down: false,
  right_button_down: false,
  mid_button_down: false,
};

// Reply order is deliberately independent of submission order. There are no
// native calls, MQTT clients, wall-clock waits or live store singletons here.
function deferred() {
  let resolve!: (status: ControlStatus) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<ControlStatus>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function actor(identity = idle) {
  const send = vi.fn<Bridge>(({ action }) => {
    throw new Error("Unexpected " + action.op);
  });
  const session = new ControlSession(
    identity.connectionId,
    identity.real ? "Competition" : "Rehearsal",
    identity.robot,
    send
  );
  const actions = () => send.mock.calls.map(([request]) => request.action);
  const hold = () => {
    const reply = deferred();
    send.mockReturnValueOnce(reply.promise);
    return reply;
  };
  return { session, send, actions, hold };
}

async function setup(mode: "idle" | "armed" | "driving") {
  const fixture = actor();
  const { send, session } = fixture;
  send.mockResolvedValueOnce(idle);
  await session.poll();
  if (mode !== "idle") {
    send.mockResolvedValueOnce(armed);
    await session.arm(true, idle.epoch);
  }
  if (mode === "driving") {
    send.mockResolvedValueOnce(driving);
    await session.start();
  }
  send.mockClear();
  return fixture;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("ControlSession authority", () => {
  it.each([true, false])(
    "binds the identity, transport and confirmed epoch (real=%s)",
    async (real) => {
      const { session, send, actions, hold } = actor({ ...idle, real });
      await expect(session.arm(true, 2)).rejects.toThrow();
      send.mockResolvedValueOnce({ ...idle, real });
      await session.poll();
      await expect(session.arm(false, 1)).rejects.toThrow();
      send.mockResolvedValueOnce({ ...armed, real, keyboard: false });
      await session.arm(false, idle.epoch);
      expect(session.hasAuthority()).toBe(true);
      await expect(session.start()).rejects.toThrow();
      await expect(session.command("KeyboardMouseControl", new Uint8Array())).rejects.toThrow();
      session.input(neutral);
      const bytes = Uint8Array.of(10, 2, 0, 255);
      const ack = hold();
      const result = session.command("CustomControl", bytes);
      bytes.fill(0);
      expect(session.read().status?.acknowledged).toBe(0);
      ack.resolve({
        ...armed,
        real,
        keyboard: false,
        revision: 3,
        commands: 1,
        acknowledged: 1,
        commandSerial: 1,
      });
      await result;
      expect(session.read().status?.acknowledged).toBe(1);
      expect(actions()).toEqual([
        { op: "status", epoch: null },
        { op: "arm", epoch: 2, robot: 103, real, keyboard: false },
        { op: "command", epoch: 3, serial: 1, topic: "CustomControl", payload: [10, 2, 0, 255] },
      ]);
      for (const [request] of send.mock.calls)
        expect(request).toMatchObject({ connectionId: "match-1", sentAt: 1_000_000 });
    }
  );

  it("does not infer ownership from a poll or keep a foreign epoch alive", async () => {
    const { session, send, actions } = actor();
    send.mockResolvedValueOnce(driving).mockResolvedValueOnce(stopped);
    await session.poll();
    session.input(neutral);
    await session.poll();
    expect(session.hasAuthority()).toBe(false);
    await expect(session.start()).rejects.toThrow();
    await expect(session.command("CustomControl", Uint8Array.of(1))).rejects.toThrow();
    expect(actions()).toEqual([
      { op: "status", epoch: null },
      { op: "status", epoch: null },
    ]);
  });

  it("requires fresh arm and drive permissions, including after native rejection", async () => {
    const { session, send } = actor();
    send.mockResolvedValueOnce({ ...idle, armBlock: "机体身份已过期" });
    await session.poll();
    await expect(session.arm(true, 2)).rejects.toThrow("机体身份已过期");
    expect(send).toHaveBeenCalledTimes(1);
    send.mockResolvedValueOnce({ ...idle, revision: 2 });
    await session.poll();
    send.mockRejectedValueOnce(new Error("授权已更新"));
    await expect(session.arm(true, 2)).rejects.toThrow("授权已更新");
    expect(session.hasAuthority()).toBe(false);
    send.mockResolvedValueOnce({ ...armed, revision: 3, driveBlock: "机体离线" });
    await session.arm(true, 2);
    await expect(session.start()).rejects.toThrow("机体离线");
    session.input(neutral);
    expect(send).toHaveBeenCalledTimes(4);
  });

  it("does not invent an acknowledgement or retry when a command fails", async () => {
    const { session, send } = await setup("armed");
    send.mockRejectedValueOnce(new Error("确认未知"));
    await expect(session.command("CustomControl", Uint8Array.of(1))).rejects.toThrow("确认未知");
    expect(session.read().status?.acknowledged).toBe(0);
    expect(session.history().map((r) => r.state)).toEqual(["unknown"]);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("keeps the latest 12 receipts in issue order and forgets them on disconnect", async () => {
    const { session, hold, send } = await setup("armed");
    const slow = hold();
    const data = Uint8Array.of(10, 2, 128, 255);
    const first = session.command("CustomControl", data);
    expect(session.history()[0]).toMatchObject({
      serial: 1,
      topic: "CustomControl",
      bytes: 4,
      state: "pending",
    });
    send.mockResolvedValueOnce({ ...armed, revision: 4, commandSerial: 2 });
    await session.command("CustomControl", data);
    slow.resolve({ ...armed, revision: 3, commandSerial: 1 });
    await first;
    expect(session.history().map((r) => r.serial)).toEqual([2, 1]);
    for (let i = 3; i <= 14; i++) {
      send.mockResolvedValueOnce({ ...armed, revision: i + 2, commandSerial: i });
      await session.command("CustomControl", data);
    }
    expect(session.history()).toHaveLength(12);
    expect(session.history().at(-1)).toEqual({
      serial: 3,
      topic: "CustomControl",
      bytes: 4,
      state: "acknowledged",
      at: Date.now(),
    });
    session.dispose();
    expect(session.history()).toEqual([]);
  });

  it("never reuses a command serial on the same connection, including after failures and rearming", async () => {
    const { session, send, actions } = await setup("armed");
    const bytes = Uint8Array.of(10, 1, 27);
    send.mockRejectedValueOnce(new Error("确认未知"));
    await expect(session.command("CustomControl", bytes)).rejects.toThrow();
    send.mockResolvedValueOnce({
      ...armed,
      revision: 3,
      commands: 1,
      acknowledged: 1,
      commandSerial: 2,
    });
    await session.command("CustomControl", bytes);
    send.mockResolvedValueOnce({ ...released, commandSerial: 2 });
    await session.disarm();
    send.mockResolvedValueOnce({ ...armed, revision: 7, epoch: 7, commandSerial: 2 });
    await session.arm(true, 6);
    send.mockResolvedValueOnce({
      ...armed,
      revision: 8,
      epoch: 7,
      commands: 2,
      acknowledged: 2,
      commandSerial: 3,
    });
    await session.command("CustomControl", bytes);
    expect(actions().filter((a) => a.op === "command")).toMatchObject([
      { epoch: 3, serial: 1 },
      { epoch: 3, serial: 2 },
      { epoch: 7, serial: 3 },
    ]);
  });

  it("resumes native serials after a UI-only reconnect and never rewinds on delayed progress", async () => {
    const { session, send, actions } = actor();
    const bytes = Uint8Array.of(10, 1, 27);
    send.mockResolvedValueOnce({ ...idle, commandSerial: 41 });
    await session.poll();
    send.mockResolvedValueOnce({ ...armed, commandSerial: 41 });
    await session.arm(true, 2);
    send.mockRejectedValueOnce(new Error("bridge lost"));
    await expect(session.command("CustomControl", bytes)).rejects.toThrow("bridge lost");
    send.mockResolvedValueOnce({ ...armed, revision: 3, commandSerial: 41 });
    await session.poll();
    send.mockResolvedValueOnce({ ...armed, revision: 4, commandSerial: 43 });
    await session.command("CustomControl", bytes);
    send.mockResolvedValueOnce({ ...armed, revision: 5, commandSerial: 47 });
    await session.poll();
    send.mockResolvedValueOnce({ ...armed, revision: 6, commandSerial: 48 });
    await session.command("CustomControl", bytes);
    expect(actions().filter((a) => a.op === "command")).toMatchObject([
      { serial: 42 },
      { serial: 43 },
      { serial: 48 },
    ]);
  });

  it.each([{ connectionId: "other" }, { robot: 3 }, { real: false }])(
    "rejects a misrouted arm even if a valid poll with the same epoch finished first (%o)",
    async (mismatch) => {
      const { session, hold, send } = await setup("idle");
      const reply = hold();
      const attempt = session.arm(true, 2);
      send.mockResolvedValueOnce({ ...armed, revision: 3 }).mockResolvedValueOnce(released);
      await session.poll();
      expect(session.hasAuthority()).toBe(false);
      reply.resolve({ ...armed, ...mismatch });
      await expect(attempt).rejects.toThrow();
      expect(session.hasAuthority()).toBe(false);
    }
  );

  it("cannot leak input through a rejected start with the wrong connection", async () => {
    const { session, send, actions } = await setup("armed");
    send
      .mockResolvedValueOnce({ ...driving, connectionId: "other" })
      .mockResolvedValueOnce(released);
    await expect(session.start()).rejects.toThrow();
    session.input({ ...neutral, keyboard_value: 1 });
    expect(actions().some((a) => a.op === "input")).toBe(false);
    expect(session.hasAuthority()).toBe(false);
  });

  it.each([
    ["arm", { ...armed, revision: idle.revision }],
    ["arm", { ...armed, epoch: idle.epoch }],
    ["arm", { ...armed, keyboard: false }],
    ["arm", { ...armed, commandSerial: -1 }],
    ["start", { ...driving, revision: armed.revision }],
    ["start", { ...driving, epoch: driving.epoch + 1 }],
    ["start", { ...driving, keyboard: false }],
    ["stop", { ...stopped, revision: driving.revision }],
    ["stop", { ...stopped, epoch: driving.epoch }],
    ["stop", { ...stopped, driving: true }],
  ] as const)("fails closed on an impossible %s transition (%#)", async (op, reply) => {
    const { session, send, actions } = await setup(
      op === "arm" ? "idle" : op === "start" ? "armed" : "driving"
    );
    send.mockResolvedValueOnce(reply).mockResolvedValueOnce(released);
    if (op === "stop") await session.stop();
    else await expect(op === "arm" ? session.arm(true, 2) : session.start()).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(0);
    session.input({ ...neutral, keyboard_value: 1 });
    expect(session.hasAuthority()).toBe(false);
    expect(actions().map((a) => a.op)).toEqual([op, "disarm"]);
  });

  it("recognizes a wrapped native u32 epoch as a real grant rather than a missing token", async () => {
    const { session, send, actions } = actor();
    send.mockResolvedValueOnce({ ...idle, epoch: 0xffffffff });
    await session.poll();
    send.mockResolvedValueOnce({ ...armed, epoch: 0 });
    await session.arm(true, 0xffffffff);
    expect(session.hasAuthority()).toBe(true);
    send.mockResolvedValueOnce({ ...armed, epoch: 0, revision: 3 });
    await session.poll();
    expect(actions().at(-1)).toEqual({ op: "status", epoch: 0 });
  });
});

describe("ControlSession response ordering", () => {
  it("coalesces overlapping polls and ignores a pre-arm snapshot arriving after the grant", async () => {
    const { session, send, hold } = await setup("idle");
    const delayed = hold();
    const poll = session.poll();
    await session.poll();
    expect(send).toHaveBeenCalledTimes(1);
    send.mockResolvedValueOnce({ ...armed, revision: 3 });
    await session.arm(true, 2);
    const granted = session.read();
    delayed.resolve({ ...idle, revision: 2 });
    await poll;
    expect(session.read()).toBe(granted);
    expect(session.hasAuthority()).toBe(true);
  });

  it("accepts a start overtaken by its own newer status without losing the newer metrics", async () => {
    const { session, hold, send, actions } = await setup("armed");
    const delayed = hold();
    const start = session.start();
    const newer = { ...driving, revision: 4, frames: 2, inputAcked: 1, pendingInputs: 1 };
    send.mockResolvedValueOnce(newer);
    await session.poll();
    session.input(neutral);
    expect(session.hasAuthority()).toBe(false);
    const changed = vi.fn();
    const unsubscribe = session.subscribe(changed);
    delayed.resolve(driving);
    await start;
    expect(changed).toHaveBeenCalled();
    unsubscribe();
    expect(session.read().status).toEqual(newer);
    expect(session.hasAuthority()).toBe(true);
    send.mockResolvedValueOnce({ ...newer, revision: 5 });
    session.input(neutral);
    expect(actions()).toEqual([
      { op: "start", epoch: 3 },
      { op: "status", epoch: 3 },
      expect.objectContaining({ op: "input", epoch: 4, serial: 1 }),
    ]);
  });

  it("preserves displacement exactly once during lock acquisition without replaying old key presses", async () => {
    const { session, send, hold, actions } = await setup("armed");
    const startReply = hold();
    const start = session.start();
    await expect(session.start()).rejects.toThrow();
    await expect(session.command("CustomControl", Uint8Array.of(1))).rejects.toThrow();
    session.input({ ...neutral, mouse_x: 8, left_button_down: true, keyboard_value: 1 });
    await vi.advanceTimersByTimeAsync(10);
    session.input({ ...neutral, mouse_x: -2, mouse_z: 120 });
    expect(actions()).toEqual([{ op: "start", epoch: 3 }]);
    startReply.resolve(driving);
    await start;
    send
      .mockResolvedValueOnce({ ...driving, revision: 4 })
      .mockResolvedValueOnce({ ...driving, revision: 5 });
    session.input({
      ...neutral,
      mouse_x: -3,
      mouse_y: 1,
      right_button_down: true,
      keyboard_value: 2,
    });
    await vi.advanceTimersByTimeAsync(10);
    session.input(neutral);
    expect(actions().slice(1)).toEqual([
      { op: "input", epoch: 4, serial: 1, motion: [3, 1, 120], keys: 2, buttons: 2 },
      { op: "input", epoch: 4, serial: 2, motion: [0, 0, 0], keys: 0, buttons: 0 },
    ]);
    expect(send.mock.calls[1][0].sentAt).toBe(1_000_000);
  });

  it.each(["timeout", "rejection"] as const)(
    "disarms on %s during Start and drops all held motion",
    async (failure) => {
      const { session, hold, actions, send } = await setup("armed");
      const delayed = hold();
      const start = session.start();
      session.input({ ...neutral, mouse_x: 200, keyboard_value: 1 });
      send.mockResolvedValueOnce(released);
      await vi.advanceTimersByTimeAsync(91);
      if (failure === "timeout") delayed.resolve(driving);
      else delayed.reject(new Error("start failed"));
      await expect(start).rejects.toThrow();
      session.input(neutral);
      expect(session.hasAuthority()).toBe(false);
      expect(actions().map((a) => a.op)).toEqual(["start", "disarm"]);
    }
  );

  it("sends a local open precondition without extending the Protobuf message", async () => {
    const { session, send, actions } = await setup("armed");
    send.mockResolvedValueOnce({ ...armed, revision: 3, commandSerial: 1 });
    await session.command("DartCommand", Uint8Array.of(16, 1), 3);
    expect(actions()).toEqual([
      {
        op: "command",
        epoch: 3,
        serial: 1,
        topic: "DartCommand",
        payload: [16, 1],
        expectedDartTarget: 3,
      },
    ]);
  });

  it("locally cancels a start if pointer lock is lost while the bridge is busy", async () => {
    const { session, send, hold, actions } = await setup("armed");
    const delayed = hold();
    const start = session.start();
    send.mockResolvedValueOnce(released);
    await session.stop();
    delayed.resolve(driving);
    await expect(start).rejects.toThrow();
    session.input(neutral);
    expect(session.hasAuthority()).toBe(false);
    expect(actions().map((a) => a.op)).toEqual(["start", "disarm"]);
  });

  it.each(["arm", "start"] as const)(
    "a late %s cannot cancel a new explicit grant after F10",
    async (op) => {
      const { session, send, hold, actions } = await setup(op === "arm" ? "idle" : "armed");
      const delayed = hold();
      const old = op === "arm" ? session.arm(true, 2) : session.start();
      send.mockResolvedValueOnce(released);
      await session.disarm("F10");
      const latest = { ...armed, revision: 7, epoch: 7 };
      send.mockResolvedValueOnce(latest);
      await session.arm(true, 6);
      delayed.resolve(op === "arm" ? armed : driving);
      await expect(old).rejects.toThrow();
      expect(actions().map((a) => a.op)).toEqual([op, "disarm", "arm"]);
      expect(session.read()).toEqual({ status: latest, problem: "" });
      expect(session.hasAuthority()).toBe(true);
    }
  );

  it("drops late stop authority when a newer watchdog release was already observed", async () => {
    const { session, send, hold, actions } = await setup("driving");
    const delayed = hold();
    const stop = session.stop();
    send.mockResolvedValueOnce(released);
    await session.poll();
    delayed.resolve(stopped);
    await stop;
    expect(session.hasAuthority()).toBe(false);
    expect(session.read().status).toEqual(released);
    send.mockResolvedValueOnce({ ...released, revision: 7 });
    await session.poll();
    expect(actions().at(-1)).toEqual({ op: "status", epoch: null });
  });

  it("ignores a failed heartbeat sent before F10 when the user has explicitly rearmed", async () => {
    const { session, send, hold, actions } = await setup("armed");
    const delayed = hold();
    const oldPoll = session.poll();
    send.mockResolvedValueOnce(released);
    await session.disarm("F10");
    send.mockResolvedValueOnce({ ...armed, revision: 7, epoch: 7 });
    await session.arm(true, 6);
    delayed.reject(new Error("old heartbeat failed"));
    await oldPoll;
    expect(actions().map((a) => a.op)).toEqual(["status", "disarm", "arm"]);
    expect(session.hasAuthority()).toBe(true);
    expect(session.read().problem).toBe("");
  });

  it("never treats an old command acknowledgement as a new grant", async () => {
    const { session, send, hold } = await setup("armed");
    const delayed = hold();
    const command = session.command("CustomControl", Uint8Array.of(10, 1, 27));
    send.mockResolvedValueOnce({ ...released, commands: 1, acknowledged: 1, commandSerial: 1 });
    await session.disarm("F10");
    const settled = session.read();
    delayed.resolve({ ...armed, revision: 4, commands: 1, acknowledged: 1, commandSerial: 1 });
    await command;
    expect(session.read()).toBe(settled);
    expect(session.hasAuthority()).toBe(false);
  });
});

describe("ControlSession input backpressure", () => {
  it("limits high-rate feedback while applying a revocation immediately", async () => {
    const { session, send } = await setup("driving");
    const changed = vi.fn();
    const detach = session.subscribe(changed);
    for (let frames = 1; frames <= 10; frames++) {
      vi.advanceTimersByTime(10);
      send.mockResolvedValueOnce({
        ...driving,
        revision: frames + 3,
        frames,
        inputAcked: frames - 1,
        pendingInputs: 1,
      });
      session.input(neutral);
      await vi.advanceTimersByTimeAsync(0);
    }
    expect(changed).toHaveBeenCalledTimes(1);
    expect(session.read().status).toMatchObject({ frames: 10, inputAcked: 9, pendingInputs: 1 });
    send.mockResolvedValueOnce({ ...released, revision: 14 });
    await session.poll();
    expect(changed).toHaveBeenCalledTimes(2);
    expect(session.hasAuthority()).toBe(false);
    detach();
    send.mockResolvedValueOnce({ ...released, revision: 15 });
    await session.poll();
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("keeps a single outstanding write, adds deltas once, and replaces the key/button bitmap", async () => {
    const { session, send, actions, hold } = await setup("driving");
    await expect(session.command("CustomControl", Uint8Array.of(10))).rejects.toThrow();
    const first = hold();
    const second = hold();
    session.input({ ...neutral, mouse_x: -9, left_button_down: true, keyboard_value: 1 });
    for (let i = 0; i < 64; i++)
      session.input({
        ...neutral,
        mouse_x: -1,
        mouse_y: 3,
        mouse_z: 2,
        left_button_down: true,
        keyboard_value: 65535,
      });
    session.input({
      ...neutral,
      mouse_x: 2,
      mouse_y: -7,
      mouse_z: -1,
      right_button_down: true,
      mid_button_down: true,
      keyboard_value: 0x8000,
    });
    expect(actions()).toEqual([
      { op: "input", epoch: 4, serial: 1, motion: [-9, 0, 0], keys: 1, buttons: 1 },
    ]);
    first.resolve({ ...driving, revision: 4 });
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(2);
    expect(actions()[1]).toEqual({
      op: "input",
      epoch: 4,
      serial: 66,
      motion: [-62, 185, 127],
      keys: 0x8000,
      buttons: 6,
    });
    session.input(neutral);
    expect(send).toHaveBeenCalledTimes(2);
    send.mockResolvedValueOnce({ ...driving, revision: 6 });
    second.resolve({ ...driving, revision: 5 });
    await vi.advanceTimersByTimeAsync(0);
    expect(actions()[2]).toEqual({
      op: "input",
      epoch: 4,
      serial: 67,
      motion: [0, 0, 0],
      keys: 0,
      buttons: 0,
    });
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("saturates all three axes at the signed 32-bit bridge limits", async () => {
    const { session, send, hold, actions } = await setup("driving");
    const first = hold();
    session.input(neutral);
    for (let i = 0; i < 2; i++)
      session.input({ ...neutral, mouse_x: 2 ** 30, mouse_y: -(2 ** 30) - 1, mouse_z: 2 ** 30 });
    send.mockResolvedValueOnce({ ...driving, revision: 5 });
    first.resolve({ ...driving, revision: 4 });
    await vi.advanceTimersByTimeAsync(0);
    expect(actions()[1]).toMatchObject({ motion: [2147483647, -2147483648, 2147483647] });
  });

  it("preserves the age of queued movement when newer empty frames arrive before a delayed reply", async () => {
    const { session, send, hold } = await setup("driving");
    const first = hold();
    session.input(neutral);
    vi.advanceTimersByTime(2);
    const sampled = Date.now();
    session.input({ ...neutral, mouse_x: 150 });
    vi.advanceTimersByTime(80);
    session.input(neutral);
    send.mockResolvedValueOnce({ ...driving, revision: 5 });
    first.resolve({ ...driving, revision: 4 });
    await vi.advanceTimersByTimeAsync(0);
    expect(send.mock.calls[1][0]).toMatchObject({
      sentAt: sampled,
      action: { op: "input", motion: [150, 0, 0] },
    });
    expect(session.hasAuthority()).toBe(true);
  });

  it("discards an expired batch before IPC and revokes even when the newest sample is fresh", async () => {
    const { session, send, hold, actions } = await setup("driving");
    const first = hold();
    session.input(neutral);
    vi.advanceTimersByTime(2);
    session.input({ ...neutral, mouse_x: 150, left_button_down: true });
    send.mockResolvedValueOnce(released);
    // Trigger the 90 ms frontend cutoff before the native 120 ms input watchdog.
    vi.advanceTimersByTime(101);
    session.input(neutral);
    first.resolve({ ...driving, revision: 4 });
    await vi.advanceTimersByTimeAsync(0);
    session.input({ ...neutral, keyboard_value: 2 });
    expect(actions().map((a) => a.op)).toEqual(["input", "disarm"]);
    expect(session.hasAuthority()).toBe(false);
  });

  it("does not replay held input or disarm a new driver on an old driver's error", async () => {
    const { session, send, hold, actions } = await setup("driving");
    const old = hold();
    session.input(neutral);
    session.input({ ...neutral, mouse_x: 200, keyboard_value: 65535 });
    send.mockResolvedValueOnce(stopped);
    await session.stop();
    expect(session.hasAuthority()).toBe(true);
    send.mockResolvedValueOnce({ ...driving, epoch: 6, revision: 6 });
    await session.start();
    old.reject(new Error("old driver"));
    await vi.advanceTimersByTimeAsync(0);
    send.mockResolvedValueOnce({ ...driving, epoch: 6, revision: 7 });
    session.input(neutral);
    expect(actions().map((a) => a.op)).toEqual(["input", "stop", "start", "input"]);
    expect(actions()[3]).toEqual({
      op: "input",
      epoch: 6,
      serial: 1,
      motion: [0, 0, 0],
      keys: 0,
      buttons: 0,
    });
    expect(session.hasAuthority()).toBe(true);
  });

  it("drops unsent movement and late input replies when the native watchdog revokes the lease", async () => {
    const { session, send, hold, actions } = await setup("driving");
    const packet = hold();
    session.input(neutral);
    session.input({ ...neutral, mouse_x: 10 });
    send.mockResolvedValueOnce(released);
    await session.poll();
    packet.resolve({ ...driving, revision: 4 });
    await vi.advanceTimersByTimeAsync(0);
    session.input({ ...neutral, keyboard_value: 2 });
    expect(actions().map((a) => a.op)).toEqual(["input", "status"]);
    expect(session.read().status).toEqual(released);
    expect(session.hasAuthority()).toBe(false);
  });
});

describe("ControlSession recovery", () => {
  it("revokes locally before awaiting native disarm and stays closed if release fails", async () => {
    const { session, hold, send, actions } = await setup("armed");
    const delayed = hold();
    const release = session.disarm("F10");
    expect(session.hasAuthority()).toBe(false);
    await expect(session.command("CustomControl", Uint8Array.of(2))).rejects.toThrow();
    await expect(session.start()).rejects.toThrow();
    delayed.reject(new Error("release failed"));
    await release;
    expect(session.read().problem).toContain("release failed");
    send.mockResolvedValueOnce({ ...armed, revision: 3 });
    await session.poll();
    expect(session.hasAuthority()).toBe(false);
    expect(actions()).toEqual([{ op: "disarm" }, { op: "status", epoch: null }]);
  });

  it.each(["input", "status", "stop"] as const)(
    "revokes on a failed %s and requires an explicit new grant",
    async (op) => {
      const { session, send, hold, actions } = await setup("driving");
      const delayed = hold();
      const request =
        op === "input" ? session.input(neutral) : op === "stop" ? session.stop() : session.poll();
      if (op === "input") session.input({ ...neutral, keyboard_value: 9 });
      send.mockResolvedValueOnce(released);
      delayed.reject(new Error("control interrupted"));
      await request;
      await vi.advanceTimersByTimeAsync(0);
      expect(session.hasAuthority()).toBe(false);
      expect(session.read().problem).toContain("control interrupted");
      session.input(neutral);
      expect(actions().map((a) => a.op)).toEqual([op, "disarm"]);
      send.mockResolvedValueOnce({ ...armed, revision: 7, epoch: 7 });
      await session.arm(true, 6);
      expect(session.read().problem).toBe("");
      expect(session.hasAuthority()).toBe(true);
      session.input(neutral);
      expect(actions().map((a) => a.op)).toEqual([op, "disarm", "arm"]);
    }
  );

  it("isolates reconnects even if both connections use the same robot and numeric epoch", async () => {
    const old = await setup("driving");
    const packet = old.hold();
    const heartbeat = old.hold();
    const notified = vi.fn();
    old.session.subscribe(notified);
    old.session.input(neutral);
    old.session.input({ ...neutral, mouse_x: 90, left_button_down: true });
    const poll = old.session.poll();
    old.session.dispose();
    const newConnection = { ...idle, connectionId: "match-2" };
    const next = actor(newConnection);
    next.send.mockResolvedValueOnce({ ...newConnection, epoch: driving.epoch });
    await next.session.poll();
    heartbeat.resolve({ ...driving, revision: 5 });
    packet.resolve({ ...driving, revision: 4 });
    await poll;
    await vi.advanceTimersByTimeAsync(0);
    old.session.input(neutral);
    await old.session.poll();
    await old.session.stop();
    await old.session.disarm();
    next.session.input(neutral);
    expect(notified).not.toHaveBeenCalled();
    expect(old.actions().map((a) => a.op)).toEqual(["input", "status"]);
    expect(old.session.hasAuthority()).toBe(false);
    expect(next.session.hasAuthority()).toBe(false);
    await expect(next.session.start()).rejects.toThrow();
    await expect(next.session.command("CustomControl", Uint8Array.of(1))).rejects.toThrow();
    expect(next.actions()).toEqual([{ op: "status", epoch: null }]);
    next.send.mockResolvedValueOnce({ ...armed, connectionId: "match-2", epoch: 5 });
    await next.session.arm(true, 4);
    expect(next.session.hasAuthority()).toBe(true);
    expect(next.send.mock.calls[1][0].connectionId).toBe("match-2");
    next.send.mockResolvedValueOnce({
      ...armed,
      connectionId: "match-2",
      revision: 3,
      epoch: 5,
      commandSerial: 1,
    });
    await next.session.command("CustomControl", Uint8Array.of(10, 1, 27));
    expect(next.actions().at(-1)).toMatchObject({ op: "command", epoch: 5, serial: 1 });
  });
});
