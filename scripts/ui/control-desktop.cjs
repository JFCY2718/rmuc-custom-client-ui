// Exercises a packaged WebView2 with a separate local MQTT peer.
// Never selects Competition or calls the real referee address.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { setTimeout: delay } = require("node:timers/promises");
const { createControlProbe } = require("./control-probe.cjs");
const until = async (predicate, description, ms = 6500) => {
  const deadline = performance.now() + ms;
  while (performance.now() < deadline) {
    if (await predicate()) return;
    await delay(25);
  }
  throw Error("Timed out: " + description);
};
const neutral = {
  mouse_x: 0,
  mouse_y: 0,
  mouse_z: 0,
  left_button_down: false,
  right_button_down: false,
  mid_button_down: false,
  keyboard_value: 0,
};
// Only interact with the GUI created by run-desktop for this test.
// A minimized WebView can have a different "MainWindowHandle" in .NET
// (e.g. its renderer host). Pin the startup HWND and check ownership each time.
let launcherHwnd = "";
async function focusClient(page, minimize = false) {
  const { execFile } = require("node:child_process");
  const cmd = String.raw`
 $ErrorActionPreference="Stop"
 $app=Get-Process -Id ([int]$env:CLIENT_DESKTOP_PID)
 if($app.Path -ne $env:CLIENT_DESKTOP_EXE){throw "No owned client window"}
 Add-Type -TypeDefinition @"
 using System;
 using System.Runtime.InteropServices;
 public static class WindowProbe {
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hwnd, int mode);
 [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
 }
"@
 $handle=if($env:RMUC_STARTED_HWND){[IntPtr]::new([long]$env:RMUC_STARTED_HWND)}else{$app.MainWindowHandle}
 [uint32]$owner=0
 [void][WindowProbe]::GetWindowThreadProcessId($handle,[ref]$owner)
 if($owner -ne $app.Id -or $handle -eq [IntPtr]::Zero){throw "Not our GUI"}
 Write-Output ("HWND="+$handle+" Reported="+$app.MainWindowHandle)
 if ($env:RMUC_TEST_MINIMIZE -eq 'yes') {
  [void][WindowProbe]::ShowWindowAsync($handle,6)
 } elseif ($env:RMUC_TEST_MINIMIZE -ne 'query') {
  if([WindowProbe]::IsIconic($handle)){[void][WindowProbe]::ShowWindowAsync($handle,9)}
  if([WindowProbe]::GetForegroundWindow() -ne $handle){
    [void](New-Object -ComObject WScript.Shell).AppActivate($app.Id)
    [void][WindowProbe]::SetForegroundWindow($handle)
  }
 }
 Start-Sleep -Milliseconds 150
 Write-Output ("Foreground="+([WindowProbe]::GetForegroundWindow() -eq $handle)+" Minimized="+[WindowProbe]::IsIconic($handle))
 `;
  const { stdout } = await require("node:util").promisify(execFile)(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", cmd],
    {
      windowsHide: true,
      env: {
        ...process.env,
        RMUC_STARTED_HWND: launcherHwnd,
        RMUC_TEST_MINIMIZE: minimize === "query" ? "query" : minimize ? "yes" : "no",
      },
    }
  );
  launcherHwnd ||= stdout.match(/HWND=(\d+)/)?.[1] || "";
  assert(launcherHwnd);
  if (!minimize) await page.bringToFront();
  console.log(
    "WINDOW",
    stdout.trim(),
    await page.evaluate(async () => [
      document.hasFocus(),
      document.visibilityState,
      await window.__TAURI_INTERNALS__
        .invoke("plugin:window|is_focused", { label: "main" })
        .catch(String),
    ])
  );
}
async function desktop(fn) {
  assert(
    process.env.CLIENT_DESKTOP_PID && process.env.CLIENT_CDP_URL?.startsWith("http://127.0.0.1:"),
    "Use run-desktop.cjs"
  );
  const browser = await chromium.connectOverCDP(process.env.CLIENT_CDP_URL);
  const page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => p.url().includes("tauri.localhost"));
  const faults = [];
  let peer;
  const typed = async (name, value) =>
    page.getByLabel(name, { exact: true }).selectOption(String(value));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = async (name) => button(name).click();
  const close = () => click("关闭面板");
  const ready = async (locator) =>
    until(
      async () => (await locator.isVisible()) && (await locator.isEnabled()),
      "enabled " + locator
    );
  const snap = async (name) => page.screenshot({ path: ".tmp/" + name + ".png" });
  const connect = async (cfg = {}) => {
    assert(!peer, "Previous probe still open");
    const id = cfg.id || 3;
    const role = { 1: "hero", 3: "infantry1", 4: "infantry2", 6: "aerial", 7: "sentry" }[id % 100];
    peer = await createControlProbe(cfg);
    await click("设置");
    await typed("通信协议", "2027");
    await typed("数据来源", "rehearsal");
    await typed("己方颜色", id > 100 ? "blue" : "red");
    await typed("当前连接机器人", role);
    await page.getByLabel("Broker 端口", { exact: true }).fill(String(peer.port));
    await click("连接比赛演练");
    await page
      .locator(".live-status")
      .filter({ hasText: /MQTT 已连接.*收包 [1-9]/ })
      .waitFor();
    await until(() => peer.subscriptions.length >= 23, "all 23 subscriptions");
    assert.deepEqual(peer.clients, [String(id)]);
    assert.equal(new Set(peer.subscriptions.map((s) => s.topic)).size, 23);
    await close();
    await page.locator(".operator-station[data-competition=local]").waitFor();
    return peer;
  };
  const disconnect = async () => {
    await click("设置");
    await click("断开并返回演示");
    await page.locator(".operator-station[data-source=demo]").waitFor();
    await close();
    assert.deepEqual(peer.errors, []);
    await peer.close();
    peer = null;
  };
  const arm = async ({
    keyboard = false,
    vision = "external",
    shot,
    raw = true,
    scale = 1,
  } = {}) => {
    await click("控制接管");
    const confirm = page.getByLabel("已核对连接身份", { exact: true });
    await ready(confirm);
    const apply = button("确认接管演练");
    assert(await apply.isDisabled());
    await confirm.check();
    if (keyboard) {
      await page.getByRole("button", { name: /^指令与键鼠/ }).click();
      if (vision === "external") await click("独立画面");
      await click(raw ? "原始位移" : "系统位移");
      if (scale !== 1) {
        const slider = page.getByLabel("鼠标灵敏度", { exact: true });
        await slider.press("Home");
        for (let i = 0; i < Math.round((scale - 0.25) * 20); i++) await slider.press("ArrowRight");
        assert.equal(Number(await slider.inputValue()), scale);
      }
      assert(await apply.isDisabled(), "A second consent is required for keyboard");
      await page.getByLabel("已确认唯一键鼠来源", { exact: true }).check();
    }
    await ready(apply);
    if (shot) await snap(shot);
    if (process.env.WINDOW_TRACE) await focusClient(page, "query");
    await apply.click();
    if (process.env.WINDOW_TRACE) {
      await delay(120);
      console.log(
        "ARM",
        await page.evaluate(() => [
          document.hasFocus(),
          document.querySelector(".console-warn")?.innerText,
          document.querySelector(".source-badge")?.innerText,
          document.querySelector(".station-notice")?.innerText,
        ])
      );
      await focusClient(page, "query");
    }
    await page.locator(".pilot-arm.granted").waitFor();
    await page.locator("dialog[open]").waitFor({ state: "detached" });
  };
  try {
    page.setDefaultTimeout(6000);
    await page.bringToFront();
    page.on("pageerror", (e) => faults.push(e.message));
    await page.locator(".operator-station").waitFor();
    await focusClient(page);
    if (process.env.WINDOW_TRACE) {
      page.on("console", (m) => console.log("EV", m.text().slice(0, 150)));
      await page.evaluate(() => {
        for (const name of ["blur", "focus"])
          window.addEventListener(name, () => console.info(name));
      });
    }
    await fn({
      page,
      focusClient: (minimize) => focusClient(page, minimize),
      click,
      button,
      typed,
      close,
      ready,
      snap,
      arm,
      connect,
      disconnect,
    });
    assert.deepEqual(faults, []);
    if (peer) assert.deepEqual(peer.errors, []);
  } catch (e) {
    console.error("FAULTS", faults);
    console.error(
      "DOM",
      (
        await page
          .locator("body")
          .innerText()
          .catch(() => "?")
      ).slice(-1600)
    );
    if (peer)
      console.error(
        "PROBE",
        peer.clients,
        peer.subscriptions.length,
        peer.errors,
        peer.packets.length,
        peer.packets.slice(-2)
      );
    await snap("control-failure").catch(() => {});
    throw e;
  } finally {
    await peer?.close();
    await browser.close();
  }
}
module.exports = { desktop, until, delay, neutral, assert };
