const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { writeFile, mkdir, readFile } = require("node:fs/promises");
const { createHash } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");
const { downloadMatch, validateMatch } = require("./soak-archive.cjs");

(async () => {
  const seconds = Number(process.env.SOAK_SECONDS || 420);
  const fullRecording = process.env.SOAK_FULL_RECORDING === "1";
  if (fullRecording && seconds > 540)
    throw new Error("Whole-match recording supports 30..540 seconds");
  if (!Number.isInteger(seconds) || seconds < 30 || seconds > 1800)
    throw new Error("SOAK_SECONDS 30..1800");
  const root = path.resolve(process.env.RMUC_TRAINING || ".tmp/portable-training");
  const run = (script, args) =>
    spawn(path.join(root, "runtime/node.exe"), [path.join(root, script), ...args], {
      cwd: root,
      windowsHide: true,
      env: { ...process.env, PATH: "", NODE_PATH: "" },
    });
  const browser = await chromium.connectOverCDP(
    process.env.CLIENT_CDP_URL || "http://127.0.0.1:9223"
  );
  const page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => /tauri\.localhost/.test(p.url()));
  assert(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const kit = JSON.parse(await readFile(path.join(root, "distribution-manifest.json"), "utf8"));
  const digest = async (file) =>
    createHash("sha256")
      .update(await readFile(file))
      .digest("hex");
  const report = {
    startedAt: new Date().toISOString(),
    exeSha256: process.env.CLIENT_DESKTOP_EXE
      ? await digest(process.env.CLIENT_DESKTOP_EXE)
      : undefined,
    trainingNode: kit.nodeVersion,
    simulationSha256: Object.fromEntries(
      await Promise.all(
        ["mqtt-2027.mjs", "season27-state.mjs", "simulation-clock.mjs"].map(async (name) => [
          name,
          await digest(path.join(root, "simulator", name)),
        ])
      )
    ),
    fixture: kit.videoFixture,
    byteHz: 50,
    fullRecording,
    seconds,
    video: null,
    errors,
    samples: [],
  };
  const settings = page.locator("dialog.settings");
  const click = async (label) =>
    ((await settings.isVisible()) ? settings : page)
      .getByRole("button", { name: label, exact: true })
      .first()
      .click();
  const details = async () => {
    await click("设置");
    await click("视频图传");
    const cells = await settings
      .locator(".data-grid>div")
      .evaluateAll((cells) =>
        Object.fromEntries(
          cells.map((cell) => [
            cell.firstElementChild.textContent,
            cell.lastElementChild.textContent,
          ])
        )
      );
    const note = await settings.locator(".video-latency-note").innerText();
    report.lastRecovery = note.split("最近一次恢复 · ")[1] || null;
    await click("关闭面板");
    return cells;
  };
  let broker,
    video,
    output = "";
  try {
    assert.equal(
      await digest(path.join(root, "simulator/fixtures/default.hevc")),
      kit.videoFixture.sha256
    );
    broker = run("training.mjs", [
      "on",
      "--port",
      "17333",
      "--web-port",
      "18712",
      "--byte-hz",
      "50",
      "--duration",
      String(seconds + 80),
    ]);
    broker.stderr.on("data", (c) => process.stderr.write(c));
    broker.stdout.on("data", (c) => {
      output += c.toString();
    });
    for (let i = 0; i < 75 && !output.includes("READY"); i++) await delay(100);
    assert(output.includes("READY"), output);
    await click("设置");
    await settings.getByLabel("通信协议").selectOption("2027");
    await settings.getByLabel("数据来源").selectOption("simulator");
    await settings.getByLabel("Broker 端口").fill("17333");
    await settings.getByLabel("己方颜色").selectOption("red");
    await settings.getByLabel("当前连接机器人").selectOption("infantry1");
    await click("连接本机 MQTT");
    await page
      .locator(".live-status")
      .filter({ hasText: /MQTT 已连接.*收包 [1-9]/ })
      .waitFor();
    await click("视频图传");
    await page.getByLabel("图传来源（与数据连接分开选择）").selectOption("simulator");
    await click("连接本地图传");
    await click("关闭面板");
    video = run("simulator/video-sender.mjs", [
      "--loops",
      "10000",
      "--duration",
      String(seconds + 60),
    ]);
    video.stderr.on("data", (c) => process.stderr.write(c));
    video.stdout.on("data", (c) => process.stdout.write(c));
    await page.locator(".main-video.status-playing").waitFor();
    const beginRecording = async () => {
      await click("设置");
      await click("视频图传");
      await click("开始录像");
      await page.locator(".station-footer .record-live").waitFor();
      const at = performance.now();
      await click("关闭面板");
      return at;
    };
    const finishRecording = async (start) => {
      await click("设置");
      await click("视频图传");
      await click("停止录像");
      report.recordToSec = (performance.now() - start) / 1000;
      await settings.getByRole("button", { name: "导出录像" }).waitFor({ timeout: 30000 });
      report.recorded = await page.locator(".video-record p").first().innerText();
      if (fullRecording) {
        report.archive = {};
        archiveFile = await downloadMatch(browser, page, report.archive);
      }
      // Export may finish with a dismissed settings dialog. Exercise the
      // documented Escape action only while this panel is still modal, then
      // require the actual operator screen before attempting the next action.
      if (await settings.isVisible()) await page.keyboard.press("Escape");
      await page.locator("dialog.station-dialog[open]").waitFor({ state: "hidden" });
      await page
        .getByRole("button", { name: "赛事复盘", exact: true })
        .waitFor({ state: "visible" });
    };
    let archiveFile;
    const recordStart = fullRecording ? await beginRecording() : undefined;
    const start = performance.now();
    if (fullRecording) report.recordFromSec = (recordStart - start) / 1000;
    for (let i = 1; i <= seconds; i++) {
      await delay(Math.max(1, start + 1000 * i - performance.now()));
      const line = await page.locator(".station-footer").innerText();
      const sample = {
        s: i,
        fps: Number(line.match(/(\d+) FPS/)?.[1] || 0),
        mqtt: Number(line.match(/(\d+) 包/)?.[1] || 0),
      };
      if (i === 2 || i % 15 === 0 || i === seconds) {
        const m = await page.evaluate(() =>
          window.__TAURI_INTERNALS__.invoke("udp_video_get_metrics")
        );
        const perf = await cdp.send("Performance.getMetrics");
        Object.assign(sample, {
          elapsed: Math.round(performance.now() - start),
          heapMiB: Math.round(
            perf.metrics.find((x) => x.name === "JSHeapUsedSize").value / 1048576
          ),
          packets: m.packets_received,
          complete: m.frames_completed,
          drop: m.frames_dropped_backpressure,
          expired: m.frames_expired,
          stale: m.frames_dropped_stale,
          queuePeak: m.frame_queue_peak,
          malformed: m.packets_dropped,
          late: m.packets_dropped_late,
          receiveErrors: m.receive_errors,
          unfinished: m.frames_dropped,
        });
        console.log(JSON.stringify(sample));
      }
      report.samples.push(sample);
      if (i === Math.round(seconds / 3)) await click("战术地图");
      if (i === Math.round(seconds / 3) + 5) await click("作战视图");
      if (!fullRecording && i === Math.round(seconds * 0.6)) {
        report.recordFromSec = ((await beginRecording()) - start) / 1000;
      }
      if (!fullRecording && i === Math.round(seconds * 0.8)) await finishRecording(start);
    }
    report.video = await details();
    const stable = report.samples.slice(3);
    const sorted = stable.map((x) => x.fps).sort((a, b) => a - b);
    report.summary = {
      mean: stable.reduce((sum, x) => sum + x.fps, 0) / stable.length,
      p05: sorted[Math.floor(sorted.length * 0.05)],
      median: sorted[Math.floor(sorted.length * 0.5)],
      minimum: sorted[0],
      max: sorted.at(-1),
      noImage: sorted.filter((n) => !n).length,
      frames: report.samples.at(-1).complete,
      packets: report.samples.at(-1).mqtt,
    };
    if (fullRecording) await finishRecording(start);
    console.log("SUMMARY", report.summary, report.video, report.lastRecovery, report.recorded);
    assert.deepEqual(errors, []);
    assert(report.summary.mean > 48 && report.summary.p05 > 45 && report.summary.noImage === 0);
    assert(report.summary.packets > 60 * seconds && report.summary.frames > 50 * seconds);
    assert(report.recordToSec - report.recordFromSec > seconds * (fullRecording ? 1 : 0.2) - 2);
    const p95 = parseFloat(report.video["P95 耗时¹"]),
      p99 = parseFloat(report.video["P99 耗时¹"]);
    assert(Number.isFinite(p95) && p99 >= p95);
    if (process.env.SOAK_RELEASE === "1") {
      assert.match(report.video["视频尺寸"], /1920\s*×\s*1080/);
      assert(report.summary.mean >= 58 && report.summary.p05 >= 55, "Expected sustained 1080p60");
      assert(p95 <= 16.7 && p99 <= 33.4, "Local age exceeds the release target");
    }
    assert.equal(report.samples.at(-1).expired, 0);
    assert.equal(report.samples.at(-1).receiveErrors, 0);
    await click("赛事复盘");
    const before = performance.now();
    await page.locator("dialog.review").getByRole("button", { name: "断开并进入复盘" }).click();
    await page.locator(".replay-type").filter({ hasText: "已载入" }).waitFor({ timeout: 25000 });
    report.openReplayMs = Math.round(performance.now() - before);
    const timeline = page.getByLabel("复盘时间");
    await timeline.focus();
    await page.keyboard.press("End");
    const total = Number(await timeline.inputValue());
    report.replayDurationMs = total;
    await page.keyboard.press("Home");
    assert(total > Math.min(seconds - 3, 590) * 1000);
    if (fullRecording) {
      assert(archiveFile);
      await click("内置演练");
      await validateMatch(page, archiveFile, report.archive, seconds);
    }
    assert.deepEqual(errors, []);
    report.passed = true;
    console.log(
      "PASS continuous native stream, MQTT, video recording and replay",
      report.openReplayMs,
      total
    );
  } catch (error) {
    await page.screenshot({ path: ".tmp/soak-failure.png" }).catch(() => {});
    throw error;
  } finally {
    report.endedAt = new Date().toISOString();
    await mkdir(".tmp", { recursive: true });
    await writeFile(
      process.env.SOAK_REPORT || ".tmp/soak-2027.json",
      JSON.stringify(report, null, 2)
    );
    for (const child of [video, broker])
      if (child && child.exitCode === null) {
        const exited = once(child, "exit");
        child.kill();
        await exited;
      }
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
