// Run with run-desktop.cjs against an isolated, foreground WebView2 profile.
// Input follows the real F8 / Pointer Lock / IPC path. Only the independently
// decoded MQTT packets, never the HUD preview, count as successful delivery.
const { desktop, until, delay, neutral, assert } = require("./control-desktop.cjs");
const { createHash } = require("node:crypto");
const { createSocket } = require("node:dgram");
const { once } = require("node:events");
const { mkdir, mkdtemp, readFile, writeFile } = require("node:fs/promises");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { performance } = require("node:perf_hooks");

const round = (x) => Math.round(x * 1000) / 1000;
const digest = async (file) =>
  createHash("sha256")
    .update(await readFile(file))
    .digest("hex");
const limits = { inputTimeoutMs: 120, maxHz: 75, staleVideoMs: 350 };
const buttons = ["left", "right", "middle"];
// Independent oracle in wire bit order. The two physical variants exercise
// the same Shift / Ctrl bits, including on release.
const keys = [
  "w",
  "s",
  "a",
  "d",
  "ShiftLeft",
  "ControlLeft",
  "q",
  "e",
  "r",
  "f",
  "g",
  "z",
  "x",
  "c",
  "v",
  "b",
];
const motion = {
  ne: [32, 24, 0],
  sw: [-32, -24, 0],
  nw: [-32, 24, 0],
  se: [32, -24, 0],
  forward: [0, 0, 120],
  back: [0, 0, -120],
};
const driveRow = (key, modifier, button, a, b) => [
  "+" + key,
  "+" + modifier,
  "+" + button,
  a,
  "forward",
  b,
  "back",
  "-" + button,
  "-" + modifier,
  "-" + key,
];
const tap = (key) => ["+" + key, "-" + key];
const rows = [
  driveRow("w", "ShiftLeft", "left", "ne", "sw"),
  driveRow("a", "ControlRight", "right", "nw", "se"),
  driveRow("s", "ShiftRight", "middle", "sw", "ne"),
  driveRow("d", "ControlLeft", "left", "se", "nw"),
  keys.slice(6, 11).flatMap(tap),
  keys.slice(11).flatMap(tap),
];
// Deliberately keep a non-neutral command held across the stop. An idle
// heartbeat must never be mistaken for the final neutral packet.
const lastRow = ["+w", "+ShiftRight", "+left", "ne", "forward", "sw", "back"];

function stats(values) {
  assert(values.length && values.every(Number.isFinite), "Missing timing measurements");
  const ordered = [...values].sort((a, b) => a - b);
  const percentile = (p) => round(ordered[Math.ceil(ordered.length * p) - 1]);
  return {
    count: ordered.length,
    mean: round(ordered.reduce((a, b) => a + b, 0) / ordered.length),
    min: round(ordered[0]),
    p05: percentile(0.05),
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    p999: percentile(0.999),
    max: round(ordered.at(-1)),
  };
}

function nextInput(before, action) {
  if (action === "escape" || action === "videoLoss") {
    assert(before, "Stop must interrupt held controls");
    return { after: 0, kind: "release" };
  }
  if (Object.hasOwn(motion, action))
    return { after: before, kind: motion[action][2] ? "wheel" : "move", delta: motion[action] };
  const key = action.slice(1);
  const button = buttons.indexOf(key);
  const bit = button < 0 ? keys.indexOf(key.replace("Right", "Left")) : 16 + button;
  assert(bit >= 0 && ["+", "-"].includes(action[0]), "Unknown input " + action);
  const mask = 1 << bit;
  const after = action[0] === "+" ? before | mask : before & ~mask;
  assert.notEqual(after, before, "Repeated transition " + action);
  return { after, kind: button < 0 ? "key" : "button" };
}

function checkPacket(packet) {
  const { data, topic, qos, retain, dup, clientId } = packet;
  assert.equal(topic, "KeyboardMouseControl");
  assert.equal(clientId, "3");
  assert.equal(qos, 1);
  assert.equal(retain, false);
  assert.equal(dup, false);
  assert(Number.isFinite(packet.at));
  assert(
    Number.isInteger(data.keyboard_value) &&
      data.keyboard_value >= 0 &&
      data.keyboard_value <= 65535
  );
  for (const k of ["mouse_x", "mouse_y", "mouse_z"]) assert(Number.isInteger(data[k]), k);
  for (const k of ["left_button_down", "right_button_down", "mid_button_down"])
    assert.equal(typeof data[k], "boolean", k);
  return (
    data.keyboard_value |
    (data.left_button_down << 16) |
    (data.right_button_down << 17) |
    (data.mid_button_down << 18)
  );
}

