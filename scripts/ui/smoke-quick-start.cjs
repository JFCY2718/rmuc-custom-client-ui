// Real packaged quick-start E2E. Run only when the final Windows portable package exists.
// RMUC_PORTABLE may point to an extracted directory containing Chinese characters/spaces.
// Use --rehearsal for the manual-control pipeline, RMUC_TRAINING_ID for a named shortcut.
// Only --rehearsal grants control, after verifying this launcher's loopback peer
// and WebView. Input goes to that CDP page only, never to the global keyboard.
const { chromium } = require("playwright");
const { spawn, execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { access, readFile, mkdir, mkdtemp, rm } = require("node:fs/promises");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");
const net = require("node:net");
const dgram = require("node:dgram");
const path = require("node:path");
const assert = require("node:assert/strict");
const execute = promisify(execFile);
const project = path.resolve(__dirname, "../..");
const portable = path.resolve(
  process.env.RMUC_PORTABLE || path.join(project, "RMUC_CustomClient_2027-portable")
);
const executable = path.join(portable, "RMUC_CustomClient_2027.exe");
const systemRoot = process.env.SystemRoot || "C:\\Windows";
const cmd = path.join(systemRoot, "System32/cmd.exe");
const powershell = path.join(systemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");

async function until(check, description, timeout = 30000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await check()) return;
    await delay(200);
  }
  throw new Error("Timed out: " + description);
}
async function tcpAvailable(port) {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  const selected = server.address().port;
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve()))
  );
  return selected;
}
async function udpAvailable() {
  const socket = dgram.createSocket({ type: "udp4", reuseAddr: false });
  try {
    await new Promise((resolve, reject) => {
      socket.once("error", reject);
      socket.bind(3334, "127.0.0.1", resolve);
    });
  } finally {
    try {
      socket.close();
    } catch {
      /* No binding was acquired. */
    }
  }
}
const exited = (child) => !child || child.exitCode !== null || child.signalCode !== null;

