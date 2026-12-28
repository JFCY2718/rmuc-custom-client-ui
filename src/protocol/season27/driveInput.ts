import { KEYBOARD_BITS, neutralKeyboardFrame } from "./keyboard";

export type DriveFrame = {
  mouse_x: number;
  mouse_y: number;
  mouse_z: number;
  left_button_down: boolean;
  right_button_down: boolean;
  mid_button_down: boolean;
  keyboard_value: number;
};

type DriveInputOptions = {
  onLock: () => void;
  onFrame: (frame: DriveFrame) => void;
  onStop: (reason: string) => void;
  sensitivity?: number;
  rawMovement?: boolean;
};

// Local sampling only. The native sender owns MQTT pacing, the watchdog and
// the final neutral packet. Never leave a poller running after onStop.
const SAMPLE_MS = 10;
const LOCK_TIMEOUT_MS = 3000;
const owners = new WeakMap<Document, AbortController>();
const abandoned = new WeakMap<Document, AbortController>();

function unlock(element: HTMLElement) {
  const doc = element.ownerDocument;
  try {
    if (doc.pointerLockElement === element) doc.exitPointerLock();
  } catch {
    // An unloading WebView can reject exitPointerLock. Still notify the sender.
  }
}

// Legacy WebViews may grant a pending request after blur, timeout or disposal.
// There is no cancellation API. Keep only a one-shot unlock guard, never input
// listeners, and retire it before the next user-initiated request.
function guardLateLock(doc: Document, element: HTMLElement) {
  const guard = new doc.defaultView!.AbortController();
  const target = new WeakRef(element);
  abandoned.get(doc)?.abort();
  abandoned.set(doc, guard);
  const clear = () => {
    guard.abort();
    abandoned.delete(doc);
    const el = target.deref();
    if (el && !owners.has(doc)) unlock(el);
  };
  doc.addEventListener("pointerlockchange", clear, { signal: guard.signal });
  doc.addEventListener("pointerlockerror", clear, { signal: guard.signal });
}

const saturate = (x: number) => Math.max(-0x80000000, Math.min(0x7fffffff, x));

/** Call start synchronously from a user gesture on the active operator screen.
 * Lock failure, interruption and explicit stop all require a new gesture. */
