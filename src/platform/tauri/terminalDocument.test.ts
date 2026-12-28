import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { prepareTerminalDocument } from "./terminalDocument";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(), isTauri: vi.fn() }));

let dispose: (() => void) | undefined;
const key = (key: string, options: KeyboardEventInit = {}, target: EventTarget = document.body) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, ...options, bubbles: true, cancelable: true })
  );
const menu = (target: EventTarget) =>
  target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));

beforeEach(() => {
  vi.mocked(isTauri).mockReturnValue(true);
  vi.mocked(invoke).mockResolvedValue(undefined);
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

it("does not intercept browser preview shortcuts or invoke native commands", async () => {
  vi.mocked(isTauri).mockReturnValue(false);
  dispose = await prepareTerminalDocument(true);
  expect(invoke).not.toHaveBeenCalled();
  expect(key("F5")).toBe(true);
  expect(key("r", { ctrlKey: true })).toBe(true);
  expect(menu(document.body)).toBe(true);
});

it.each(["udp_video_stop", "mqtt_disconnect"])(
  "awaits %s before allowing a new session",
  async (slow) => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(invoke).mockImplementation(async (cmd) => {
      if (cmd === slow) await pending;
      return undefined as never;
    });
    let ready = false;
    const boot = prepareTerminalDocument(false).then(() => {
      ready = true;
    });
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    expect(
      vi
        .mocked(invoke)
        .mock.calls.map(([cmd]) => cmd)
        .sort()
    ).toEqual(["mqtt_disconnect", "udp_video_stop"]);
    expect(ready).toBe(false);
    release();
    await boot;
    expect(ready).toBe(true);
    expect(key("F5")).toBe(true);
    expect(menu(document.body)).toBe(true);
  }
);

it("prevents accidental reload without blocking plain R, copy, paste or editing menus", async () => {
  dispose = await prepareTerminalDocument(true);
  expect(key("F5")).toBe(false);
  expect(key("F5", { ctrlKey: true })).toBe(false);
  expect(key("r", { ctrlKey: true })).toBe(false);
  expect(key("R", { ctrlKey: true, shiftKey: true })).toBe(false);
  expect(key("Unidentified", { code: "KeyR", ctrlKey: true })).toBe(false);
  expect(key("r")).toBe(true);
  expect(menu(document.body)).toBe(false);
  for (const tag of ["input", "textarea"]) {
    const field = document.createElement(tag);
    document.body.append(field);
    expect(key("c", { ctrlKey: true }, field)).toBe(true);
    expect(key("v", { ctrlKey: true }, field)).toBe(true);
    expect(key("r", { ctrlKey: true }, field)).toBe(false);
    expect(menu(field)).toBe(true);
  }
  dispose?.();
  expect(key("F5")).toBe(true);
  expect(menu(document.body)).toBe(true);
});

it("still releases the other receiver and permits offline startup on a partial bridge error", async () => {
  const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.mocked(invoke).mockRejectedValueOnce(new Error("bridge interrupted"));
  dispose = await prepareTerminalDocument(true);
  expect(invoke).toHaveBeenCalledWith("mqtt_disconnect");
  expect(warning).toHaveBeenCalledTimes(1);
  expect(key("F5")).toBe(false);
});