// One action per window. Old held state can arrive in flight only until the
// transition. Every later sample must retain the new state, with each relative
// movement applied exactly once. All timestamps are on the probe's clock.
function checkWindow(packets, { index, action, at, before }, end = packets.length) {
  const { kind, after, delta } = nextInput(before, action);
  let received;
  for (let i = index; i < end; i++) {
    const packet = packets[i];
    const state = checkPacket(packet);
    const { mouse_x: x, mouse_y: y, mouse_z: z } = packet.data;
    assert(packet.at >= at, "Received before stimulus");
    if (x || y || z) {
      assert(delta && received === undefined, "Unexpected or replayed motion during " + action);
      assert.deepEqual([x, y, z], delta, "Relative movement during " + action);
      received = packet.at;
    }
    if (received === undefined && state === before) continue;
    assert.equal(state, after, "Incorrect or replayed held state during " + action);
    received ??= packet.at;
    if (kind === "release") assert.equal(i, end - 1, "Published after final neutral");
  }
  assert.notEqual(received, undefined, "No response to " + action);
  return { kind, after, ms: received - at };
}

function summarize(packets, responses) {
  const gaps = packets.slice(1).map((p, i) => p.at - packets[i].at);
  const elapsedMs = packets.at(-1).at - packets[0].at;
  const responseByKindMs = {};
  for (const kind of ["key", "button", "move", "wheel"]) {
    responseByKindMs[kind] = stats(responses.filter((x) => x.kind === kind).map((x) => x.ms));
  }
  return {
    frames: packets.length,
    elapsedMs: round(elapsedMs),
    hz: round((gaps.length * 1000) / elapsedMs),
    gapMs: stats(gaps),
    responseMs: stats(responses.map((x) => x.ms)),
    responseByKindMs,
  };
}

function checkSummary(summary, seconds) {
  const { frames, elapsedMs, hz, gapMs, responseMs } = summary;
  assert(elapsedMs >= seconds * 1000, "Short drive");
  // Allow one boundary sample: receipt times include local TCP and event-loop
  // scheduling. A short inter-arrival gap alone cannot prove a wire overrun.
  assert(frames - 1 <= Math.ceil((elapsedMs * limits.maxHz) / 1000), "Above 75 Hz");
  assert(hz >= 60 && gapMs.min >= 0 && gapMs.p99 <= 30, "Unstable keyboard pacing");
  assert(gapMs.max < limits.inputTimeoutMs, "Input stream interrupted");
  assert(
    responseMs.min >= 0 && responseMs.p95 <= 50 && responseMs.max < limits.inputTimeoutMs,
    "Slow input-to-peer response"
  );
}

function verifyDiagnostic(d, frames, stoppedByVideo) {
  assert.equal(d.source, "localhost-rehearsal");
  assert.equal(d.status, "connected");
  assert.equal(d.config.season, 2027);
  assert.equal(d.config.source, "simulator");
  assert.equal(d.reconnects, 0);
  assert.equal(d.malformed, 0);
  assert.equal(d.dropped, 0);
  assert.equal(d.topics.length, 23);
  const c = d.control;
  assert.equal(c.real, false);
  assert.equal(c.robot, 3);
  assert.equal(c.stage, 4);
  assert.equal(c.subscriptions, 23);
  assert.equal(c.commands, 0);
  assert.equal(c.driving, false);
  assert.equal(c.armed, !stoppedByVideo);
  assert.equal(c.frames, frames, "Published count disagrees with independent peer");
  assert.equal(c.inputAcked, frames, "Missing keyboard PUBACK");
  assert.equal(c.pendingInputs, 0);
  assert.equal(c.release, "归零帧已获代理确认");
  assert(c.longestGapMs > 0 && c.longestGapMs < limits.inputTimeoutMs, "Native send gap");
  assert.equal(d.video.source, "simulator");
  assert.equal(d.video.status, stoppedByVideo ? "stalled" : "playing");
}

