import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDriveInput, type DriveFrame } from "./driveInput";
import { neutralKeyboardFrame } from "./keyboard";
import { createSeason27Codec } from "./wire";

const dispatchOptions = { bubbles: true, cancelable: true };
const captures: ReturnType<typeof createDriveInput>[] = [];
let surface: HTMLDivElement;
let pointerOwner: Element | null;
const setLock = (el: Element | null) => {
  pointerOwner = el;
  document.dispatchEvent(new Event("pointerlockchange"));
};
const request = vi.fn<() => Promise<void> | undefined>();
const exit = vi.fn(() => setLock(null));
const physical = new WeakSet<Event>();
function input(e: Event, trusted = true) {
  if (trusted) physical.add(e);
  surface.dispatchEvent(e);
  return e;
}
function key(code: string, type = "keydown", attrs: KeyboardEventInit = {}) {
  return input(new KeyboardEvent(type, { ...dispatchOptions, code, ...attrs }));
}
function mouse(type: string, button: number, buttons: number) {
  return input(new MouseEvent(type, { ...dispatchOptions, button, buttons }));
}
function move(dx: number, dy: number, buttons = 0, trusted = true) {
  const e = new MouseEvent("mousemove", { ...dispatchOptions, buttons });
  Object.defineProperties(e, { movementX: { value: dx }, movementY: { value: dy } });
  return input(e, trusted);
}
function wheel(deltaY: number) {
  return input(new WheelEvent("wheel", { ...dispatchOptions, deltaY }));
}
function setup(sensitivity?: number) {
  const onFrame = vi.fn<(frame: DriveFrame) => void>();
  const onLock = vi.fn<() => void>();
  const onStop = vi.fn<(reason: string) => void>();
  const capture = createDriveInput({ onLock, onFrame, onStop, sensitivity });
  captures.push(capture);
  const last = () => onFrame.mock.calls.at(-1)?.[0];
  return { capture, onFrame, onLock, onStop, last };
}

