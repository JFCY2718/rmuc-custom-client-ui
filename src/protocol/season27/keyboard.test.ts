import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createKeyboardCapture, KEYBOARD_BITS, neutralKeyboardFrame } from "./keyboard";

describe("2027 scoped keyboard capture", () => {
  let region: HTMLDivElement;
  const captures: ReturnType<typeof createKeyboardCapture>[] = [];
  beforeEach(() => {
    vi.useFakeTimers();
    region = document.createElement("div");
    document.body.append(region);
  });
  afterEach(async () => {
    for (const capture of captures.splice(0)) capture.dispose();
    await vi.runAllTimersAsync();
    region.remove();
    vi.useRealTimers();
  });
  type Send = Parameters<typeof createKeyboardCapture>[0]["send"];
  const setup = (send = vi.fn<Send>().mockResolvedValue(undefined)) => {
    const capture = createKeyboardCapture({ send });
    captures.push(capture);
    capture.attach(region);
    capture.setConnected(true);
    return { capture, send };
  };
  const key = (code: string, type = "keydown", target: EventTarget = region) => {
    const event = new KeyboardEvent(type, { code, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  };
  it("waits for explicit start and captures only within its focused region", async () => {
    const { capture, send } = setup();
    key("KeyW");
    await vi.advanceTimersByTimeAsync(40);
    expect(send).not.toHaveBeenCalled();
    expect(capture.start()).toBe(true);
    expect(document.activeElement).toBe(region);
    key("KeyW", "keydown", document.body);
    await vi.advanceTimersByTimeAsync(1);
    expect(send.mock.calls.at(-1)).toEqual(["KeyboardMouseControl", neutralKeyboardFrame()]);
    expect(key("KeyW").defaultPrevented).toBe(true);
    await vi.advanceTimersByTimeAsync(14);
    expect(send.mock.calls.at(-1)).toEqual([
      "KeyboardMouseControl",
      expect.objectContaining({ keyboard_value: 1 }),
    ]);
  });
  it("maps all 16 bits exactly and keeps dual modifiers independent", async () => {
    const { capture, send } = setup();
    capture.start();
    for (const code of Object.keys(KEYBOARD_BITS)) key(code);
    await vi.advanceTimersByTimeAsync(1);
    expect(send.mock.calls.at(-1)).toEqual([
      "KeyboardMouseControl",
      expect.objectContaining({ keyboard_value: 65535 }),
    ]);
    key("ShiftLeft", "keyup");
    expect(capture.getState().heldKeys).toContain("ShiftRight");
    await vi.advanceTimersByTimeAsync(14);
    expect(send.mock.calls.at(-1)).toEqual([
      "KeyboardMouseControl",
      expect.objectContaining({ keyboard_value: 65535 }),
    ]);
    key("ShiftRight", "keyup");
    await vi.advanceTimersByTimeAsync(14);
    expect(send.mock.calls.at(-1)).toEqual([
      "KeyboardMouseControl",
      expect.objectContaining({ keyboard_value: 65519 }),
    ]);
  });
  it("uses relative movement with protocol y/wheel direction and resets deltas", async () => {
    const { capture, send } = setup();
    capture.start();
    const move = new MouseEvent("mousemove", { buttons: 5, bubbles: true, cancelable: true });
    Object.defineProperties(move, { movementX: { value: -9 }, movementY: { value: 7 } });
    region.dispatchEvent(move);
    region.dispatchEvent(new WheelEvent("wheel", { deltaY: 3, cancelable: true }));
    await vi.advanceTimersByTimeAsync(1);
    expect(send.mock.calls.at(-1)).toEqual([
      "KeyboardMouseControl",
      expect.objectContaining({
        mouse_x: -9,
        mouse_y: -7,
        mouse_z: -3,
        left_button_down: true,
        mid_button_down: true,
      }),
    ]);
    await vi.advanceTimersByTimeAsync(14);
    expect(send.mock.calls.at(-1)).toEqual([
      "KeyboardMouseControl",
      expect.objectContaining({ mouse_x: 0, mouse_y: 0, mouse_z: 0 }),
    ]);
  });
  it.each(["blur", "pagehide", "escape", "focusout", "mouseleave", "disconnect", "dispose"])(
    "releases on %s and never auto-resumes",
    async (cause) => {
      const { capture, send } = setup();
      capture.start();
      key("KeyW");
      await vi.advanceTimersByTimeAsync(1);
      if (cause === "escape") key("Escape");
      else if (cause === "disconnect") capture.setConnected(false);
      else if (cause === "dispose") capture.dispose();
      else if (cause === "focusout") region.dispatchEvent(new FocusEvent("focusout"));
      else if (cause === "mouseleave") region.dispatchEvent(new MouseEvent("mouseleave"));
      else window.dispatchEvent(new Event(cause));
      expect(capture.getState()).toMatchObject({ active: false, heldKeys: [] });
      expect(send).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(14);
      expect(send.mock.calls.at(-1)).toEqual(["KeyboardMouseControl", neutralKeyboardFrame()]);
      capture.setConnected(true);
      window.dispatchEvent(new Event("focus"));
      await vi.advanceTimersByTimeAsync(100);
      expect(send).toHaveBeenCalledTimes(2);
      expect(capture.getState().active).toBe(false);
    }
  );
  it("serializes in-flight sends and releases last without flooding", async () => {
    let resolve: (() => void) | undefined;
    const send = vi
      .fn<Parameters<typeof createKeyboardCapture>[0]["send"]>()
      .mockImplementationOnce(
        () =>
          new Promise<void>((done) => {
            resolve = done;
          })
      )
      .mockResolvedValue(undefined);
    const { capture } = setup(send);
    capture.start();
    key("KeyW");
    await vi.advanceTimersByTimeAsync(1);
    capture.stop();
    expect(capture.start()).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(send).toHaveBeenCalledTimes(1);
    resolve!();
    await vi.advanceTimersByTimeAsync(15);
    expect(send.mock.calls.at(-1)).toEqual(["KeyboardMouseControl", neutralKeyboardFrame()]);
    expect(capture.getState().active).toBe(false);
  });
  it("stops when hidden and spaces the final release behind the last frame", async () => {
    const times: number[] = [];
    const send = vi.fn<Send>().mockImplementation(async () => {
      times.push(performance.now());
    });
    const { capture } = setup(send);
    capture.start();
    key("KeyW");
    await vi.advanceTimersByTimeAsync(1);
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(capture.getState().active).toBe(false);
    expect(capture.start()).toBe(false);
    await vi.advanceTimersByTimeAsync(14);
    expect(send.mock.calls.at(-1)).toEqual(["KeyboardMouseControl", neutralKeyboardFrame()]);
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(1000 / 75);
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(capture.getState().active).toBe(false);
  });
  it("stops on failure and attempts a single final release", async () => {
    const send = vi.fn<Send>().mockRejectedValue(new Error("offline"));
    const { capture } = setup(send);
    capture.start();
    await vi.advanceTimersByTimeAsync(100);
    expect(send).toHaveBeenCalledTimes(2);
    expect(capture.getState()).toMatchObject({ active: false, error: "offline" });
  });
  it("drops queued releases and late failures belonging to a previous connection", async () => {
    let reject!: (error: Error) => void;
    const send = vi
      .fn<Send>()
      .mockImplementationOnce(
        () =>
          new Promise<void>((_, fail) => {
            reject = fail;
          })
      )
      .mockResolvedValue(undefined);
    const { capture } = setup(send);
    capture.start();
    key("KeyW");
    await vi.advanceTimersByTimeAsync(1);
    capture.setConnected(false);
    capture.setConnected(true);
    reject(new Error("old session"));
    await vi.advanceTimersByTimeAsync(30);
    expect(send).toHaveBeenCalledTimes(1);
    expect(capture.getState()).toMatchObject({
      active: false,
      ready: true,
      error: null,
      heldKeys: [],
    });
    expect(capture.start()).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(send.mock.calls.at(-1)).toEqual(["KeyboardMouseControl", neutralKeyboardFrame()]);
  });
  it("rechecks actual time when a timer wakes before the full interval", async () => {
    const clock = vi.spyOn(performance, "now");
    clock.mockReturnValue(0);
    const { capture, send } = setup();
    capture.start();
    await vi.advanceTimersByTimeAsync(1);
    capture.stop();
    clock.mockReturnValue(13);
    await vi.advanceTimersByTimeAsync(14);
    expect(send).toHaveBeenCalledTimes(1);
    clock.mockReturnValue(14);
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(2);
    clock.mockRestore();
  });
});
