import { COMMAND_MIN_INTERVAL_MS } from "./commands";

/** V1.0.0 §2.2.1: physical key codes, independent of keyboard layout. */
export const KEYBOARD_BITS: Readonly<Record<string, number>> = {
  KeyW: 0,
  KeyS: 1,
  KeyA: 2,
  KeyD: 3,
  ShiftLeft: 4,
  ShiftRight: 4,
  ControlLeft: 5,
  ControlRight: 5,
  KeyQ: 6,
  KeyE: 7,
  KeyR: 8,
  KeyF: 9,
  KeyG: 10,
  KeyZ: 11,
  KeyX: 12,
  KeyC: 13,
  KeyV: 14,
  KeyB: 15,
};

export interface KeyboardCaptureState {
  active: boolean;
  connected: boolean;
  ready: boolean;
  heldKeys: string[];
  reason: string;
  error: string | null;
}

export interface KeyboardCaptureOptions {
  send: (topic: "KeyboardMouseControl", data: Record<string, unknown>) => Promise<void>;
  onState?: (state: KeyboardCaptureState) => void;
}

export function neutralKeyboardFrame(): Record<string, unknown> {
  return {
    mouse_x: 0,
    mouse_y: 0,
    mouse_z: 0,
    left_button_down: false,
    right_button_down: false,
    mid_button_down: false,
    keyboard_value: 0,
  };
}