// Both the packaged sender and the simulator selector in the desktop UI fix
// the endpoint. Refuse a busy port rather than injecting into another session.
async function checkVideoPort() {
  const socket = createSocket("udp4");
  try {
    socket.bind({ address: "127.0.0.1", port: 3334, exclusive: true });
    await once(socket, "listening");
  } finally {
    socket.close();
  }
}

async function startVideo(root, seconds) {
  const child = spawn(
    path.join(root, "runtime/node.exe"),
    [
      path.join(root, "simulator/video-sender.mjs"),
      "--fps",
      "60",
      "--loops",
      "10000",
      "--duration",
      String(seconds + 60),
    ],
    {
      cwd: root,
      windowsHide: true,
      env: { ...process.env, PATH: "", NODE_PATH: "", NODE_OPTIONS: "" },
      stdio: ["ignore", "inherit", "inherit"],
    }
  );
  await once(child, "spawn");
  const exit = once(child, "exit");
  const active = () => child.exitCode === null && child.signalCode === null;
  const kill = () => {
    if (active() && !child.killed) child.kill();
  };
  process.once("exit", kill);
  return {
    active,
    async stop() {
      kill();
      await exit;
      process.off("exit", kill);
    },
  };
}

// Browser-level download events are needed for WebView2. Read the file that
// the UI actually saved and match its own GUID, not a previous report on disk.
async function exportDiagnostic({ page, click, close }, directory) {
  await click("设置");
  await click("链路诊断");
  const settings = page.locator("dialog.settings");
  await settings
    .locator(".data-grid > div")
    .filter({ hasText: /^过期帧\d+$/ })
    .waitFor();
  const cdp = await page.context().browser().newBrowserCDPSession();
  let download;
  let state;
  try {
    await cdp.send("Browser.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: directory,
      eventsEnabled: true,
    });
    cdp.on("Browser.downloadWillBegin", (event) => {
      if (/^rmuc-diagnostics-\d{8}-\d{6}\.json$/.test(event.suggestedFilename)) download = event;
    });
    cdp.on("Browser.downloadProgress", (event) => {
      if (event.guid === download?.guid) state = event.state;
    });
    await settings.getByRole("button", { name: "导出诊断", exact: true }).click();
    await until(() => state === "completed" || state === "canceled", "diagnostic download");
    assert.equal(state, "completed");
    const file = path.join(directory, download.suggestedFilename);
    const data = JSON.parse(await readFile(file, "utf8"));
    await close();
    return {
      data,
      evidence: {
        file: path.relative(path.resolve(".tmp"), file).replaceAll("\\", "/"),
        sha256: await digest(file),
        at: data.at,
        source: data.source,
        received: data.received,
        reconnects: data.reconnects,
        control: data.control,
      },
    };
  } finally {
    await cdp.send("Browser.setDownloadBehavior", { behavior: "default" }).catch(() => {});
    await cdp.detach();
  }
}

async function begin(page, packets) {
  await page.locator(".pilot-start").filter({ hasText: "启动键鼠" }).waitFor();
  const pointer = await page.evaluate(() => ({
    x: Math.floor(innerWidth / 2),
    y: Math.floor(innerHeight / 2),
  }));
  await page.mouse.move(pointer.x, pointer.y);
  const first = packets.length;
  const start = performance.now();
  await page.keyboard.press("F8");
  await until(() => packets.length >= first + 3, "first packets after F8");
  await page.locator(".operator-station[data-driving]").waitFor();
  assert(await page.evaluate(() => !!document.pointerLockElement && document.hasFocus()));
  let before = 0;
  let pending;
  const responses = [];
  const settle = () => {
    if (!pending) {
      for (let i = first; i < packets.length; i++) {
        checkPacket(packets[i]);
        assert.deepEqual(packets[i].data, neutral, "F8 carried state into new drive");
      }
      return;
    }
    const response = checkWindow(packets, pending);
    before = response.after;
    if (response.kind !== "release") responses.push(response);
    return response.ms;
  };
  const issue = async (action, interrupt) => {
    settle();
    pending = { action, index: packets.length, at: performance.now(), before };
    if (interrupt) return interrupt();
    if (Object.hasOwn(motion, action)) {
      const [x, y, z] = motion[action];
      if (z) return page.mouse.wheel(0, -z);
      pointer.x += x;
      pointer.y -= y;
      return page.mouse.move(pointer.x, pointer.y);
    }
    const key = action.slice(1);
    const event = action[0] === "+" ? "down" : "up";
    if (buttons.includes(key)) return page.mouse[event]({ button: key });
    return page.keyboard[event](key);
  };
  return {
    first,
    responses,
    issue,
    startupMs: round(packets[first].at - start),
    async finish(byVideo, sender) {
      const count = packets.length;
      await issue(byVideo ? "videoLoss" : "escape", () =>
        byVideo ? sender.stop() : page.keyboard.press("Escape")
      );
      await until(
        () => packets.length > count && checkPacket(packets.at(-1)) === 0,
        "neutral release",
        1500
      );
      await page.waitForFunction(() => !document.pointerLockElement);
      if (byVideo) {
        await page.locator(".station-notice").filter({ hasText: "350 ms" }).waitFor();
        await page.locator(".pilot-arm:not(.granted)").waitFor();
      } else await page.locator(".pilot-arm.granted").waitFor();
      const stopped = packets.length;
      await delay(350);
      assert.equal(packets.length, stopped, "Keyboard still publishing");
      assert.deepEqual(packets.at(-1).data, neutral);
      const ms = round(settle());
      if (byVideo) {
        await page.keyboard.up("s");
        await page.mouse.up({ button: "middle" });
      } else {
        await page.keyboard.up("w");
        await page.keyboard.up("ShiftRight");
        await page.mouse.up({ button: "left" });
      }
      return { ms, stopped };
    },
  };
}