beforeEach(() => {
  vi.useFakeTimers();
  request.mockReset();
  exit.mockReset();
  pointerOwner = null;
  surface = document.createElement("div");
  document.body.append(surface);
  Object.defineProperty(surface, "requestPointerLock", { configurable: true, value: request });
  Object.defineProperties(document, {
    pointerLockElement: { configurable: true, get: () => pointerOwner },
    exitPointerLock: { configurable: true, value: exit },
  });
  // jsdom never creates trusted hardware events. Only explicitly marked
  // samples pass this shim. Dispatch, cancellation, capture and focus use DOM.
  const listen = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation((name, handler, options) => {
    if (typeof options !== "object" || !options?.signal || typeof handler !== "function")
      return listen(name, handler, options);
    listen(
      name,
      (e) => {
        const sample = physical.has(e)
          ? new Proxy({} as Event, {
              get: (_, field) => {
                if (field === "isTrusted") return true;
                const val = Reflect.get(e, field);
                return typeof val === "function" ? val.bind(e) : val;
              },
            })
          : e;
        handler.call(window, sample);
      },
      options
    );
  });
});
afterEach(() => {
  for (const c of captures.splice(0)) c.dispose();
  document.dispatchEvent(new Event("pointerlockerror"));
  surface.remove();
  for (const field of ["pointerLockElement", "exitPointerLock", "visibilityState"])
    Reflect.deleteProperty(document, field);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("2027 foreground pointer lock lifecycle", () => {
  it("requests unaccelerated deltas on demand, without switching modes on a denial", async () => {
    request.mockRejectedValueOnce(
      new DOMException("Unsupported raw movement", "NotSupportedError")
    );
    const onFrame = vi.fn();
    const onStop = vi.fn();
    const control = createDriveInput({ onLock: vi.fn(), onFrame, onStop, rawMovement: true });
    captures.push(control);
    control.start(surface);
    await Promise.resolve();
    expect(request).toHaveBeenCalledExactlyOnceWith({ unadjustedMovement: true });
    expect(onFrame).not.toHaveBeenCalled();
    expect(onStop).toHaveBeenCalledWith(expect.stringContaining("系统位移"));
    expect(document.pointerLockElement).toBeNull();
  });
  it("allows focus to pass from the nested launch button to the operation surface", () => {
    const button = document.createElement("button");
    surface.appendChild(button);
    button.focus();
    const { capture, onLock, onStop } = setup();
    capture.start(surface);
    expect(request).toHaveBeenCalledTimes(1);
    setLock(surface);
    expect(onLock).toHaveBeenCalledTimes(1);
    expect(onStop).not.toHaveBeenCalled();
    button.focus();
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(pointerOwner).toBeNull();
  });
  it("requests in the gesture, sends nothing until a verified lock and samples idle input", () => {
    const { capture, onFrame, onLock, onStop, last } = setup();
    capture.start(surface);
    capture.start(surface);
    expect(document.activeElement).toBe(surface);
    expect(request).toHaveBeenCalledTimes(1);
    key("KeyW");
    mouse("mousedown", 0, 1);
    move(9, 7, 1);
    vi.advanceTimersByTime(50);
    expect(onFrame).not.toHaveBeenCalled();
    setLock(surface);
    setLock(surface);
    expect(onLock).toHaveBeenCalledTimes(1);
    expect(onLock.mock.invocationCallOrder[0]).toBeLessThan(onFrame.mock.invocationCallOrder[0]);
    expect(last()).toEqual(neutralKeyboardFrame());
    key("KeyW", "keydown", { repeat: true });
    move(0, 0, 1);
    vi.advanceTimersByTime(1000);
    expect(onFrame).toHaveBeenCalledTimes(101);
    expect(last()).toEqual(neutralKeyboardFrame());
    capture.stop("手动结束");
    capture.stop();
    expect(onStop).toHaveBeenCalledExactlyOnceWith("手动结束");
    expect(document.activeElement).not.toBe(surface);
    expect(surface.hasAttribute("tabindex")).toBe(false);
    expect(exit).toHaveBeenCalledTimes(1);
    // jsdom schedules a zero-delay selectionchange on blur.
    vi.advanceTimersByTime(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each(["promise alone", "then event", "event then promise"])(
    "supports grants by %s",
    async (order) => {
      const { capture, onLock, onFrame } = setup();
      request.mockResolvedValueOnce(undefined);
      capture.start(surface);
      if (order === "event then promise") setLock(surface);
      if (order === "promise alone") pointerOwner = surface;
      await Promise.resolve();
      if (order === "then event") {
        expect(onLock).not.toHaveBeenCalled();
        setLock(surface);
      }
      expect(onLock).toHaveBeenCalledTimes(1);
      expect(onFrame).toHaveBeenCalledExactlyOnceWith(neutralKeyboardFrame());
    }
  );
  it.each([
    "missing",
    "throws",
    "event",
    "promise",
    "timeout",
    "hidden",
    "detached",
    "modal",
    "no focus",
    "other lock",
  ])("does not activate on %s", async (cause) => {
    const { capture, onFrame, onStop, onLock } = setup();
    const dialog = document.createElement("dialog");
    if (cause === "missing") Reflect.deleteProperty(surface, "requestPointerLock");
    if (cause === "throws")
      request.mockImplementationOnce(() => {
        throw new DOMException("denied", "NotAllowedError");
      });
    if (cause === "promise")
      request.mockRejectedValueOnce(new DOMException("denied", "NotAllowedError"));
    if (cause === "hidden")
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    if (cause === "detached") surface.remove();
    if (cause === "modal") {
      surface.append(dialog);
      dialog.open = true;
    }
    if (cause === "no focus") vi.spyOn(document, "hasFocus").mockReturnValue(false);
    if (cause === "other lock") pointerOwner = document.body;
    capture.start(surface);
    if (cause === "event") document.dispatchEvent(new Event("pointerlockerror"));
    await Promise.resolve();
    if (cause === "timeout") vi.advanceTimersByTime(3000);
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onLock).not.toHaveBeenCalled();
    expect(onFrame).not.toHaveBeenCalled();
    expect(exit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(vi.getTimerCount()).toBe(0);
    if (cause === "timeout") {
      setLock(surface);
      expect(pointerOwner).toBeNull();
    }
  });
  it.each([
    "blur",
    "beforeunload",
    "pagehide",
    "freeze",
    "focusout",
    "hidden",
    "escape",
    "escape keyup",
    "lost lock",
    "another lock",
    "silent loss",
    "detached",
    "modal",
    "no focus",
    "stop",
    "dispose",
  ])("ends once on %s and never resumes implicitly", (cause) => {
    const { capture, onLock, onStop, onFrame, last } = setup();
    capture.start(surface);
    setLock(surface);
    key("KeyW");
    mouse("mousedown", 0, 1);
    move(17, -21, 1);
    expect(last()).toMatchObject({ keyboard_value: 1, left_button_down: true });
    const count = onFrame.mock.calls.length;
    switch (cause) {
      case "blur":
      case "beforeunload":
      case "pagehide":
        window.dispatchEvent(new Event(cause));
        break;
      case "freeze":
        document.dispatchEvent(new Event("freeze"));
        break;
      case "focusout":
        surface.blur();
        break;
      case "hidden":
        Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
        document.dispatchEvent(new Event("visibilitychange"));
        break;
      case "escape":
        expect(key("Escape").defaultPrevented).toBe(true);
        break;
      case "escape keyup":
        key("", "keyup", { key: "Escape" });
        break;
      case "lost lock":
        setLock(null);
        break;
      case "another lock":
        setLock(document.body);
        break;
      case "silent loss":
        pointerOwner = null;
        vi.advanceTimersByTime(10);
        break;
      case "detached":
        surface.remove();
        vi.advanceTimersByTime(10);
        break;
      case "no focus":
        vi.spyOn(document, "hasFocus").mockReturnValue(false);
        vi.advanceTimersByTime(10);
        break;
      case "modal": {
        const dialog = document.createElement("dialog");
        surface.append(dialog);
        dialog.open = true;
        vi.advanceTimersByTime(10);
        break;
      }
      case "stop":
        capture.stop();
        break;
      case "dispose":
        capture.dispose();
        capture.start(surface);
        break;
    }
    expect(onStop).toHaveBeenCalledTimes(1);
    if (cause === "another lock") expect(pointerOwner).toBe(document.body);
    expect(key("KeyR").defaultPrevented).toBe(false);
    window.dispatchEvent(new Event("focus"));
    setLock(surface);
    vi.advanceTimersByTime(200);
    expect(onFrame).toHaveBeenCalledTimes(count);
    expect(onLock).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("releases a legacy grant after disposal and never activates a stale session", () => {
    const { capture, onLock, onStop, onFrame } = setup();
    capture.start(surface);
    capture.dispose();
    setLock(surface);
    expect(exit).toHaveBeenCalledTimes(1);
    expect(pointerOwner).toBeNull();
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onLock).not.toHaveBeenCalled();
    expect(onFrame).not.toHaveBeenCalled();
  });
  it("ignores an earlier request's late completion while another capture owns the same target", async () => {
    let settle!: () => void;
    request.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        settle = resolve;
      })
    );
    const old = setup(),
      next = setup();
    old.capture.start(surface);
    next.capture.start(surface);
    expect(request).toHaveBeenCalledTimes(1);
    expect(next.onStop).toHaveBeenCalledTimes(1);
    old.capture.stop();
    next.capture.start(surface);
    setLock(surface);
    settle();
    await Promise.resolve();
    expect(old.onLock).not.toHaveBeenCalled();
    expect(next.onLock).toHaveBeenCalledTimes(1);
    expect(exit).not.toHaveBeenCalled();
    expect(pointerOwner).toBe(surface);
  });
  it("leaves no heartbeat if a callback stops or throws even when exitPointerLock fails", () => {
    const { capture, onLock, onFrame, onStop } = setup();
    onLock.mockImplementationOnce(() => capture.stop());
    capture.start(surface);
    setLock(surface);
    expect(onFrame).not.toHaveBeenCalled();
    capture.start(surface);
    setLock(surface);
    exit.mockImplementationOnce(() => {
      throw new DOMException("no document");
    });
    onFrame.mockImplementationOnce(() => {
      throw new Error("broken bridge");
    });
    vi.advanceTimersByTime(100);
    expect(onFrame).toHaveBeenCalledTimes(2);
    expect(onStop).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("still notifies the sender if focus cleanup fails during teardown", () => {
    const { capture, onStop } = setup();
    capture.start(surface);
    setLock(surface);
    vi.spyOn(surface, "blur").mockImplementationOnce(() => {
      throw new DOMException("no document");
    });
    capture.dispose();
    expect(pointerOwner).toBeNull();
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(key("KeyW").defaultPrevented).toBe(false);
  });
  it("stops on an exception before the first neutral frame", () => {
    const { capture, onLock, onStop, onFrame } = setup();
    onLock.mockImplementationOnce(() => {
      throw new Error("not ready");
    });
    capture.start(surface);
    setLock(surface);
    vi.advanceTimersByTime(100);
    expect(onFrame).not.toHaveBeenCalled();
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(pointerOwner).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("does not carry a missed mouse release into the next button press", () => {
    const { capture, last } = setup();
    capture.start(surface);
    setLock(surface);
    mouse("mousedown", 0, 1);
    mouse("mousedown", 2, 2);
    expect(last()).toMatchObject({ left_button_down: false, right_button_down: true });
    key("KeyV");
    key("KeyV", "keyup", { repeat: true });
    expect(last()?.keyboard_value).toBe(0);
  });
});

describe("2027 physical input frames", () => {
  it("maps the documented bits by physical code with independent left and right modifiers", () => {
    const { capture, last } = setup();
    capture.start(surface);
    setLock(surface);
    const codes = [
      "KeyW",
      "KeyS",
      "KeyA",
      "KeyD",
      "ShiftLeft",
      "ControlLeft",
      "KeyQ",
      "KeyE",
      "KeyR",
      "KeyF",
      "KeyG",
      "KeyZ",
      "KeyX",
      "KeyC",
      "KeyV",
      "KeyB",
    ];
    for (const [i, code] of codes.entries()) {
      key(code, "keydown", { key: "z" });
      expect(last()?.keyboard_value).toBe(2 ** (i + 1) - 1);
    }
    key("ShiftRight");
    key("ControlRight");
    key("ShiftLeft", "keyup");
    key("ControlRight", "keyup");
    expect(last()?.keyboard_value).toBe(65535);
    key("ControlLeft", "keyup");
    expect(last()?.keyboard_value).toBe(65503);
    key("ShiftRight", "keyup");
    expect(last()?.keyboard_value).toBe(65487);
    for (const code of codes) key(code, "keyup");
    expect(last()?.keyboard_value).toBe(0);
  });
  it("tracks each mouse button from an observed press and reconciles a missed release", () => {
    const { capture, last } = setup();
    capture.start(surface);
    setLock(surface);
    mouse("mousedown", 0, 1);
    mouse("mousedown", 2, 3);
    mouse("mousedown", 1, 7);
    expect(last()).toMatchObject({
      left_button_down: true,
      right_button_down: true,
      mid_button_down: true,
    });
    mouse("mouseup", 2, 5);
    expect(last()).toMatchObject({
      left_button_down: true,
      right_button_down: false,
      mid_button_down: true,
    });
    move(0, 0, 4);
    expect(last()).toMatchObject({
      left_button_down: false,
      right_button_down: false,
      mid_button_down: true,
    });
    mouse("mouseup", 1, 0);
    expect(last()).toEqual(neutralKeyboardFrame());
  });
  it("accumulates movement exactly once, preserves signs, sends all seven protobuf fields", () => {
    const { capture, last } = setup();
    capture.start(surface);
    setLock(surface);
    key("KeyB");
    mouse("mousedown", 1, 4);
    move(2, 3, 4);
    move(-6, 8, 4);
    wheel(-2);
    wheel(7);
    vi.advanceTimersByTime(10);
    const f = last()!;
    expect(f).toEqual({
      mouse_x: -4,
      mouse_y: -11,
      mouse_z: -5,
      left_button_down: false,
      right_button_down: false,
      mid_button_down: true,
      keyboard_value: 32768,
    });
    const codec = createSeason27Codec();
    expect(codec.decode("KeyboardMouseControl", codec.encode("KeyboardMouseControl", f))).toEqual(
      f
    );
    vi.advanceTimersByTime(10);
    expect(last()).toEqual({ ...f, mouse_x: 0, mouse_y: 0, mouse_z: 0 });
    move(11, -8, 4);
    wheel(-3);
    key("KeyB", "keyup");
    expect(last()).toMatchObject({ mouse_x: 11, mouse_y: 8, mouse_z: 3, keyboard_value: 0 });
  });
  it("retains fractional motion across frames but drops all input across a stop and restart", () => {
    const { capture, last } = setup(0.25);
    surface.tabIndex = 0;
    capture.start(surface);
    setLock(surface);
    for (let i = 0; i < 5; i++) {
      move(1, 1);
      vi.advanceTimersByTime(10);
      expect(last()?.mouse_x).toBe(i === 3 ? 1 : 0);
      expect(last()?.mouse_y).toBe(i === 3 ? -1 : 0);
    }
    key("KeyE");
    mouse("mousedown", 0, 1);
    move(400, -300, 1);
    wheel(-7);
    capture.stop();
    expect(surface.tabIndex).toBe(0);
    capture.start(surface);
    setLock(surface);
    move(3, 3, 1);
    vi.advanceTimersByTime(10);
    expect(last()).toEqual(neutralKeyboardFrame());
  });
  it("saturates int32 movement and ignores invalid readings or gain", () => {
    for (const gain of [0, -1, NaN, Infinity]) {
      const bad = setup(gain);
      bad.capture.start(surface);
      expect(bad.onStop).toHaveBeenCalledTimes(1);
    }
    expect(request).not.toHaveBeenCalled();
    const { capture, last } = setup(2);
    capture.start(surface);
    setLock(surface);
    move(2 ** 32, 2 ** 32);
    move(NaN, Infinity);
    vi.advanceTimersByTime(10);
    expect(last()).toMatchObject({ mouse_x: 2147483647, mouse_y: -2147483648 });
    vi.advanceTimersByTime(10);
    expect(last()).toEqual(neutralKeyboardFrame());
  });
  it("blocks station shortcuts, page actions and synthetic control events only while engaged", () => {
    const { capture, last } = setup();
    const shortcut = vi.fn();
    surface.addEventListener("keydown", shortcut);
    capture.start(surface);
    setLock(surface);
    for (const name of ["click", "dblclick", "auxclick", "contextmenu", "dragstart"])
      expect(input(new MouseEvent(name, dispatchOptions)).defaultPrevented).toBe(true);
    expect(key("KeyR", "keydown", { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(last()?.keyboard_value).toBe(256);
    key("KeyR", "keyup");
    expect(key("F5").defaultPrevented).toBe(true);
    expect(key("Tab").defaultPrevented).toBe(true);
    input(new KeyboardEvent("keydown", { ...dispatchOptions, code: "KeyW" }), false);
    input(new MouseEvent("mousedown", { ...dispatchOptions, button: 0, buttons: 1 }), false);
    input(new WheelEvent("wheel", { ...dispatchOptions, deltaY: 4 }), false);
    move(12, 5, 1, false);
    vi.advanceTimersByTime(20);
    expect(last()).toEqual(neutralKeyboardFrame());
    expect(shortcut).not.toHaveBeenCalled();
    key("Escape");
    expect(key("KeyR").defaultPrevented).toBe(false);
    expect(shortcut).toHaveBeenCalledTimes(1);
  });
});