// Static PowerShell only. Dynamic values travel through JSON environment variables.
// A PID alone is never authority to close/kill a process: birth time and executable
// must still match the descendant captured from our own live child handle.
const inventoryScript = String.raw`
$all=@(Get-CimInstance Win32_Process)
$roots=ConvertFrom-Json -InputObject $env:RMUC_OWNED_ROOTS
$selected=@{}
foreach($root in $roots){
 $p=$all|Where-Object {$_.ProcessId -eq [int]$root.pid}|Select-Object -First 1
 if($p -and (!$root.started -or $p.CreationDate.ToUniversalTime().Ticks.ToString() -eq $root.started)){$selected[[int]$p.ProcessId]=0}
}
do {
 $added=$false
 foreach($p in $all){if(!$selected.ContainsKey([int]$p.ProcessId) -and $selected.ContainsKey([int]$p.ParentProcessId)){$selected[[int]$p.ProcessId]=$selected[[int]$p.ParentProcessId]+1;$added=$true}}
}while($added)
$rows=@($all|Where-Object {$selected.ContainsKey([int]$_.ProcessId)}|ForEach-Object {
 [pscustomobject]@{pid=[int]$_.ProcessId;parent=[int]$_.ParentProcessId;started=$_.CreationDate.ToUniversalTime().Ticks.ToString();file=$_.ExecutablePath;command=$_.CommandLine;depth=$selected[[int]$_.ProcessId]}
})
ConvertTo-Json -InputObject $rows -Compress
`;
const windowScript = String.raw`
$item=ConvertFrom-Json -InputObject $env:RMUC_OWNED_WINDOW
$p=Get-CimInstance Win32_Process -Filter ('ProcessId='+[int]$item.pid)
if(!$p){exit 0}
if($p.CreationDate.ToUniversalTime().Ticks.ToString() -ne $item.started -or $p.ExecutablePath -ne $item.file){throw 'Owned window process identity changed; refusing to close'}
if(!(Get-Process -Id $p.ProcessId).CloseMainWindow()){throw 'Owned client has no closable main window'}
`;
const focusScript = String.raw`
$test=ConvertFrom-Json -InputObject $env:RMUC_REHEARSAL_WINDOW
$sockets=@(Get-CimInstance -Namespace root/StandardCimv2 -ClassName MSFT_NetTCPConnection -Filter 'State=2' | Where-Object {$_.LocalAddress -eq '127.0.0.1'})
function Get-LoopbackOwner([int]$port) {
 $listeners=@($sockets | Where-Object {$_.LocalPort -eq $port})
 if($listeners.Count -ne 1){throw "No unique loopback listener on $port"}
 return [int]$listeners[0].OwningProcess
}
# Validate live parent chains against the original tree, including the two
# socket owners. Never use a window title, process name or PID alone.
function Assert-OwnedChain([int]$processId, [int]$ancestor, [string]$image) {
 while($true){
  $item=$test.tree | Where-Object {$_.pid -eq $processId} | Select-Object -First 1
  if(!$item -or !$item.file){throw 'Process outside the quick-start tree'}
  $p=Get-CimInstance Win32_Process -Filter ('ProcessId='+$processId)
  if(!$p -or $p.CreationDate.ToUniversalTime().Ticks.ToString() -ne $item.started -or
     $p.ExecutablePath -ne $item.file -or $p.ParentProcessId -ne $item.parent){throw 'Quick-start process identity changed'}
  if($processId -eq $ancestor){return}
  if($p.Name -ne $image){throw 'Unexpected quick-start child image'}
  $processId=[int]$item.parent
 }
}
$peer=Get-LoopbackOwner 3333
if($peer -ne (Get-LoopbackOwner 18080) -or $peer -eq $test.runner){throw 'Unexpected local broker/control panel'}
Assert-OwnedChain $peer $test.runner 'node.exe'
Assert-OwnedChain $test.runner $test.root 'node.exe'
$browser=Get-LoopbackOwner $test.port
if($browser -eq $test.client){throw 'Missing WebView child'}
Assert-OwnedChain $browser $test.client 'msedgewebview2.exe'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class RehearsalWindow {
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hwnd, int mode);
 [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
}
"@
$app=Get-Process -Id $test.client
$handle=$app.MainWindowHandle
Assert-OwnedChain $test.client $test.runner 'RMUC_CustomClient_2027.exe'
[uint32]$owner=0
[void][RehearsalWindow]::GetWindowThreadProcessId($handle,[ref]$owner)
if($handle -eq [IntPtr]::Zero -or $owner -ne $app.Id){throw 'Unexpected window owner'}
if([RehearsalWindow]::IsIconic($handle)){[void][RehearsalWindow]::ShowWindowAsync($handle,9)}
if([RehearsalWindow]::GetForegroundWindow() -ne $handle){
 [void](New-Object -ComObject WScript.Shell).AppActivate($app.Id)
 [void][RehearsalWindow]::SetForegroundWindow($handle)
}
Start-Sleep -Milliseconds 150
if($app.HasExited -or [RehearsalWindow]::GetForegroundWindow() -ne $handle -or [RehearsalWindow]::IsIconic($handle)){throw 'Owned rehearsal window is not foreground'}
`;
const cleanupScript = String.raw`
$items=ConvertFrom-Json -InputObject $env:RMUC_OWNED_CLEANUP
foreach($item in ($items|Sort-Object depth -Descending)){
 $p=Get-CimInstance Win32_Process -Filter ('ProcessId='+[int]$item.pid)
 if($p -and $p.CreationDate.ToUniversalTime().Ticks.ToString() -eq $item.started -and $p.ExecutablePath -eq $item.file){Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue}
}
`;
async function ps(script, extra) {
  return (
    await execute(
      powershell,
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false);$ErrorActionPreference='Stop';\n" +
          script,
      ],
      {
        windowsHide: true,
        env: { ...process.env, ...extra },
        timeout: 15000,
        maxBuffer: 4 * 1024 * 1024,
      }
    )
  ).stdout.trim();
}

