// Intentionally last in its run-desktop invocation. Send WM_CLOSE only to
// the packaged child whose PID and image path were supplied by our harness.
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { desktop, until, delay, neutral, assert } = require("./control-desktop.cjs");

desktop(async ({ page, arm, connect }) => {
  const peer = await connect({ id: 104 });
  await arm({ keyboard: true, vision: "external" });
  await page.keyboard.press("F8");
  await page.locator(".operator-station[data-driving]").waitFor();
  await page.keyboard.down("d");
  await page.mouse.down({ button: "right" });
  await until(
    () =>
      peer.packets.at(-1)?.data.right_button_down && peer.packets.at(-1)?.data.keyboard_value === 8,
    "active keyboard and mouse"
  );
  const before = peer.packets.length;
  await promisify(execFile)(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      [
        "$ErrorActionPreference='Stop'",
        "$app=Get-Process -Id ([int]$env:CLIENT_DESKTOP_PID)",
        "if($app.Path -ne $env:CLIENT_DESKTOP_EXE){throw 'Unexpected test binary'}",
        "if(!$app.CloseMainWindow()){throw 'Cannot request a graceful window close'}",
        "if(!$app.WaitForExit(6500)){throw 'Window did not exit'}",
      ].join(";"),
    ],
    { windowsHide: true }
  );
  await until(() => page.isClosed(), "client closed");
  await delay(150);
  assert(peer.packets.length > before);
  assert.deepEqual(peer.packets.at(-1).data, neutral);
  assert.equal(peer.packets.at(-1).qos, 1);
  assert.equal(peer.packets.at(-2).data.keyboard_value, 8);
  assert(peer.packets.at(-2).data.right_button_down);
  assert.deepEqual(peer.clients, ["104"]);
  console.log(
    "PASS closing the actual top-level window while holding D + RMB emitted a final neutral frame before exit"
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