async function sample(page, peer, s, started, previous) {
  const { fps, mqtt, hz, driving, locked, hd } = await page.evaluate(() => {
    const footer = document.querySelector(".station-footer")?.textContent ?? "";
    const readout = document.querySelector(".pilot-live > span:nth-child(2)")?.textContent ?? "";
    return {
      fps: Number(footer.match(/(\d+)\s*FPS/)?.[1] ?? 0),
      mqtt: Number(footer.match(/(\d+)\s*包/)?.[1] ?? 0),
      hz: Number(readout.match(/([\d.]+)\s*Hz/)?.[1] ?? 0),
      driving: !!document.querySelector(".operator-station[data-driving][data-competition=local]"),
      locked: !!document.pointerLockElement && document.hasFocus(),
      hd: /1920\s*×\s*1080/.test(footer),
    };
  });
  assert(driving && locked && hd && fps > 0, "Drive or video interrupted at second " + s);
  assert.equal(peer.clients.length, 1);
  assert.deepEqual(peer.errors, []);
  const frames = peer.packets.length;
  assert(frames > previous, "No peer packets at second " + s);
  let gap = 0;
  for (let i = Math.max(1, previous); i < frames; i++)
    gap = Math.max(gap, peer.packets[i].at - peer.packets[i - 1].at);
  const line = {
    s,
    elapsedMs: round(performance.now() - started),
    frames,
    fps,
    mqtt,
    hz,
    maxGapMs: round(gap),
  };
  if (s === 1 || s % 15 === 0) console.log("DRIVE", JSON.stringify(line));
  return line;
}

function verifyVideo(report) {
  const { fps, stats: v, metrics: m } = report.video;
  assert.equal(v.width, 1920);
  assert.equal(v.height, 1080);
  assert(fps.mean > 48 && fps.p05 > 45 && fps.min > 0);
  assert(v.decoded > 50 * report.seconds && m.frames_completed > 50 * report.seconds);
  assert.equal(m.frames_expired, 0);
  assert.equal(m.receive_errors, 0);
  assert(Number.isFinite(v.p95DrawFrameAgeMs) && Number.isFinite(v.p99DrawFrameAgeMs));
  if (report.releaseTargets) {
    assert(fps.mean >= 58 && fps.p05 >= 55, "Expected sustained 1080p60");
    assert(
      v.p95DrawFrameAgeMs <= 16.7 && v.p99DrawFrameAgeMs <= 33.4,
      "Local reassembly-to-draw age exceeds release target"
    );
  }
}