async function focusRehearsal(page, launcher, tree, client, cdpPort) {
  assert(!exited(launcher), "The packaged rehearsal launcher has exited");
  const runner = tree.find((row) => row.pid === client.parent);
  assert.equal(runner?.parent, launcher.pid);
  assert.match(runner.command, /start-training\.mjs"?\s+--rehearsal(?:\s|$)/);
  assert.match(client.command.trimEnd(), / --local-rehearsal(?:=\d+)?$/);
  assert.equal(new URL(page.url()).hostname, "tauri.localhost");
  await ps(focusScript, {
    RMUC_REHEARSAL_WINDOW: JSON.stringify({
      root: launcher.pid,
      runner: runner.pid,
      client: client.pid,
      port: cdpPort,
      tree: tree.map(({ pid, parent, started, file }) => ({ pid, parent, started, file })),
    }),
  });
  assert(!exited(launcher), "Lost rehearsal launcher during window check");
  await page.bringToFront();
  await page.waitForFunction(() => document.hasFocus() && document.visibilityState === "visible");
}

const stateURL = "http://127.0.0.1:18080/api/state";
async function readPeer({ team, id }) {
  const response = await fetch(stateURL, { redirect: "error", signal: AbortSignal.timeout(3000) });
  assert.equal(response.status, 200);
  const control = await response.json();
  assert.deepEqual(
    [control.season, control.team, control.robotId, control.mqttPort],
    ["2027", team, id, 3333]
  );
  return control.overview;
}

async function checkDriving(page, station, peer, id) {
  const input = async () => {
    const { keyboard, uplinks, commands } = await peer();
    assert.equal(keyboard.invalid, 0, "Malformed or replayed keyboard frame");
    assert.equal(keyboard.interruptions, 0, "Input stopped without neutral release");
    assert.equal(uplinks, keyboard.frames);
    if (uplinks) {
      assert.equal(commands.length, 1);
      assert.equal(commands[0].topic, "KeyboardMouseControl");
      assert.equal(commands[0].count, keyboard.frames);
    }
    return keyboard;
  };
  const receiving = async (neutral, after = 0) => {
    let sample;
    await until(
      async () => {
        sample = await input();
        return (
          sample.state === "receiving" && sample.neutral === neutral && sample.frames >= after + 3
        );
      },
      neutral ? "neutral heartbeat" : "active input on loopback broker",
      3000
    );
    return sample.frames;
  };
  await station.locator(".pilot-start").filter({ hasText: "启动键鼠" }).waitFor();
  assert.equal((await input()).state, "waiting", "Arming alone sent input");
  await page.keyboard.press("F8");
  await station
    .locator(".pilot-live")
    .getByText("演练 · " + id, { exact: true })
    .waitFor();
  assert.equal(await station.getAttribute("data-driving"), "true");
  assert(await page.evaluate(() => !!document.pointerLockElement), "Missing pointer lock");
  const baseline = await receiving(true);
  // The peer deliberately keeps no key codes. Exercise each device alone,
  // bracketed by neutral samples, then leave both held across Esc.
  const w = station.locator(".held-controls kbd").filter({ hasText: /^W$/ });
  const left = station.locator(".held-buttons kbd.pressed").filter({ hasText: /^左$/ });
  await page.keyboard.down("w");
  await w.waitFor();
  const key = await receiving(false, baseline);
  await page.keyboard.up("w");
  await w.waitFor({ state: "detached" });
  const released = await receiving(true, key);
  await page.mouse.down({ button: "left" });
  await left.waitFor();
  const mouse = await receiving(false, released);
  await page.keyboard.down("w");
  await w.waitFor();
  const both = await receiving(false, mouse);
  await delay(1050);
  const held = await input();
  assert.equal(held.state, "receiving");
  assert.equal(held.neutral, false);
  assert(held.frames >= both + 50 && held.hz >= 50, "No sustained keyboard stream");
  assert(await w.isVisible());
  assert(await left.isVisible());
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.pointerLockElement);
  await station.locator(".pilot-arm.granted").waitFor();
  assert.equal(await station.getAttribute("data-driving"), null);
  let stopped;
  await until(
    async () => {
      stopped = await input();
      return stopped.state === "stopped" && stopped.neutral === true && stopped.stale;
    },
    "Esc released every key and axis on the peer",
    3000
  );
  assert(stopped.frames > held.frames, "Missing final release frame");
  await page.keyboard.up("w");
  await page.mouse.up({ button: "left" });
  await delay(1050);
  const quiet = await input();
  assert.equal(quiet.hz, 0);
  assert.equal(quiet.frames, stopped.frames, "Input continued after Esc");
  await station.locator(".pilot-arm.granted").click();
  const panel = page.locator('.match-console[data-real="false"]');
  await panel.getByText(/终端图传 ·/).waitFor();
  await panel
    .getByRole("status")
    .filter({ hasText: "归零帧已获代理确认" })
    .filter({ hasText: "键鼠累计确认 " + quiet.frames + " / " + quiet.frames + " · 当前待确认 0" })
    .waitFor();
  await page.getByRole("button", { name: "关闭面板", exact: true }).click();
  console.log(
    "Rehearsal",
    id,
    "terminal video, W + LMB,",
    held.hz,
    "Hz,",
    quiet.frames,
    "frames, neutral and all ACKed"
  );
  return quiet.frames;
}

