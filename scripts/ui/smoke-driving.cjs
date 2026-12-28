// Real, trusted CDP keyboard/mouse events on our isolated WebView2.
// No input is injected into Windows or any other application.
const { desktop, until, delay, neutral, assert } = require("./control-desktop.cjs");
desktop(async ({ page, button, arm, connect, snap, disconnect, focusClient }) => {
  const broker = await connect();
  const keys = () => broker.packets.filter((p) => p.topic === "KeyboardMouseControl");
  const locked = () => page.evaluate(() => !!document.pointerLockElement);
  const granted = () => page.locator(".pilot-arm.granted").isVisible();
  const held = (mask) =>
    until(() => keys().at(-1)?.data.keyboard_value === mask, "keyboard mask " + mask);
  const start = async (shortcut = false) => {
    const n = keys().length;
    if (shortcut) await page.keyboard.press("F8");
    else await page.locator(".pilot-start").click();
    await until(() => keys().length >= n + 3, "active keyboard transmission");
    assert(await locked(), "No pointer lock");
    assert.deepEqual(keys()[n].data, neutral);
  };
  const end = async ({ armed = false, neutralRequired = true } = {}) => {
    await until(async () => !(await locked()), "cursor restored");
    await until(async () => (await granted()) === armed, "authority after stop");
    if (neutralRequired)
      await until(
        () =>
          keys().length &&
          !keys().at(-1).data.keyboard_value &&
          !keys().at(-1).data.left_button_down,
        "neutral release"
      );
    await delay(155);
    const at = keys().length;
    if (neutralRequired) assert.deepEqual(keys().at(-1).data, neutral);
    await delay(200);
    assert.equal(keys().length, at, "Keyboard publishing did not stop");
  };
  const rearm = async () => {
    await arm({ keyboard: true });
    await start(true);
    await page.keyboard.down("a");
    await held(4);
  };
  const restore = async () => {
    await end();
    await page.keyboard.up("a");
  };
  await arm({ keyboard: true, shot: "control-armed" });
  await snap("control-ready");
  assert.equal(broker.packets.length, 0);
  await start();
  console.log("PASS verified foreground, manual arm, pointer lock and neutral first frame");
  const btns = ["left", "middle", "right"];
  await page.keyboard.down("w");
  await page.keyboard.down("Shift");
  await page.mouse.down({ button: "left" });
  await until(
    () => keys().some((p) => p.data.keyboard_value === 17 && p.data.left_button_down),
    "W+Shift and LMB"
  );
  await page.mouse.move(499, 390);
  await delay(90);
  const pos = keys().length;
  await page.mouse.move(479, 420);
  await page.mouse.wheel(0, 120);
  await delay(170);
  function motion(from) {
    return keys()
      .slice(from)
      .reduce(
        (a, { data: d }) => [a[0] + d.mouse_x, a[1] + d.mouse_y, a[2] + d.mouse_z],
        [0, 0, 0]
      );
  }
  assert.deepEqual(motion(pos), [-20, -30, -120]);
  const reverse = keys().length;
  await page.mouse.move(500, 390);
  await page.mouse.wheel(0, -120);
  await delay(170);
  assert.deepEqual(motion(reverse), [21, 30, 120]);
  await page.mouse.down({ button: "right" });
  await page.mouse.down({ button: "middle" });
  await until(
    () =>
      keys().some(({ data: d }) => d.left_button_down && d.mid_button_down && d.right_button_down),
    "three simultaneous buttons"
  );
  for (const button of btns) await page.mouse.up({ button });
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await held(0);
  assert(await locked());
  console.log(
    "PASS relative X/Y, wheel in both directions, three mouse buttons, no duplicated deltas"
  );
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
    await page.keyboard.down(code);
    await held(1 << i);
    await page.keyboard.up(code);
    await held(0);
  }
  for (const code of codes) await page.keyboard.down(code);
  await held(65535);
  assert(await locked());
  assert.equal(await page.locator("dialog[open]").count(), 0);
  for (const code of codes.slice().reverse()) await page.keyboard.up(code);
  await held(0);
  // Verify modifier flags as well as the Win32 scan-code test. In particular,
  // browser actions must not steal keys or replace the operator document.
  await page.keyboard.down("ControlLeft");
  await held(32);
  for (const code of [
    "KeyW",
    "KeyR",
    "KeyF",
    "KeyE",
    "KeyD",
    "KeyG",
    "KeyB",
    "KeyC",
    "KeyV",
    "KeyZ",
  ]) {
    await page.keyboard.down(code);
    await held(32 | (1 << codes.indexOf(code)));
    await page.keyboard.up(code);
    await held(32);
    assert(await locked());
  }
  await page.keyboard.up("ControlLeft");
  await held(0);
  console.log(
    "PASS ten Ctrl combinations with browser modifier flags keep focus and feed only the robot bitmap"
  );
  const at = keys().length;
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
    window.dispatchEvent(new MouseEvent("mousedown", { button: 0, buttons: 1 }));
  });
  await delay(150);
  for (const p of keys().slice(at)) assert.deepEqual(p.data, neutral);
  console.log(
    "PASS 16 physical keys individually and simultaneously, shortcut isolation, synthetic events ignored"
  );
  await page.keyboard.down("w");
  await page.mouse.down({ button: "left" });
  await held(1);
  await page.keyboard.press("Escape");
  await end({ armed: true });
  await page.keyboard.up("w");
  await page.mouse.up({ button: "left" });
  await start(true);
  await page.keyboard.down("a");
  await held(4);
  await page.keyboard.press("F10");
  await restore();
  assert(await button("控制接管").isVisible());
  console.log("PASS Esc keeps authority, F8 restarts, F10 revokes, neutral and stop");
  await rearm();
  await page.evaluate(() => document.exitPointerLock());
  await end({ armed: true });
  await page.keyboard.up("a");
  await start(true);
  await page.keyboard.down("a");
  await held(4);
  await focusClient(true);
  await until(() => keys().at(-1).data.keyboard_value === 0, "minimizing emitted neutral");
  await focusClient(false);
  await restore();
  console.log("PASS external pointer unlock and OS minimize/restore");
  await rearm();
  const frozenAt = performance.now();
  await page.evaluate(() => {
    const until = performance.now() + 310;
    while (performance.now() < until) {
      /* test a stalled renderer */
    }
  });
  await restore();
  const cutoff = keys().at(-1).at - frozenAt;
  assert(cutoff >= 0 && cutoff < 230, "slow native watchdog: " + cutoff);
  console.log("PASS 310ms renderer stall released on native clock in", cutoff.toFixed(1), "ms");
  await rearm();
  broker.update({ paused: true });
  await restore();
  broker.update({ paused: false });
  await rearm();
  broker.update({ alive: false });
  await restore();
  broker.update({ alive: true });
  await rearm();
  broker.pause(true);
  await restore();
  broker.pause(false);
  console.log("PASS pause, loss of life and expired GameStatus stop pending control");
  await rearm();
  let sessions = broker.clients.length;
  broker.drop();
  await end({ neutralRequired: false });
  await until(() => broker.clients.length === sessions + 1, "reconnect", 10000);
  await page.keyboard.up("a");
  await end({ neutralRequired: false });
  console.log("PASS lost socket reconnects with no replay or authorization");
  await rearm();
  sessions = broker.clients.length;
  broker.ignorePuback.add("KeyboardMouseControl");
  const forgetAt = performance.now();
  await end({ neutralRequired: false });
  broker.ignorePuback.delete("KeyboardMouseControl");
  assert(keys().at(-1).at - forgetAt < 200);
  await until(
    () => broker.clients.length === sessions + 1,
    "acknowledgement timeout reconnect",
    10000
  );
  await page.keyboard.up("a");
  await end({ neutralRequired: false });
  assert(keys().every((p) => p.qos === 1 && !p.retain && !p.dup && p.clientId === "3"));
  console.log(
    "PASS missing PUBACK retires old socket, no stale keys across recovery",
    keys().length
  );
  await disconnect();
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