async function exercise(ui, root, report) {
  const { page, click, close, connect, arm, disconnect } = ui;
  const { seconds, samples } = report;
  const downloads = await mkdtemp(path.resolve(".tmp", "driving-records-"));
  const peer = await connect({ id: 3, stage: 4 });
  const { packets } = peer;
  const playing = page.locator(".main-video.status-playing");
  const settings = page.locator("dialog.settings");
  let video;
  try {
    await click("设置");
    await click("视频图传");
    await settings.getByLabel("图传来源（与数据连接分开选择）").selectOption("simulator");
    await settings.getByText("UDP 127.0.0.1:3334 / HEVC", { exact: true }).waitFor();
    await checkVideoPort();
    await settings.getByRole("button", { name: "连接本地图传", exact: true }).click();
    await settings.getByRole("button", { name: "断开图传", exact: true }).waitFor();
    await close();
    video = await startVideo(root, seconds);
    await playing.waitFor();
    await page
      .locator(".station-footer")
      .filter({ hasText: /1920\s*×\s*1080.*[1-9]\d\s*FPS/ })
      .waitFor();
    const record = process.env.SOAK_FULL_RECORDING === "1";
    let recordingAt;
    if (record) {
      await click("设置");
      await click("视频图传");
      await click("开始录像");
      await page.locator(".station-footer .record-live").waitFor();
      recordingAt = performance.now();
      await close();
    }
    await arm({ keyboard: true, vision: "camera" });
    assert.equal(packets.length, 0, "Published before the manual F8 start");
    const drive = await begin(page, packets);
    report.startupMs = drive.startupMs;
    const started = performance.now();
    const waitFor = async (deadline) => delay(Math.max(0, started + deadline - performance.now()));
    for (let s = 0; s < seconds; s++) {
      const row = s === seconds - 1 ? lastRow : rows[s % rows.length];
      for (let i = 0; i < row.length; i++) {
        await waitFor(s * 1000 + i * 100);
        await drive.issue(row[i]);
      }
      await waitFor((s + 1) * 1000);
      samples.push(await sample(page, peer, s + 1, started, samples.at(-1)?.frames ?? 0));
      if (record)
        assert(await page.locator(".station-footer .record-live").isVisible(), "Recording stopped");
      assert(video.active(), "HEVC sender exited early");
    }
    const release = await drive.finish(false);
    report.escapeToNeutralMs = release.ms;
    report.summary = summarize(packets, drive.responses);
    const first = await exportDiagnostic(ui, downloads);
    report.diagnostic = first.evidence;
    const { stats: receiver, metrics } = first.data.video;
    report.video = { fps: stats(samples.map((s) => s.fps)), stats: receiver, metrics };
    console.log("SUMMARY", JSON.stringify(report.summary), "FPS", report.video.fps);
    assert.equal(packets.length, release.stopped);
    verifyDiagnostic(first.data, release.stopped, false);
    assert.equal(first.data.config.port, peer.port);
    assert(first.data.received > 60 * seconds);
    assert(release.ms < limits.inputTimeoutMs, "Late Escape release");
    checkSummary(report.summary, seconds);
    verifyVideo(report);
    if (record) {
      await click("设置");
      await click("视频图传");
      assert(
        await page.locator(".station-footer .record-live").isVisible(),
        "No recording at release"
      );
      await click("停止录像");
      const recordingMs = performance.now() - recordingAt;
      assert(recordingMs >= seconds * 1000);
      await settings.getByRole("button", { name: "导出录像" }).waitFor({ timeout: 30000 });
      report.recording = {
        elapsedMs: round(recordingMs),
        description: await page.locator(".video-record p").first().innerText(),
        continuous: true,
      };
      await close();
      console.log("REC", report.recording);
    }

    // Start a separate controlled interruption. The video clock is the
    // last frame drawn by the app. Killing the sender is a nearby observable
    // boundary, so explicitly allow decoder buffering and one output tick.
    // A native download may move focus out of the WebView and revoke the
    // old grant. End that grant explicitly if it survived. Recovery is a
    // separate, manually confirmed F8 trial on the same MQTT connection.
    report.armedAfterDownload = await page.locator(".pilot-arm.granted").isVisible();
    await ui.focusClient();
    if (await page.locator(".pilot-arm.granted").isVisible()) await page.keyboard.press("F10");
    await page.locator(".pilot-arm:not(.granted)").waitFor();
    await arm({ keyboard: true, vision: "camera" });
    assert.equal(packets.length, release.stopped, "Reauthorization replayed old input");
    const restart = await begin(page, packets);
    assert.equal(restart.first, release.stopped);
    await restart.issue("+s");
    await delay(100);
    await restart.issue("+middle");
    await delay(200);
    assert(video.active());
    const loss = await restart.finish(true, video);
    report.videoLoss = {
      startupMs: restart.startupMs,
      killToNeutralMs: loss.ms,
      frames: loss.stopped - restart.first,
      resumedOnRecovery: null,
    };
    assert(
      loss.ms >= limits.staleVideoMs - 70 && loss.ms <= limits.staleVideoMs + 220,
      "Unexpected camera stop latency " + loss.ms
    );
    await page.locator(".main-video.status-stalled").waitFor();
    const second = await exportDiagnostic(ui, downloads);
    report.videoLoss.diagnostic = second.evidence;
    verifyDiagnostic(second.data, loss.stopped, true);
    assert.equal(second.data.config.port, peer.port);
    video = await startVideo(root, 10);
    await playing.waitFor();
    await delay(550);
    report.videoLoss.resumedOnRecovery = packets.length !== loss.stopped;
    assert.equal(report.videoLoss.resumedOnRecovery, false, "Replayed on video recovery");
    await page.locator(".pilot-arm:not(.granted)").waitFor();
    assert(!(await page.evaluate(() => !!document.pointerLockElement)));
    await video.stop();
    await click("设置");
    await click("视频图传");
    await settings.getByRole("button", { name: "断开图传", exact: true }).click();
    await settings.getByRole("button", { name: "连接本地图传", exact: true }).waitFor();
    await close();
    await disconnect();
    assert.equal(packets.length, loss.stopped);
    assert.deepEqual(peer.clients, ["3"]);
    report.totalFrames = packets.length;
    report.totalInputAcked = second.data.control.inputAcked;
    console.log(
      "PASS keyboard QoS 1, Esc, exported PUBACKs, camera interruption and recovery",
      report.totalFrames,
      report.escapeToNeutralMs,
      report.videoLoss.killToNeutralMs
    );
  } finally {
    if (video) await video.stop();
  }
}