async function checkSentry(page, station, peer, id) {
  assert.equal(await station.locator(".pilot-start").count(), 0);
  await page.keyboard.press("F8");
  await page
    .locator('.match-console[data-real="false"] .auth-details')
    .getByText("仅比赛指令")
    .waitFor();
  assert.equal(await page.evaluate(() => !!document.pointerLockElement), false);
  await page.getByRole("button", { name: "关闭面板", exact: true }).click();
  await station.locator(".command-trigger").click();
  const drawer = page.locator('.command-layout[data-competition="local"]');
  await drawer
    .locator(".drawer-nav")
    .getByRole("button", { name: "哨兵控制", exact: true })
    .click();
  await drawer.getByLabel("哨兵指令", { exact: true }).selectOption("8");
  await drawer.getByRole("button", { name: "核对指令", exact: true }).click();
  const review = drawer.locator(".competition-review");
  const send = review.getByRole("button", { name: "确认发送至本机", exact: true });
  await review.waitFor();
  assert(await send.isDisabled(), "The sentry confirmation guard was skipped");
  await review.getByText(/127\.0\.0\.1:3333/).waitFor();
  await review.getByText(/SentryCtrlCommand/).waitFor();
  await review.getByText(/防御姿态/).waitFor();
  const before = await peer();
  assert.equal(before.uplinks, 0);
  assert.equal(before.sentryPosture, 3);
  await send.click();
  await review.waitFor({ state: "detached" });
  await drawer.locator(".match-receipt").getByText("代理已确认").waitFor();
  await drawer
    .getByRole("log")
    .getByText(/哨兵 #8 哨兵执行成功/)
    .waitFor();
  const after = await peer();
  assert.equal(after.uplinks, 1);
  assert.equal(after.commands.length, 1);
  assert.equal(after.commands[0].topic, "SentryCtrlCommand");
  assert.equal(after.commands[0].count, 1);
  assert.equal(after.sentryPosture, 2, "Peer did not switch to defense");
  assert.equal(after.sentryPowered, false);
  await page.getByRole("button", { name: "关闭面板", exact: true }).click();
  console.log("Rehearsal", id, "commands only, SentryCtrlCommand #8, PUBACK and defense confirmed");
  return 1;
}

async function checkDisplayedIdentity(panel, side, id) {
  // The title and consent sentence both identify the destination. A mismatch
  // between these two displays is a failure even when the header is correct.
  const identity = side + " " + id + " 号";
  for (const area of [".console-target", ".confirm-mission"]) {
    await panel.locator(area).getByText(identity, { exact: true }).waitFor();
  }
}

async function checkRehearsal(page, profile, launcher) {
  const { id, side, number } = profile;
  const sentry = number === "7";
  const station = page.locator('.operator-station[data-source="live"][data-competition="local"]');
  const peer = async () => {
    assert(!exited(launcher), "Lost the owned rehearsal launcher");
    const snapshot = await readPeer(profile);
    assert.equal(snapshot.clients, 1, "Rehearsal broker must serve only this client");
    if (sentry) {
      assert.equal(snapshot.keyboard.state, "waiting");
      assert.equal(snapshot.keyboard.frames, 0);
      assert.equal(snapshot.keyboard.invalid, 0);
    }
    return snapshot;
  };
  await station.locator(".pilot-arm:not(.granted)").click();
  const panel = page.locator('.match-console[data-real="false"]');
  await panel.getByText("本机比赛演练 · 127.0.0.1:3333", { exact: true }).waitFor();
  await checkDisplayedIdentity(panel, side, id);
  await panel.getByText("23 / 23", { exact: true }).waitFor();
  const apply = panel.getByRole("button", { name: "确认接管演练", exact: true });
  const keyboard = panel.getByRole("button", { name: /指令与键鼠/ });
  assert.equal(await keyboard.isDisabled(), sentry);
  assert(await apply.isDisabled());
  await panel.getByLabel("已核对连接身份", { exact: true }).check();
  if (sentry) {
    await panel.getByRole("button", { name: /仅比赛指令/ }).click();
    assert.equal(await keyboard.getAttribute("aria-pressed"), "false");
  } else {
    await keyboard.click();
    const camera = panel.getByRole("button", { name: "终端图传", exact: true });
    await camera.click();
    assert.equal(await camera.getAttribute("aria-pressed"), "true");
    await panel.getByText(/已接收同源画面/).waitFor();
    assert(await apply.isDisabled());
    await panel.getByLabel("已确认唯一键鼠来源", { exact: true }).check();
  }
  assert.equal((await peer()).uplinks, 0);
  try {
    await apply.click();
    await station.locator(".pilot-arm.granted").waitFor();
    await page.locator("dialog[open]").waitFor({ state: "detached" });
    assert.equal((await peer()).uplinks, 0, "Manual consent alone sent data");
    const expected = await (sentry ? checkSentry : checkDriving)(page, station, peer, id);
    await station.locator(".pilot-arm.granted").waitFor();
    await page.keyboard.press("F10");
    await station.locator(".pilot-arm:not(.granted)").waitFor();
    assert.equal(await station.locator(".pilot-start").count(), 0);
    assert.equal(await station.getAttribute("data-driving"), null);
    await delay(350);
    assert.equal((await peer()).uplinks, expected, "Unexpected traffic after F10");
  } catch (error) {
    if (!page.isClosed() && !exited(launcher) && (await station.isVisible().catch(() => false))) {
      await page.keyboard.press("F10").catch(() => {});
      if (!sentry) {
        await page.keyboard.up("w").catch(() => {});
        await page.mouse.up({ button: "left" }).catch(() => {});
      }
    }
    throw error;
  }
}

(async () => {
  assert.equal(process.platform, "win32", "This smoke test requires Windows");
  const args = process.argv.slice(2);
  assert(
    args.length === 0 || (args.length === 1 && args[0] === "--rehearsal"),
    "Expected only the optional --rehearsal flag"
  );
  const rehearsal = args.length === 1;
  const capturePrefix = rehearsal ? "quick-start-rehearsal" : "quick-start";
  const { trainingIdentities, parseTrainingArgs } = await import("../release/start-training.mjs");
  const selected = process.env.RMUC_TRAINING_ID;
  const profileChoice = trainingIdentities.find((p) => String(p.id) === (selected ?? "3"));
  assert(profileChoice, "Unknown training identity");
  const { id, team, number, filename, side } = profileChoice;
  const role = { 1: "hero", 3: "infantry1", 4: "infantry2", 6: "aerial", 7: "sentry" }[number];
  const folder = rehearsal ? "自选机体比赛演练" : "自选机体联调";
  const shortcut = rehearsal ? "一键比赛演练.cmd" : "一键联调.cmd";
  const commandFile = selected ? path.join(folder, filename) : shortcut;
  const mode = rehearsal ? "--local-rehearsal" : "--local-training";
  const expectedFlag = id === 3 ? mode : mode + "=" + id;
  // Check every packaged prerequisite BEFORE creating profiles, binding ports, or launching.
  for (const file of [
    executable,
    path.join(portable, shortcut),
    ...trainingIdentities.map((p) => path.join(portable, folder, p.filename)),
    path.join(portable, "打开控制页.url"),
    path.join(portable, "training/color-bars.cmd"),
    path.join(portable, "start-training.mjs"),
    path.join(portable, "training/runtime/node.exe"),
    path.join(portable, "training/training.mjs"),
    path.join(portable, "training/simulator/video-sender.mjs"),
    path.join(portable, "training/simulator/fixtures/default.hevc"),
    path.join(portable, "manifest.json"),
  ])
    await access(file).catch(() => {
      throw new Error(
        "Final portable package is not ready; no launch or port probe performed: " + file
      );
    });
  await access(cmd);
  await access(powershell);
  const manifest = JSON.parse(await readFile(path.join(portable, "manifest.json"), "utf8"));
  assert.equal(
    manifest.format,
    "rmuc-terminal/1",
    "Final package manifest is missing or invalid; no ports were probed"
  );
  assert.equal(manifest.executable, "RMUC_CustomClient_2027.exe");
  // Catch swapped shortcuts even when only the default identity gets the full
  // desktop pass. No shell is needed to check the ten fixed command lines.
  for (const identity of trainingIdentities) {
    const source = await readFile(path.join(portable, folder, identity.filename), "ascii");
    const invocation = source.split(/\r?\n/).filter((line) => line.includes("start-training.mjs"));
    const prefix = '".\\training\\runtime\\node.exe" ".\\start-training.mjs" ';
    assert.equal(invocation.length, 1, identity.filename + " must invoke only one launcher");
    assert(invocation[0].startsWith(prefix), identity.filename + " must use the offline runtime");
    assert.deepEqual(parseTrainingArgs(invocation[0].slice(prefix.length).split(/\s+/)), {
      id: identity.id,
      rehearsal,
    });
  }
  assert.equal(
    await readFile(path.join(portable, "打开控制页.url"), "ascii"),
    "[InternetShortcut]\r\nURL=http://127.0.0.1:18080/\r\n"
  );
  await tcpAvailable(3333);
  await tcpAvailable(18080);
  await udpAvailable();
  const { unusedPort } = await import("../test/loopback.mjs");
  const cdpPort = await unusedPort(),
    base = "http://127.0.0.1:" + cdpPort;
  await mkdir(path.join(project, ".tmp"), { recursive: true });
  const profile = await mkdtemp(path.join(project, ".tmp", "quick-start 空格-"));
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !/^path$/i.test(key) && !/^node_(options|path)$/i.test(key)
    )
  );
  Object.assign(env, {
    PATH: "",
    WEBVIEW2_USER_DATA_FOLDER: profile,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${cdpPort} --remote-debugging-address=127.0.0.1 --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows`,
  });
  const owned = new Map(),
    children = [];
  const pageErrors = [];
  let browser,
    page,
    seed,
    launcher,
    output = "",
    completed = false;
  const remember = (rows) => {
    for (const item of rows) if (item.file && item.started) owned.set(item.pid, item);
    return rows;
  };
  const inventory = async (roots) =>
    remember(
      JSON.parse((await ps(inventoryScript, { RMUC_OWNED_ROOTS: JSON.stringify(roots) })) || "[]")
    );
  const current = () =>
    inventory([...owned.values()].map(({ pid, started }) => ({ pid, started })));
  const capture = async (child) => {
    assert(!exited(child), "Owned process exited before ownership was captured: " + output);
    const rows = await inventory([{ pid: child.pid }]);
    assert(
      rows.some((row) => row.pid === child.pid),
      "Could not establish ownership of spawned process"
    );
    return rows;
  };
  const closeWindow = (record) => ps(windowScript, { RMUC_OWNED_WINDOW: JSON.stringify(record) });
  const attach = async (child) => {
    await until(async () => {
      if (exited(child))
        throw new Error("Owned launcher exited before WebView2 was ready: " + output);
      try {
        const targets = await (
          await fetch(base + "/json/list", { redirect: "error", signal: AbortSignal.timeout(1000) })
        ).json();
        return targets.some(
          (target) => target.type === "page" && target.url.includes("tauri.localhost")
        );
      } catch {
        return false;
      }
    }, "isolated WebView2 CDP");
    await capture(child);
    browser = await chromium.connectOverCDP(base);
    page = browser
      .contexts()
      .flatMap((context) => context.pages())
      .find((target) => target.url().includes("tauri.localhost"));
    assert(page, "Owned WebView2 has no Tauri page");
    page.setDefaultTimeout(15000);
    page.on("pageerror", (error) => pageErrors.push(error.message));
    return page;
  };
  const seedConfig = JSON.stringify({
    season: 2026,
    source: "simulator",
    port: 1883,
    team: "blue",
    robot: "hero",
    mapWidth: 30,
    mapHeight: 16,
  });
  try {
    // Seed only this temporary WebView profile, through a normal OFFLINE launch.
    // No user profile or real network preferences are touched.
    seed = spawn(executable, [], { cwd: portable, windowsHide: true, stdio: "ignore", env });
    children.push(seed);
    await once(seed, "spawn");
    await capture(seed);
    await attach(seed);
    await page.getByRole("button", { name: "设置", exact: true }).waitFor();
    await page.evaluate((config) => {
      localStorage.setItem("rmuc-simulator-config", config);
      localStorage.setItem("rmuc-quick-start-sentinel", "preserve-this-isolated-profile");
    }, seedConfig);
    await closeWindow(owned.get(seed.pid));
    await until(() => Promise.resolve(exited(seed)), "seed window exit");
    await browser.close().catch(() => {});
    browser = undefined;
    page = undefined;
    await until(async () => (await current()).length === 0, "seed WebView process cleanup");
    await tcpAvailable(cdpPort);

    // Fixed command token + cwd avoids interpolating/escaping a dynamic Windows
    // path into cmd.exe source. The actual packaged .cmd resolves its own runtime.
    launcher = spawn(cmd, ["/d", "/c", commandFile], {
      cwd: portable,
      windowsHide: true,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      env,
    });
    children.push(launcher);
    launcher.stdout.on("data", (chunk) => {
      output = (output + chunk.toString()).slice(-65536);
    });
    launcher.stderr.on("data", (chunk) => {
      output = (output + chunk.toString()).slice(-65536);
    });
    await once(launcher, "spawn");
    await capture(launcher);
    await attach(launcher);
    const tree = await current();
    const client = tree.find(
      (record) =>
        path.resolve(record.file).toLowerCase() === executable.toLowerCase() &&
        (record.command || "").trimEnd().endsWith(" " + expectedFlag)
    );
    assert(client, "Actual .cmd did not launch its owned Tauri exe with " + expectedFlag);
    const nodeFiles = tree.filter(
      (record) => path.basename(record.file).toLowerCase() === "node.exe"
    );
    assert(nodeFiles.length >= 2, "Quick start did not launch the bundled training workers");
    assert(
      nodeFiles.every(
        (record) =>
          path.resolve(record.file).toLowerCase() ===
          path.join(portable, "training/runtime/node.exe").toLowerCase()
      ),
      "A worker used external Node despite the empty PATH"
    );
    // Wait for the one-shot launch to commit before opening a modal, which
    // intentionally suppresses late requests while the user is configuring.
    const station = page.locator('.operator-station[data-source="live"]');
    await station.waitFor({ timeout: 30000 });
    assert.equal(await station.getAttribute("data-competition"), rehearsal ? "local" : null);
    assert.equal(await station.getAttribute("data-driving"), null);
    const telemetry = page.getByRole("region", { name: "所选机器人遥测" });
    await page.getByRole("button", { name: "设置", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "客户端设置" });
    await dialog.getByRole("button", { name: "数据连接", exact: true }).click();
    const connection = dialog.getByRole("region", { name: "数据连接" });
    await connection
      .getByRole("status")
      .filter({ hasText: /MQTT 已连接.*收包 [1-9]/ })
      .waitFor({ timeout: 30000 });
    for (const [name, value] of [
      ["通信协议", "2027"],
      ["数据来源", rehearsal ? "rehearsal" : "simulator"],
      ["己方颜色", team],
      ["当前连接机器人", role],
      ["Broker 端口", "3333"],
    ])
      assert.equal(
        await connection.getByLabel(name, { exact: true }).inputValue(),
        value,
        name + " must ignore saved preferences during this explicit drill"
      );
    assert.equal(
      await connection.getByLabel("MQTT 地址", { exact: true }).inputValue(),
      "127.0.0.1"
    );
    await dialog.getByRole("button", { name: "关闭面板" }).click();
    const overview = await readPeer(profileChoice);
    if (rehearsal) {
      assert.equal(overview.uplinks, 0, "Startup must not transmit any command or input");
      await station.getByRole("button", { name: "控制接管", exact: true }).click();
      const panel = page.getByRole("dialog", { name: "控制接管" });
      await panel.locator('.match-console[data-real="false"]').waitFor();
      await panel.getByText("本机比赛演练 · 127.0.0.1:3333", { exact: true }).waitFor();
      await checkDisplayedIdentity(panel, side, id);
      await panel.getByText("仅接收", { exact: true }).waitFor();
      await panel.getByText("23 / 23", { exact: true }).waitFor();
      const identity = panel.getByRole("checkbox", { name: "已核对连接身份" });
      await until(() => identity.isEnabled(), "fresh robot and game telemetry");
      assert.equal(await identity.isChecked(), false);
      assert.equal(await panel.getByRole("button", { name: "确认接管演练" }).isEnabled(), false);
      assert.equal(
        await panel.getByRole("button", { name: /指令与键鼠/ }).isEnabled(),
        number !== "7"
      );
      await panel.getByRole("button", { name: "关闭面板" }).click();
    }
    const response = await fetch(stateURL, {
      method: "POST",
      redirect: "error",
      headers: { Origin: "http://127.0.0.1:18080", "Content-Type": "application/json" },
      body: JSON.stringify({ health: 137, heat: 23, economy: 765 }),
      signal: AbortSignal.timeout(3000),
    });
    assert.equal(response.status, 200, await response.text());
    if (role !== "aerial") await telemetry.filter({ hasText: /137/ }).waitFor();
    await telemetry.filter({ hasText: /765/ }).waitFor();
    if (!["aerial", "hero"].includes(role)) await telemetry.filter({ hasText: /23/ }).waitFor();
    if (role === "aerial")
      await page.locator(".pilot-badge").filter({ hasText: "空中系统" }).waitFor();
    await page.waitForFunction(
      () => {
        const canvas = document.querySelector('canvas[aria-label="HEVC 实时画面"]');
        if (
          !canvas ||
          canvas.width !== 1920 ||
          canvas.height !== 1080 ||
          !canvas.classList.contains("visible")
        )
          return false;
        const context = canvas.getContext("2d"),
          colors = new Set();
        if (!context) return false;
        for (let x = 1; x < 8; x++) {
          const pixel = context.getImageData(
            Math.floor((canvas.width * x) / 8),
            Math.floor(canvas.height / 2),
            1,
            1
          ).data;
          colors.add([...pixel].join(","));
        }
        return colors.size >= 3;
      },
      undefined,
      { timeout: 45000 }
    );
    await page
      .getByRole("button", { name: /1920\s*×\s*1080.*[1-9]\d*\s*FPS/ })
      .waitFor({ timeout: 20000 });
    if (role === "aerial") {
      await page.locator(".air-sentry").filter({ hasText: "400" }).waitFor();
      assert.equal(await page.locator(".hud-heat,.hud-ammo,.hud-life,.hud-energy").count(), 0);
      assert.deepEqual(await page.locator(".air-overview .strength strong").allTextContents(), [
        "4",
        "4",
      ]);
    }
    if (role === "hero")
      await page.locator(".hud-module").filter({ hasText: "未获安装权限" }).waitFor();
    const saved = await page.evaluate(() => ({
      config: localStorage.getItem("rmuc-simulator-config"),
      sentinel: localStorage.getItem("rmuc-quick-start-sentinel"),
    }));
    assert.deepEqual(
      saved,
      { config: seedConfig, sentinel: "preserve-this-isolated-profile" },
      "Explicit training launch overwrote persistent preferences"
    );
    await page.locator(".station-notice").waitFor({ state: "hidden", timeout: 10000 });
    if (rehearsal) {
      const latest = await readPeer(profileChoice);
      assert.equal(latest.uplinks, 0, "Passive rehearsal sent an unexpected uplink");
      assert.deepEqual(latest.commands, []);
      assert.equal(await station.getAttribute("data-driving"), null);
      assert.equal(await station.locator(".pilot-arm.granted").count(), 0);
    }
    await page.screenshot({
      path: path.join(project, ".tmp", capturePrefix + "-" + (selected ? id : "desktop") + ".png"),
    });
    if (rehearsal) {
      await focusRehearsal(page, launcher, tree, client, cdpPort);
      await checkRehearsal(page, profileChoice, launcher);
    }
    await current();
    await closeWindow(client);
    await until(
      () => Promise.resolve(exited(launcher)),
      "launcher exit after closing its Tauri window",
      20000
    );
    assert.equal(launcher.exitCode, 0, "One-click launcher returned failure: " + output);
    await browser.close().catch(() => {});
    browser = undefined;
    page = undefined;
    await until(
      async () => (await current()).length === 0,
      "all owned launcher/client/worker/WebView processes to exit",
      30000
    );
    await tcpAvailable(3333);
    await tcpAvailable(18080);
    await udpAvailable();
    await tcpAvailable(cdpPort);
    assert.deepEqual(pageErrors, []);
    completed = true;
    console.log(
      "PASS packaged " +
        commandFile +
        " empty PATH, bundled Node, isolated profile, " +
        expectedFlag +
        ", loopback " +
        team +
        "-" +
        number +
        " MQTT, live 1080p HEVC, control changes, preserved settings, " +
        (rehearsal ? "23 subscriptions, no automatic takeover or uplinks, " : "") +
        "window-close cleanup and released ports."
    );
  } catch (error) {
    console.error("OWNED QUICK-START OUTPUT", output, error.message);
    await page
      ?.screenshot({ path: path.join(project, ".tmp", capturePrefix + "-failure.png") })
      .catch(() => {});
    throw error;
  } finally {
    if (!completed) {
      for (const child of children) if (!exited(child)) await capture(child).catch(() => {});
      for (const record of [...owned.values()].filter(
        (record) => path.resolve(record.file).toLowerCase() === executable.toLowerCase()
      ))
        await closeWindow(record).catch(() => {});
      await browser?.close().catch(() => {});
      await until(async () => (await current()).length === 0, "graceful owned cleanup", 6000).catch(
        async () => {
          const remaining = await current();
          if (remaining.length)
            await ps(cleanupScript, { RMUC_OWNED_CLEANUP: JSON.stringify(remaining) });
        }
      );
    }
    const remaining = await current();
    // This is the only recursive deletion: the verified, newly created test profile.
    if (
      !remaining.length &&
      path.dirname(profile) === path.join(project, ".tmp") &&
      /^quick-start 空格-[a-zA-Z0-9]{6}$/.test(path.basename(profile))
    )
      await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }).catch(
        (error) => console.warn("Owned profile still in use:", error.code)
      );
    else if (remaining.length)
      throw new Error(
        "Owned processes remain; profile preserved for inspection: " +
          remaining.map((record) => record.pid).join(",")
      );
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