export function createDriveInput({
  onLock,
  onFrame,
  onStop,
  sensitivity = 1,
  rawMovement = false,
}: DriveInputOptions) {
  let disposed = false;
  let finish: ((reason: string) => void) | undefined;

  function start(target: HTMLElement) {
    if (disposed || finish) return;
    const doc = target.ownerDocument;
    const win = doc.defaultView;
    if (
      !win ||
      !target.isConnected ||
      doc.visibilityState !== "visible" ||
      doc.querySelector("dialog[open]")
    )
      return onStop("请先关闭面板，回到前台作战画面");
    if (!Number.isFinite(sensitivity) || sensitivity <= 0) return onStop("鼠标灵敏度无效");
    if (
      typeof target.requestPointerLock !== "function" ||
      typeof doc.exitPointerLock !== "function"
    )
      return onStop("当前窗口不支持鼠标锁定，请检查 WebView2");
    if (owners.has(doc) || doc.pointerLockElement) return onStop("已有窗口正在请求或使用鼠标锁定");

    abandoned.get(doc)?.abort();
    abandoned.delete(doc);
    const owner = new win.AbortController();
    owners.set(doc, owner);
    const { signal } = owner;
    const capture = { capture: true, signal, passive: false };
    const setTabIndex = !target.hasAttribute("tabindex") && target.tabIndex < 0;
    let timer: number | undefined;
    let timeout: number | undefined;
    let pending = false;
    let locked = false;
    let x = 0,
      y = 0,
      z = 0,
      buttons = 0;
    const held = new Set<string>();

    const end = (reason: string) => {
      if (signal.aborted) return;
      owner.abort();
      win.clearTimeout(timeout);
      win.clearInterval(timer);
      owners.delete(doc);
      finish = undefined;
      held.clear();
      try {
        if (pending && !doc.pointerLockElement && doc.defaultView) guardLateLock(doc, target);
        unlock(target);
        if (doc.activeElement === target) target.blur();
      } catch {
        // A detached document cannot be allowed to cancel the native release.
      }
      if (setTabIndex && target.getAttribute("tabindex") === "-1")
        target.removeAttribute("tabindex");
      onStop(reason);
    };
    finish = end;
    const foreground = () =>
      target.isConnected &&
      doc.activeElement === target &&
      doc.visibilityState === "visible" &&
      doc.hasFocus();
    const ready = () => {
      if (signal.aborted || !locked) return false;
      if (doc.pointerLockElement !== target) end("鼠标锁定已解除，已停止键鼠");
      else if (!foreground() || doc.querySelector("dialog[open]"))
        end("已离开作战画面，已停止键鼠");
      return !signal.aborted;
    };

    const flush = () => {
      if (!ready()) return;
      let mask = 0;
      for (const code of held) mask |= 1 << KEYBOARD_BITS[code];
      const frame = {
        mouse_x: Math.trunc(x) || 0,
        mouse_y: Math.trunc(y) || 0,
        mouse_z: Math.trunc(z) || 0,
        left_button_down: !!(buttons & 1),
        right_button_down: !!(buttons & 2),
        mid_button_down: !!(buttons & 4),
        keyboard_value: mask,
      };
      // Keep sub-unit movement at low sensitivity, but never replay a delta.
      x -= frame.mouse_x;
      y -= frame.mouse_y;
      z -= frame.mouse_z;
      try {
        onFrame(frame);
      } catch {
        end("键鼠采集回调失败，已停止");
      }
    };

    const change = () => {
      if (signal.aborted) {
        if (!owners.has(doc)) unlock(target);
        return;
      }
      pending = false;
      if (doc.pointerLockElement !== target) return end("鼠标锁定已解除，已停止键鼠");
      if (locked) return;
      locked = true;
      win.clearTimeout(timeout);
      if (!ready()) return;
      try {
        onLock();
        if (ready()) onFrame(neutralKeyboardFrame() as DriveFrame);
        if (ready()) timer = win.setInterval(flush, SAMPLE_MS);
      } catch {
        end("启动键鼠采集失败，已停止");
      }
    };
    const denied = () => {
      if (signal.aborted || locked) return;
      pending = false;
      end(
        rawMovement
          ? "未能锁定原始位移。请保持窗口在前台，或解除后选择系统位移"
          : "锁定鼠标失败，请保持窗口在前台并重新点击接管"
      );
    };
    const suppress = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const key = (event: KeyboardEvent) => {
      suppress(event);
      if (event.code === "Escape" || event.key === "Escape") return end("Esc 已停止键鼠");
      const down = event.type === "keydown";
      if (
        !event.isTrusted ||
        (down && event.repeat) ||
        !Object.hasOwn(KEYBOARD_BITS, event.code) ||
        !ready()
      )
        return;
      if (held.has(event.code) === down) return;
      if (down) held.add(event.code);
      else held.delete(event.code);
      flush();
    };
    const mouse = (event: MouseEvent) => {
      suppress(event);
      if (!event.isTrusted || !locked) return;
      const previous = buttons;
      // Any mouse event can reveal a missed release, never a new press.
      // A button held before the lock was granted must not become an input.
      buttons &= event.buttons;
      if (event.type === "mousemove") {
        if (Number.isFinite(event.movementX)) x = saturate(x + event.movementX * sensitivity);
        if (Number.isFinite(event.movementY)) y = saturate(y - event.movementY * sensitivity);
      } else {
        const bit = [1, 4, 2][event.button] ?? 0;
        if (event.type === "mousedown") buttons |= bit;
        else buttons &= ~bit;
      }
      if (buttons !== previous) flush();
    };
    const wheel = (event: WheelEvent) => {
      suppress(event);
      if (event.isTrusted && locked && Number.isFinite(event.deltaY))
        z = saturate(z - event.deltaY);
    };
    const lostFocus = () => end("窗口已失焦，已停止键鼠");
    win.addEventListener("blur", lostFocus, { signal });
    win.addEventListener("beforeunload", lostFocus, { signal });
    win.addEventListener("pagehide", lostFocus, { signal });
    doc.addEventListener("freeze", lostFocus, { signal });
    doc.addEventListener(
      "visibilitychange",
      () => {
        if (doc.visibilityState !== "visible") lostFocus();
      },
      { signal }
    );
    // Focusing the surface after clicking its Start button bubbles a focusout
    // from that *child*. Only a departure from the focused surface ends capture.
    target.addEventListener(
      "focusout",
      (event) => {
        if (event.target === target) lostFocus();
      },
      { signal }
    );
    doc.addEventListener("pointerlockchange", change, { signal });
    doc.addEventListener("pointerlockerror", denied, { signal });
    win.addEventListener("keydown", key, capture);
    win.addEventListener("keyup", key, capture);
    win.addEventListener("wheel", wheel, capture);
    for (const name of ["mousedown", "mouseup", "mousemove"] as const)
      win.addEventListener(name, mouse, capture);
    for (const name of ["click", "auxclick", "dblclick", "contextmenu", "dragstart"] as const)
      win.addEventListener(name, suppress, capture);

    try {
      if (setTabIndex) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      if (signal.aborted || !foreground()) return lostFocus();
      pending = true;
      timeout = win.setTimeout(() => end("鼠标锁定超时，请重新点击接管"), LOCK_TIMEOUT_MS);
      // WebView2 versions differ. Support the event-only form and promises;
      // neither a fulfilled promise nor an event alone proves ownership.
      // Do not silently change the operator's sensitivity by falling back to
      // accelerated motion when a desktop rejects the raw request.
      const result = rawMovement
        ? target.requestPointerLock({ unadjustedMovement: true })
        : target.requestPointerLock();
      result?.then(() => {
        if (doc.pointerLockElement === target) change();
      }, denied);
    } catch {
      denied();
    }
  }

  return {
    start,
    stop(reason = "已停止键鼠") {
      finish?.(reason);
    },
    dispose() {
      disposed = true;
      finish?.("已退出键鼠接管");
    },
  };
}