async function main() {
  const seconds = Number(process.env.SOAK_SECONDS ?? 420);
  assert(Number.isInteger(seconds) && seconds >= 15 && seconds <= 1800, "SOAK_SECONDS 15..1800");
  assert(
    process.env.CLIENT_DESKTOP_EXE &&
      /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.CLIENT_CDP_URL),
    "Run through run-desktop.cjs"
  );
  const root = path.resolve(process.env.RMUC_TRAINING || ".tmp/portable-training");
  const output = path.resolve(process.env.SOAK_REPORT || ".tmp/soak-driving.json");
  assert(path.extname(output).toLowerCase() === ".json", "SOAK_REPORT must be a JSON file");
  await mkdir(path.resolve(".tmp"), { recursive: true });
  await mkdir(path.dirname(output), { recursive: true });
  const report = {
    format: "rmuc-driving-soak/1",
    startedAt: new Date().toISOString(),
    seconds,
    releaseTargets: process.env.SOAK_RELEASE === "1",
    profile: "localhost-rehearsal",
    limits,
    method:
      "Playwright trusted input dispatch to loopback MQTT peer receipt, Node performance.now() in ms",
    samples: [],
    passed: false,
  };
  try {
    const kit = JSON.parse(await readFile(path.join(root, "distribution-manifest.json"), "utf8"));
    report.exeSha256 = await digest(process.env.CLIENT_DESKTOP_EXE);
    report.trainingNode = kit.nodeVersion;
    report.runtimeSha256 = await digest(path.join(root, "runtime/node.exe"));
    report.senderSha256 = await digest(path.join(root, "simulator/video-sender.mjs"));
    report.fixture = kit.videoFixture;
    assert.equal(
      await digest(path.join(root, "simulator/fixtures/default.hevc")),
      kit.videoFixture.sha256
    );
    report.scriptSha256 = {};
    for (const name of ["control-desktop.cjs", "control-probe.cjs", "soak-driving.cjs"])
      report.scriptSha256[name] = await digest(path.join(__dirname, name));
    await desktop((ui) => exercise(ui, root, report));
    report.passed = true;
  } catch (error) {
    report.error = error.message;
    throw error;
  } finally {
    report.endedAt = new Date().toISOString();
    await writeFile(output, JSON.stringify(report, null, 2) + "\n");
    console.log("REPORT", output);
  }
}

module.exports = {
  startVideo,
  checkVideoPort,
  rows,
  lastRow,
  checkWindow,
  summarize,
  checkSummary,
  verifyDiagnostic,
};
if (require.main === module)
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