/** Call start only from the user's start button. Reconnection never resumes capture. */
export function createKeyboardCapture({ send, onState }: KeyboardCaptureOptions) {
  let element: HTMLElement | null = null;
  let detach: (() => void) | undefined;
  let active = false;
  let connected = false;
  let disposed = false;
  let sending = false;
  let releasePending = false;
  let generation = 0;
  let reason = "等待连接";
  let error: string | null = null;
  let lastSent = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const held = new Set<string>();
  let buttons = 0;
  let x = 0,
    y = 0,
    z = 0;
  const interval = Math.ceil(COMMAND_MIN_INTERVAL_MS.KeyboardMouseControl);
  const state = (): KeyboardCaptureState => ({
    active,
    connected,
    ready: connected && !!element && !disposed && !releasePending && !sending,
    heldKeys: [...held],
    reason,
    error,
  });
  const report = () => onState?.(state());
  const clearInput = () => {
    held.clear();
    buttons = 0;
    x = 0;
    y = 0;
    z = 0;
  };
  const cancelTimer = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const clamp = (value: number) => Math.max(-0x80000000, Math.min(0x7fffffff, Math.round(value)));

  function schedule() {
    if (sending || timer !== undefined || (!active && !releasePending)) return;
    timer = setTimeout(
      () => {
        timer = undefined;
        void flush();
      },
      Math.max(0, Math.ceil(interval - (performance.now() - lastSent)))
    );
  }

  async function flush() {
    if (sending || (!active && !releasePending)) return;
    // Timers can wake early; both normal frames and final releases obey the limit.
    if (performance.now() - lastSent < interval) {
      schedule();
      return;
    }
    const release = releasePending;
    const sendingGeneration = generation;
    releasePending = false;
    let frame = neutralKeyboardFrame();
    if (!release) {
      let mask = 0;
      for (const key of held)
        if (Object.hasOwn(KEYBOARD_BITS, key)) mask |= 1 << KEYBOARD_BITS[key];
      frame = {
        mouse_x: clamp(x),
        mouse_y: clamp(y),
        mouse_z: clamp(z),
        left_button_down: !!(buttons & 1),
        right_button_down: !!(buttons & 2),
        mid_button_down: !!(buttons & 4),
        keyboard_value: mask,
      };
      x = 0;
      y = 0;
      z = 0;
    }
    sending = true;
    lastSent = performance.now();
    try {
      await send("KeyboardMouseControl", frame);
    } catch (cause) {
      if (sendingGeneration !== generation) return;
      error = cause instanceof Error ? cause.message : String(cause);
      active = false;
      reason = "发送失败，已停止";
      clearInput();
      // One best-effort neutral frame; a failed release must not retry forever.
      if (!release) releasePending = true;
    } finally {
      // The callback may await validation or a bridge before publishing. Wait a full
      // interval after completion so a final release cannot race that actual publish.
      lastSent = performance.now();
      sending = false;
      report();
      schedule();
    }
  }

  function stop(message = "已手动停止") {
    if (active) releasePending = true;
    active = false;
    reason = message;
    clearInput();
    cancelTimer();
    report();
    schedule();
  }

  function attach(target: HTMLElement) {
    if (disposed) throw new Error("键鼠采集已销毁");
    stop("捕获区域已切换");
    detach?.();
    element = target;
    if (target.tabIndex < 0) target.tabIndex = 0;
    const win = target.ownerDocument.defaultView!;
    const doc = target.ownerDocument;
    const suppress = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    const key = (event: KeyboardEvent) => {
      if (!active) return;
      suppress(event);
      if (event.code === "Escape") {
        stop("Escape 已停止采集");
        return;
      }
      if (!Object.hasOwn(KEYBOARD_BITS, event.code)) return;
      if (event.type === "keydown") held.add(event.code);
      else held.delete(event.code);
      report();
    };
    const mouse = (event: MouseEvent) => {
      if (!active) return;
      suppress(event);
      buttons = event.buttons & 7;
      if (event.type === "mousemove") {
        // DOM y grows downwards; official protocol y is negative when moving down.
        x += Number.isFinite(event.movementX) ? event.movementX : 0;
        y -= Number.isFinite(event.movementY) ? event.movementY : 0;
      }
    };
    const wheel = (event: WheelEvent) => {
      if (!active) return;
      suppress(event);
      // Preserve relative wheel direction; the protocol specifies no absolute unit.
      if (Number.isFinite(event.deltaY)) z -= event.deltaY;
    };
    const context = (event: Event) => {
      if (active) suppress(event);
    };
    const blur = () => {
      if (active) stop("窗口失焦，已停止");
    };
    const focusout = (event: FocusEvent) => {
      if (
        active &&
        !(event.relatedTarget instanceof win.Node && target.contains(event.relatedTarget))
      )
        stop("离开捕获区域，已停止");
    };
    const visibility = () => {
      if (doc.visibilityState !== "visible" && active) stop("窗口隐藏，已停止");
    };
    const leave = () => {
      if (active) stop("鼠标离开捕获区域，已停止");
    };
    target.addEventListener("keydown", key, true);
    target.addEventListener("keyup", key, true);
    for (const name of ["mousedown", "mouseup", "mousemove"] as const)
      target.addEventListener(name, mouse, true);
    target.addEventListener("wheel", wheel, { passive: false, capture: true });
    target.addEventListener("contextmenu", context, true);
    target.addEventListener("focusout", focusout);
    target.addEventListener("mouseleave", leave);
    win.addEventListener("blur", blur);
    win.addEventListener("pagehide", blur);
    doc.addEventListener("visibilitychange", visibility);
    detach = () => {
      target.removeEventListener("keydown", key, true);
      target.removeEventListener("keyup", key, true);
      for (const name of ["mousedown", "mouseup", "mousemove"] as const)
        target.removeEventListener(name, mouse, true);
      target.removeEventListener("wheel", wheel, true);
      target.removeEventListener("contextmenu", context, true);
      target.removeEventListener("focusout", focusout);
      target.removeEventListener("mouseleave", leave);
      win.removeEventListener("blur", blur);
      win.removeEventListener("pagehide", blur);
      doc.removeEventListener("visibilitychange", visibility);
    };
    report();
  }

  return {
    attach,
    start(): boolean {
      if (
        !state().ready ||
        active ||
        !element ||
        element.ownerDocument.visibilityState !== "visible"
      )
        return false;
      element.focus({ preventScroll: true });
      if (element.ownerDocument.activeElement !== element) return false;
      clearInput();
      error = null;
      active = true;
      reason = "正在捕获键鼠；Escape 停止";
      report();
      schedule();
      return true;
    },
    stop,
    setConnected(value: boolean) {
      if (value && !connected) {
        // Never send a previous connection's queued release into a new connection.
        generation++;
        releasePending = false;
        cancelTimer();
        error = null;
      }
      connected = value;
      if (!value) stop("连接已断开，已停止");
      else {
        reason = active ? reason : "已连接，等待手动启动";
        report();
      }
    },
    getState: state,
    dispose() {
      stop("采集已退出");
      disposed = true;
      detach?.();
      detach = undefined;
      element = null;
      report();
    },
  };
}
