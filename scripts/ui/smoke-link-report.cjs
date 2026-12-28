// Offline comparison tool must work with a file URL, without a local web server.
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { mkdir, readFile, copyFile } = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const json = (data) => ({
  name: "report.json",
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(data)),
});
function diagnostic(team, video) {
  return {
    at: "2026-12-10T08:10:05.577Z",
    config: { team, season: 2027, robot: "hero" },
    source: "localhost-simulator",
    status: "connected",
    received: 754,
    malformed: 1,
    dropped: 0,
    reconnects: 1,
    lastMalformed: { topic: "RobotDynamicStatus" },
    topics: [
      { topic: "GameStatus", received: 44, ageMs: 185, observedHz: 4.8 },
      { topic: "Event", received: 0, ageMs: null, observedHz: null },
      { topic: "CustomByteBlock", received: 500, ageMs: 40, observedHz: 50 },
    ],
    video: video
      ? {
          status: "playing",
          source: "simulator",
          stats: {
            width: 1920,
            height: 1080,
            fps: 60,
            p95DrawFrameAgeMs: 5.4,
            p99DrawFrameAgeMs: 13.7,
            drawGaps: 5,
            longestDrawGapMs: 147.6,
            dropped: 0,
          },
          metrics: {
            frames_completed: 1359,
            frames_expired: 0,
            frames_dropped_stale: 0,
            frames_dropped_backpressure: 0,
          },
        }
      : { status: "idle", source: "simulator", stats: { width: 0, height: 0 }, metrics: {} },
  };
}
function controlDiagnostic(real) {
  const snapshot = diagnostic(real ? "blue" : "red", true);
  snapshot.source = real ? "referee-control" : "localhost-rehearsal";
  snapshot.video.source = snapshot.config.source = real ? "referee" : "simulator";
  snapshot.config.port = real ? 3333 : 14333;
  snapshot.control = {
    real,
    robot: real ? 101 : 1,
    armed: real,
    driving: real,
    stage: 4,
    frames: 4824,
    inputAcked: real ? 4822 : 4824,
    pendingInputs: real ? 2 : 0,
    hz: real ? 72.35 : 0,
    longestGapMs: 21.7,
    commands: 12,
    acknowledged: 10,
    unconfirmed: 1,
    release: real ? "采集中" : "归零帧已获代理确认",
    reason: real ? "正在发送键鼠" : "已停止",
    subscriptions: 23,
  };
  return snapshot;
}
// A deliberately uniform, in-memory unit-test run. It has no paths to real
// diagnostic exports and cannot match a packaged build or the arena fixture.
function drivingTestRun() {
  const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const at = (seconds) => new Date(Date.UTC(2000, 0, 1, 0, 0, seconds)).toISOString();
  const dist = (count, n) => ({
    count,
    mean: n,
    min: n,
    p05: n,
    p50: n,
    p95: n,
    p99: n,
    p999: n,
    max: n,
  });
  const files = new Map();
  const stats = {
    width: 1920,
    height: 1080,
    decoded: 25201,
    dropped: 0,
    drawGaps: 0,
    p95DrawFrameAgeMs: 5,
    p99DrawFrameAgeMs: 8,
    longestDrawGapMs: 20,
  };
  const metrics = { frames_completed: 25250, frames_expired: 0, receive_errors: 0 };
  function proof(stalled) {
    const file =
      "driving-records-ABC123/rmuc-diagnostics-20000101-" +
      (stalled ? "000708" : "000704") +
      ".json";
    const frames = stalled ? 29460 : 29408;
    const control = {
      real: false,
      robot: 3,
      stage: 4,
      subscriptions: 23,
      armed: !stalled,
      driving: false,
      commands: 0,
      inputAcked: frames,
      pendingInputs: 0,
      frames,
      longestGapMs: 14.5,
      release: "归零帧已获代理确认",
      reason: "PRIVATE TEST REASON",
    };
    const entry = {
      at: at(stalled ? 428 : 424),
      source: "localhost-rehearsal",
      received: stalled ? 34200 : 33900,
      reconnects: 0,
      control,
    };
    const topics = [
      "GameStatus",
      "RobotStaticStatus",
      "RobotDynamicStatus",
      "CustomByteBlock",
      ...Array.from({ length: 19 }, (_, i) => "sample" + i),
    ].map((topic) => ({ topic, received: 10 }));
    const data = Buffer.from(
      JSON.stringify({
        ...entry,
        status: "connected",
        dropped: 0,
        malformed: 0,
        config: { season: 2027, port: 17333, source: "simulator", robot: "infantry1", team: "red" },
        video: { source: "simulator", status: stalled ? "stalled" : "playing", stats, metrics },
        topics,
      })
    );
    files.set(file, data);
    return { ...entry, file, sha256: hash(data) };
  }
  const raw = {
    format: "rmuc-driving-soak/1",
    startedAt: at(0),
    endedAt: at(430),
    seconds: 420,
    releaseTargets: true,
    profile: "localhost-rehearsal",
    passed: true,
    limits: { inputTimeoutMs: 120, maxHz: 75, staleVideoMs: 350 },
    trainingNode: "v0.0.0",
    exeSha256: hash("fake.exe"),
    runtimeSha256: hash("fake.node"),
    senderSha256: hash("fake.sender"),
    fixture: { source: "arena27.hevc", bytes: 5, accessUnits: 600, sha256: hash("video") },
    scriptSha256: Object.fromEntries(
      ["control-desktop.cjs", "control-probe.cjs", "soak-driving.cjs"].map((name) => [
        name,
        hash(name),
      ])
    ),
    startupMs: 6.2,
    escapeToNeutralMs: 12.5,
    totalFrames: 29460,
    totalInputAcked: 29460,
    recording: { continuous: true, elapsedMs: 421600, description: "PRIVATE TEST FILE" },
    summary: {
      frames: 29408,
      elapsedMs: 420100,
      hz: 70,
      gapMs: dist(29407, 14.286),
      responseMs: dist(4197, 12),
      responseByKindMs: {
        key: dist(2512, 12),
        button: dist(561, 12),
        move: dist(562, 12),
        wheel: dist(562, 12),
      },
    },
    video: { fps: dist(420, 60), stats, metrics },
    diagnostic: proof(false),
    videoLoss: {
      frames: 52,
      startupMs: 5,
      killToNeutralMs: 357.5,
      resumedOnRecovery: false,
      diagnostic: proof(true),
    },
    samples: Array.from({ length: 420 }, (_, i) => ({
      s: i + 1,
      fps: 60,
      frames: 70 * (i + 1) + 3,
      elapsedMs: (i + 1) * 1000,
      maxGapMs: 14.286,
      hz: 70,
      mqtt: 80 * (i + 1) + 100,
    })),
  };
  return { raw, files };
}
async function smoke() {
  const { chromium } = require("playwright");
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  const root = process.env.RMUC_PORTABLE;
  const file = path.resolve(root || "docs/guide", root ? "链路报告.html" : "link-report.html");
  const guide = path.resolve(root || "docs/guide", root ? "使用指南.html" : "terminal-2027.html");
  const ref = JSON.parse(await readFile("docs/release/RMUC_2027_soak.json", "utf8"));
  const problems = [];
  try {
    await mkdir(".tmp", { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(4800);
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("request", (req) => {
      if (!req.url().startsWith("file:")) problems.push(req.url());
    });
    await page.goto(pathToFileURL(guide).href);
    const sheetPath = path.join(path.dirname(guide), "现场核对单.pdf");
    const sheetLink = await page.locator('a[href$=".pdf"]').evaluate((a) => a.href);
    assert.equal(sheetLink, pathToFileURL(sheetPath).href);
    if (root) {
      const included = await readFile(sheetPath);
      assert.equal(included.toString("latin1", 0, 5), "%PDF-");
      assert.deepEqual(included, await readFile("docs/guide/现场核对单.pdf"));
    }
    for (const id of ["match", "compare", "check"]) {
      const link = await page.locator('a[href$=".html#' + id + '"]').evaluate((a) => a.href);
      assert.equal(link, pathToFileURL(file).href + "#" + id);
    }
    await page.goto(pathToFileURL(file).href);
    assert.deepEqual(
      await page.locator("#baseline").evaluate((node) => JSON.parse(node.textContent)),
      ref
    );
    assert.equal(ref.seconds, 420);
    assert(ref.passed && ref.fullRecording && ref.archive.messages > 25000);
    assert.equal(await page.locator("#plot polyline").count(), 2);
    assert.equal(await page.locator("#cursor").inputValue(), String(ref.seconds));
    assert((await page.locator("#metrics").innerText()).includes(ref.summary.mean.toFixed(2)));
    const move = async (key, time) => {
      await page.locator("#cursor").press(key);
      assert((await page.locator("#detail").innerText()).includes(time));
    };
    await move("Home", "00:01");
    await move("ArrowRight", "00:02");
    await move("End", "07:00");
    await page.locator("#cursor").evaluate((el) => el.blur());
    await page.screenshot({ path: ".tmp/link-report.png" });
    const fit = async (tab = page) => {
      for (const width of [1440, 1000, 780, 600, 430, 360, 320]) {
        await tab.setViewportSize({ width, height: 910 });
        await tab.evaluate(
          () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        );
        if (width === 430 && tab === page && (await page.locator("#match").isVisible()))
          await page.screenshot({ path: ".tmp/link-mobile.png" });
        const overflow = await tab.evaluate(
          () => document.documentElement.scrollWidth - innerWidth
        );
        assert(overflow <= 1, "Overflow +" + overflow + " at " + width);
      }
    };
    await fit();
    await page.locator("#reportFile").setInputFiles(json({ format: "rmuc-telemetry/1" }));
    await page.locator("#error").waitFor();
    assert.equal(await page.locator("#cursor").inputValue(), "420");
    assert((await page.locator("#archive").innerText()).includes("→ 00:00"));
    assert(
      (await page.locator("#source").textContent()).includes(
        ref.simulationSha256["simulation-clock.mjs"]
      )
    );
    const initial = await page.locator("#info").innerText();
    const broken = structuredClone(ref);
    delete broken.video["P99 耗时¹"];
    await page.locator("#reportFile").setInputFiles(json(broken));
    await page.locator("#error").filter({ hasText: "完整的长测结果" }).waitFor();
    assert.equal(await page.locator("#info").innerText(), initial);
    const test = structuredClone(ref);
    test.summary.mean = 58.36;
    test.fixture.source = '<img onerror="window.reportXss=1" src=x>';
    await page.locator("#reportFile").setInputFiles(json(test));
    await page.locator("#reset").waitFor();
    assert((await page.locator("#metrics").innerText()).includes("58.36"));
    assert.equal(await page.locator("#source img").count(), 0);
    const badClock = structuredClone(ref);
    badClock.archive.clock.driftMs += 10;
    await page.locator("#reportFile").setInputFiles(json(badClock));
    await page.locator("#error").waitFor();
    assert((await page.locator("#metrics").innerText()).includes("58.36"));
    await page.locator("#reset").click();
    await page.locator("#reset").waitFor({ state: "hidden" });
    const { embeddedDrivingReport, embedDrivingReport, prepareDrivingReport, verifyPublished } =
      await import("../release/verify-driving-report.mjs");
    const viewer = await readFile(file, "utf8");
    const published = embeddedDrivingReport(viewer);
    const sourceData = await readFile("docs/release/RMUC_2027_driving.json", "utf8").catch((e) => {
      if (e.code !== "ENOENT") throw e;
      return "null";
    });
    assert.deepEqual(published, JSON.parse(sourceData), "Shipped driving data must match release");
    const verifyDriveView = async (tab, report, synthetic) => {
      await tab.locator("#driveReport").waitFor();
      assert.equal(await tab.locator("#drivePlot polyline").count(), 2);
      assert.match(
        await tab.locator("#driveInfo").innerText(),
        /07:00.*1080p60.*全程录像.*QoS 1.*4,197/
      );
      const metrics = await tab.locator("#driveMetrics").innerText();
      assert(metrics.includes(report.summary.hz.toFixed(2)));
      const fmt = (n) => n.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
      assert(metrics.includes(fmt(report.summary.frames)));
      assert(metrics.includes(fmt(report.summary.responseMs.p95)));
      assert(metrics.includes(fmt(report.summary.gapMs.max)));
      assert.equal(
        await tab.locator("#driveEscape").innerText(),
        fmt(report.escapeToNeutralMs) + " ms"
      );
      assert.equal(
        await tab.locator("#driveLoss").innerText(),
        fmt(report.videoLoss.killToNeutralMs) + " ms"
      );
      assert((await tab.locator("#driveRecovery").innerText()).includes(fmt(report.totalFrames)));
      const slider = tab.locator("#driveCursor"),
        detail = tab.locator("#driveDetail");
      await slider.press("Home");
      assert.match(await detail.innerText(), /00:01/);
      assert.equal(await detail.locator("dd").nth(1).innerText(), "—");
      await slider.press("ArrowRight");
      const [a, b] = report.samples;
      assert.equal(
        await detail.locator("dd").nth(1).innerText(),
        fmt(((b.frames - a.frames) * 1000) / (b.elapsedMs - a.elapsedMs)) + " Hz"
      );
      assert.equal(await detail.locator("dd").nth(2).innerText(), fmt(b.hz) + " Hz");
      await tab.locator("#drivePlot").hover();
      assert(Math.abs(Number(await slider.inputValue()) - report.seconds / 2) < 10);
      await slider.press("End");
      assert.match(await slider.getAttribute("aria-valuetext"), /07:00/);
      assert((await detail.innerText()).includes(fmt(report.samples.at(-1).frames)));
      if (synthetic)
        await tab.locator("#driveInfo").evaluate((p) => p.prepend("测试夹具 · 非发布实测　"));
      await tab.setViewportSize({ width: 1440, height: 1024 });
      await slider.blur();
      await tab.screenshot({
        path: synthetic ? ".tmp/link-drive-fixture.png" : ".tmp/link-drive.png",
        fullPage: true,
      });
      const drivePdf = await tab.pdf({
        format: "A4",
        preferCSSPageSize: true,
        printBackground: true,
      });
      assert.equal(
        drivePdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length,
        1,
        "The driving summary should print on one A4 page"
      );
      await tab.locator("#driveProof summary").click();
      assert.equal(await tab.locator("#driveLatency tr").count(), 4);
      for (const digest of [
        report.exeSha256,
        report.diagnostic.sha256,
        report.videoLoss.diagnostic.sha256,
      ])
        assert((await tab.locator("#driveSource").innerText()).includes(digest));
      await fit(tab);
      const download = tab.waitForEvent("download");
      await tab.locator("#saveDrive").click();
      const saved = await download;
      assert.equal(saved.suggestedFilename(), "RMUC_2027_driving.json");
      const savedText = await readFile(await saved.path(), "utf8");
      assert.deepEqual(JSON.parse(savedText), report);
      assert.doesNotMatch(
        savedText,
        /PRIVATE TEST|driving-records-|rmuc-diagnostics-|keyboard_value|[A-Z]:\\\\/
      );
    };
    await page.locator('nav a[href="#drive"]').click();
    if (published) {
      verifyPublished(published);
      assert.equal(published.exeSha256, ref.exeSha256);
      await verifyDriveView(page, published, false);
    } else {
      assert.match(await page.locator("#driveInfo").innerText(), /尚未载入本版整局结果/);
      assert(await page.locator("#driveReport").isHidden());
      assert(await page.locator("#saveDrive").isHidden());
    }
    // Test the full view before release without changing a byte in the
    // release tree. Keep the fixture isolated from the real file:// page.
    const { raw: fixtureRun, files } = drivingTestRun();
    const preview = prepareDrivingReport(fixtureRun, (fileName) => files.get(fileName));
    const syntheticViewer = viewer
      .replaceAll(ref.exeSha256, preview.exeSha256)
      .replaceAll(ref.fixture.sha256, preview.fixture.sha256);
    for (const variant of ["valid", "bad-ack", "mismatched-exe"]) {
      const tab = await browser.newPage();
      try {
        tab.setDefaultTimeout(4500);
        tab.on("pageerror", (e) => problems.push(e.message));
        tab.on("request", (req) => {
          if (!req.url().startsWith("blob:")) problems.push(req.url());
        });
        const data = structuredClone(preview);
        if (variant === "bad-ack") data.diagnostic.control.inputAcked--;
        if (variant === "mismatched-exe") data.exeSha256 = "0".repeat(64);
        await tab.setContent(embedDrivingReport(syntheticViewer, data));
        await tab.locator('nav a[href="#drive"]').click();
        if (variant === "valid") await verifyDriveView(tab, data, true);
        else {
          assert.match(await tab.locator("#driveInfo").innerText(), /不完整或与本版程序不匹配/);
          assert(await tab.locator("#driveReport").isHidden());
          assert(await tab.locator("#saveDrive").isHidden());
        }
      } finally {
        await tab.close();
      }
    }
    await page.locator('nav a[href="#match"]').click();
    assert.equal(await page.locator("#cursor").inputValue(), "420");
    assert.equal(await page.locator("#plot polyline").count(), 2);
    console.log(
      "PASS independent driving graph, latency, neutral stops, digest export and invalid data handling",
      published ? "published" : "empty release slot"
    );
    await page.locator('nav a[href="#compare"]').click();
    const a = page.locator("#slotA input"),
      b = page.locator("#slotB input");
    await a.setInputFiles(json(diagnostic("red", false)));
    await b.setInputFiles(json(diagnostic("blue", true)));
    await page.locator("#bodyB").filter({ hasText: "蓝方" }).waitFor();
    assert((await page.locator("#bodyA").innerText()).includes("重装"));
    assert((await page.locator("#bodyB").innerText()).includes("5.4 ms"));
    // A receiver can have valid UDP diagnostics long before the first decodable picture.
    const waiting = diagnostic("blue", false);
    Object.assign(waiting, {
      error: "部分订阅被拒 · PenaltyInfo",
      retryAttempt: 1,
      preflight: {
        at: waiting.at,
        native: { status: "skipped_video_running" },
        hevc: { status: "supported", codec: "previous" },
      },
      video: {
        status: "waiting",
        source: "simulator",
        codec: "current",
        stats: { width: 0, height: 0, parametersReady: false, dropped: 2, recoveries: 1 },
        metricsState: "available",
        metricsAt: waiting.at,
        metrics: {
          packets_received: 345,
          frames_completed: 9,
          frames_expired: 4,
          receive_errors: 2,
          frames_dropped_backpressure: 0,
          frames_dropped_stale: 0,
        },
      },
    });
    await b.setInputFiles(json(waiting));
    const output = page.locator("#bodyB");
    await output.filter({ hasText: "部分订阅被拒" }).waitFor();
    for (const piece of [
      "PenaltyInfo",
      "已跳过",
      "编码已变更",
      "345",
      "9 / 4",
      "未收到",
      "2 / 1",
      "正在重试",
    ])
      assert((await output.innerText()).includes(piece), "Missing diagnostic " + piece);
    Object.assign(waiting.video, {
      metricsState: "error",
      metricsError: "读取统计超时",
      error: "接收中断",
    });
    await b.setInputFiles(json(waiting));
    await output.filter({ hasText: "接收中断" }).waitFor();
    assert(!(await output.innerText()).includes("345"));
    assert((await output.innerText()).includes("读取统计超时"));
    await b.setInputFiles(json(diagnostic("blue", true)));
    await output.filter({ hasText: "5.4 ms" }).waitFor();
    assert.equal(await page.locator("#topicRows tr").count(), 3);
    assert.equal(await page.locator("#topicRows tr").nth(1).locator("td").nth(1).innerText(), "0");
    assert.equal(await page.locator("#topicRows tr").nth(1).locator("td").nth(2).innerText(), "—");
    await fit();
    await page.locator("#query").fill("CUSTOM");
    assert.equal(await page.locator("#topicRows tr").count(), 1);
    await page.locator("#query").fill("");
    await a.setInputFiles(json({ source: "offline", topics: [{}] }));
    await page.locator("#error").waitFor();
    assert(
      (await page.locator("#bodyA").innerText()).includes("红方"),
      "Keep the last valid snapshot"
    );
    const field = controlDiagnostic(true);
    const rehearsal = controlDiagnostic(false);
    const left = page.locator("#bodyA");
    const hint = page.locator("#controlHint");
    await a.setInputFiles(json(field));
    await b.setInputFiles(json(rehearsal));
    await left.filter({ hasText: "裁判系统比赛控制" }).waitFor();
    await output.filter({ hasText: "本机比赛演练" }).waitFor();
    assert.match(await hint.innerText(), /PUBACK 仅表示 MQTT 代理已收包/);
    for (const part of [
      "2027 · 蓝方 · 重装 · 101 号",
      "101 号 · 比赛进行中",
      "已接管 · 键鼠发送中",
      "4,824 帧 · 72.35 Hz",
      "4,822 / 2",
      "21.7 ms",
      "12 / 10",
      "1 / 1",
      "23 / 23",
    ])
      assert((await left.innerText()).includes(part), "Missing live control reading " + part);
    assert.match(await output.innerText(), /未接管 · 键鼠未发送/);
    assert.match(await output.innerText(), /归零帧已获代理确认/);
    const ackRow = (slot) => slot.locator(".pairs > div").filter({ hasText: "键鼠 PUBACK" });
    const lostRow = (slot) => slot.locator(".pairs > div").filter({ hasText: "键鼠断链未确认" });
    assert.equal(await ackRow(output).locator("dd").innerText(), "4,824 / 0");
    assert.equal(await lostRow(output).locator("dd").innerText(), "0");
    await fit();
    await page.setViewportSize({ width: 1440, height: 1024 });
    await page.screenshot({ path: ".tmp/link-control-compare.png", fullPage: true });
    const before = await left.innerText();
    for (const patch of [
      { driving: "false" },
      { armed: false },
      { real: false },
      { robot: 1 },
      { stage: 6 },
      { release: [] },
      { reason: 4 },
      { subscriptions: 24 },
      { hz: -1 },
      { longestGapMs: "50" },
      { commands: 0 },
      { acknowledged: 12 },
      { unconfirmed: null },
      { frames: -1 },
      { inputAcked: null },
      { inputAcked: undefined },
      { pendingInputs: undefined },
      { pendingInputs: -1 },
      { pendingInputs: 3 },
    ]) {
      await a.setInputFiles(json({ ...field, control: { ...field.control, ...patch } }));
      await page.locator("#error").filter({ hasText: "控制摘要" }).waitFor();
      assert.equal(await left.innerText(), before);
      await a.setInputFiles(json(field));
      await page.locator("#error").waitFor({ state: "hidden" });
    }
    for (const patch of [
      { team: "red" },
      { robot: "infantry1" },
      { season: 2026 },
      { source: "simulator" },
      { port: 14333 },
      { mapWidth: 15, mapHeight: 28 },
    ]) {
      await a.setInputFiles(json({ ...field, config: { ...field.config, ...patch } }));
      await page.locator("#error").filter({ hasText: "控制摘要" }).waitFor();
      assert.equal(await left.innerText(), before);
      await a.setInputFiles(json(field));
      await page.locator("#error").waitFor({ state: "hidden" });
    }
    const noStatus = { ...field, status: "disconnected", control: undefined };
    await a.setInputFiles(json(noStatus));
    await left.filter({ hasText: "未取得控制状态" }).waitFor();
    assert.doesNotMatch(await left.innerText(), /键鼠发送中|已接管/);
    await a.setInputFiles(json({ ...rehearsal, source: "referee-readonly" }));
    await page.locator("#error").filter({ hasText: "控制摘要" }).waitFor();
    const oldControl = structuredClone(rehearsal);
    delete oldControl.control.inputAcked;
    delete oldControl.control.pendingInputs;
    oldControl.control.release = "归零帧已写入连接";
    await a.setInputFiles(json(oldControl));
    await left.locator(".warn").filter({ hasText: "归零帧已写入连接" }).waitFor();
    assert.equal(await ackRow(left).locator("dd").innerText(), "—");
    assert.equal(await lostRow(left).locator("dd").innerText(), "—");
    for (const [release, pendingInputs, lost] of [
      ["归零已发送，等待代理确认", 1, 0],
      ["链路中断，归零未送达", 0, 1],
      ["链路中断，归零确认未知", 0, 1],
    ]) {
      await a.setInputFiles(
        json({
          ...rehearsal,
          control: { ...rehearsal.control, inputAcked: 4823, pendingInputs, release },
        })
      );
      await left.locator(".warn").filter({ hasText: release }).waitFor();
      assert.equal(await ackRow(left).locator("dd").innerText(), "4,823 / " + pendingInputs);
      assert.equal(await lostRow(left).locator("dd").innerText(), String(lost));
    }
    const historical = diagnostic("red", false);
    delete historical.config.season;
    await a.setInputFiles(json(historical));
    await left.filter({ hasText: "2026 · 红方 · 英雄" }).waitFor();
    await a.setInputFiles(json(diagnostic("red", false)));
    await b.setInputFiles(json(diagnostic("blue", true)));
    await hint.waitFor({ state: "hidden" });
    const real = process.env.RMUC_DIAGNOSTIC;
    let expectedIdentity;
    if (real) {
      const { config } = JSON.parse(await readFile(path.resolve(real), "utf8"));
      const [role, slot] =
        {
          hero: ["重装", 1],
          infantry1: ["步兵 1", 3],
          infantry2: ["步兵 2", 4],
          aerial: ["空中系统", 6],
          sentry: ["哨兵", 7],
        }[config.robot] ?? [];
      assert(role, "Expected a valid 2027 robot");
      const blue = config.team === "blue";
      expectedIdentity = [
        "2027",
        blue ? "蓝方" : "红方",
        role,
        slot + (blue ? 100 : 0) + " 号",
      ].join(" · ");
      await a.setInputFiles(path.resolve(real));
      await page.locator("#error").waitFor({ state: "hidden" });
      await page.locator("#topicRows tr").nth(22).waitFor();
      assert.equal(await page.locator("#topicRows tr").count(), 23);
      assert((await left.innerText()).includes(expectedIdentity));
      await fit();
    }
    await page.setViewportSize({ width: 1440, height: 1024 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const rows = await page.evaluate(() =>
      ["A", "B"].map((id) =>
        Array.from(document.querySelectorAll("#body" + id + " .pairs>div"), (row) => [
          row.firstElementChild.textContent,
          Math.round(row.getBoundingClientRect().top),
        ])
      )
    );
    assert.deepEqual(rows[0], rows[1], "Align all fields across diagnostic columns");
    await page.screenshot({ path: ".tmp/link-compare.png" });
    await page.locator("#clearA").click();
    assert.equal(await page.locator("#topicRows tr").count(), 3);
    await page.locator("#clearB").click();
    assert(await page.locator("#frequencies").isHidden());
    await page.getByRole("link", { name: "现场核对" }).click();
    await page.locator("#check").waitFor();
    const openCheck = (data) => page.locator("#checkFile").setInputFiles(json(data));
    const count = page.locator("#checkCount");
    assert.equal(await count.innerText(), "已填 0 / 12");
    assert.equal(await page.locator(".checkItem").count(), 12);
    for (const part of ["唯一键鼠来源", "方向与按键", "释放与断链", "重连不续发", "指令与执行"])
      assert((await page.locator("#manualCheck").innerText()).includes(part));
    const printSheet = async (name) => {
      const pdf = await page.pdf({
        path: ".tmp/" + name + ".pdf",
        format: "A4",
        preferCSSPageSize: true,
        printBackground: true,
      });
      const pages = pdf.toString("latin1").match(/\/Type\s*\/Page\b/g);
      assert.equal(pages?.length, 1, "Print one A4 sheet for " + name);
    };
    await printSheet("link-check-blank");
    const marked = diagnostic("blue", true);
    marked.commands = ["never copy an entire diagnostic"];
    await openCheck(marked);
    await page.locator("#checkKind").filter({ hasText: "本机联调" }).waitFor();
    const facts = page.locator("#checkReadings");
    assert((await facts.innerText()).includes("5.4 ms"));
    assert.equal(await count.innerText(), "已填 0 / 12");
    const locationInput = page.getByLabel("队伍与机位", { exact: true });
    await locationInput.fill("测试台 01");
    const hazard = "A <img src=x>  B";
    await page.getByLabel("机位与身份备注", { exact: true }).fill(hazard);
    await page.getByLabel("机位与身份结果", { exact: true }).selectOption("符合");
    await page.getByLabel("图传与时延结果", { exact: true }).selectOption("异常");
    assert.equal(await count.innerText(), "已填 2 / 12");
    assert.equal(await page.locator("#checkFailed").innerText(), "异常 1");
    await openCheck({ format: "rmuc-field-check/1", meta: [], checks: [] });
    await page.locator("#error").waitFor();
    assert.equal(await locationInput.inputValue(), "测试台 01");
    page.once("dialog", (d) => d.dismiss());
    await page.locator("#newCheck").click();
    assert.equal(await count.innerText(), "已填 2 / 12");
    const downloaded = page.waitForEvent("download");
    await page.locator("#saveCheck").click();
    const saved = await downloaded;
    assert.match(saved.suggestedFilename(), /^rmuc-check-\d+\.json$/);
    const raw = await readFile(await saved.path(), "utf8");
    assert(!raw.includes("never copy"));
    const copy = JSON.parse(raw);
    assert.equal(copy.format, "rmuc-field-check/2");
    assert.equal(copy.snapshot.facts.length, 9);
    assert.equal(copy.checks.length, 12);
    assert.equal(copy.checks[0].note, hazard);
    await page.locator("#newCheck").click();
    assert.equal(await count.innerText(), "已填 0 / 12");
    await openCheck(copy);
    await page.locator("#checkCount").filter({ hasText: "已填 2" }).waitFor();
    assert.equal(await locationInput.inputValue(), "测试台 01");
    assert.equal(await page.locator("#check img").count(), 0);
    assert.equal(await page.getByLabel("机位与身份备注", { exact: true }).inputValue(), hazard);
    assert.equal(await page.locator("#checkFailed").innerText(), "异常 1");
    await printSheet("link-check-filled");
    const legacy = structuredClone(copy);
    legacy.format = "rmuc-field-check/1";
    legacy.snapshot.facts.length = 6;
    legacy.checks.length = 8;
    legacy.checks[7].note = "旧版录像备注";
    legacy.checks[7].outcome = "符合";
    await openCheck(legacy);
    await count.filter({ hasText: "已填 3 / 12" }).waitFor();
    assert.match(await page.locator("#checkNote").innerText(), /旧版核对记录/);
    assert.equal(
      await page.getByLabel("整局与复盘备注", { exact: true }).inputValue(),
      "旧版录像备注"
    );
    assert.equal(await page.getByLabel("唯一键鼠来源结果", { exact: true }).inputValue(), "未查");
    assert.equal(await page.locator("#checkFailed").innerText(), "异常 1");
    assert.equal(await page.locator("#checkReadings dd").last().innerText(), "—");
    await openCheck({ ...legacy, format: "rmuc-field-check/2" });
    await page.locator("#error").filter({ hasText: "核对记录不完整" }).waitFor();
    assert.equal(await count.innerText(), "已填 3 / 12");
    await openCheck({ ...legacy, snapshot: null });
    await page.locator("#checkTime").filter({ hasText: "未载入" }).waitFor();
    const dense = structuredClone(copy);
    dense.meta.fill("验".repeat(24));
    for (const item of dense.checks) {
      item.note = "验".repeat(36);
      item.outcome = "不适用";
    }
    await openCheck(dense);
    await count.filter({ hasText: "已填 12 / 12" }).waitFor();
    await printSheet("link-check-dense");
    const partial = diagnostic("blue", false);
    partial.source = "referee-readonly";
    await openCheck(partial);
    await facts.filter({ hasText: "裁判系统只读" }).waitFor();
    assert((await page.locator("#checkKind").innerText()).includes("混合"));
    assert(!(await facts.innerText()).includes("5.4 ms"));
    partial.video.source = "referee";
    await openCheck(partial);
    await page.locator("#checkKind").filter({ hasText: "两路均为裁判系统配置" }).waitFor();
    assert.equal(await count.innerText(), "已填 0 / 12");
    await openCheck(noStatus);
    await facts.filter({ hasText: "未取得控制状态" }).waitFor();
    assert.match(await page.locator("#checkKind").innerText(), /裁判系统比赛控制/);
    await openCheck({
      ...field,
      config: { ...field.config, robot: "infantry1", mapWidth: 28, mapHeight: 15 },
      control: { ...field.control, robot: 103 },
    });
    await facts.filter({ hasText: "2027 · 蓝方 · 步兵 1 · 103 号" }).waitFor();
    await openCheck({ ...field, video: { ...field.video, source: "simulator" } });
    await page.locator("#checkKind").filter({ hasText: "混合来源" }).waitFor();
    await openCheck(oldControl);
    await page.locator("#checkKind").filter({ hasText: "本机比赛演练" }).waitFor();
    assert.match(await facts.innerText(), /4,824 \/ — \/ — · 归零帧已写入连接/);
    await openCheck(rehearsal);
    await facts.filter({ hasText: "4,824 / 4,824 / 0 · 归零帧已获代理确认" }).waitFor();
    const privateSummary = structuredClone(field);
    privateSummary.control.reason = "internal-test-token";
    privateSummary.commands = [{ content: "never save payloads" }];
    await openCheck(privateSummary);
    await page.locator("#checkKind").filter({ hasText: "裁判系统比赛控制" }).waitFor();
    assert.match(await facts.innerText(), /已接管 · 键鼠发送中/);
    assert.match(await facts.innerText(), /12 \/ 10 \/ 1 · 待确认 1/);
    assert.match(await facts.innerText(), /4,824 \/ 4,822 \/ 2 · 采集中/);
    assert.equal(await count.innerText(), "已填 0 / 12");
    await page.getByLabel("释放与断链结果", { exact: true }).selectOption("异常");
    await openCheck({ ...field, control: { ...field.control, frames: "0" } });
    await page.locator("#error").filter({ hasText: "控制摘要" }).waitFor();
    assert.equal(await count.innerText(), "已填 1 / 12");
    const downloadControl = page.waitForEvent("download");
    await page.locator("#saveCheck").click();
    const savedControl = await readFile(await (await downloadControl).path(), "utf8");
    assert.doesNotMatch(savedControl, /internal-test-token|never save payloads|GameStatus/);
    const controlSheet = JSON.parse(savedControl);
    assert.equal(controlSheet.checks[10].outcome, "异常");
    await openCheck({ ...dense, snapshot: controlSheet.snapshot });
    await count.filter({ hasText: "已填 12 / 12" }).waitFor();
    await printSheet("link-check-control");
    await page.screenshot({ path: ".tmp/link-control-check.png", fullPage: true });
    await fit();
    if (real) {
      await page.locator("#checkFile").setInputFiles(path.resolve(real));
      await facts.filter({ hasText: expectedIdentity }).waitFor();
      assert.equal(await count.innerText(), "已填 0 / 12");
    } else {
      await openCheck(marked);
      await facts.filter({ hasText: "5.4 ms" }).waitFor();
    }
    await page.screenshot({ path: ".tmp/link-check.png", fullPage: true });
    await fit();
    await page.screenshot({ path: ".tmp/link-check-mobile.png", fullPage: true });
    console.log(
      "PASS field sheet, 12 manual checks, legacy import, cancellation, control privacy and A4 print layouts"
    );
    console.log(
      "PASS control vs rehearsal diagnostics, broker confirmations, neutral release, mismatches and missing status"
    );
    await page.emulateMedia({ media: "print" });
    await page.goto(pathToFileURL(file).href + "#match");
    await page.locator("#metrics").waitFor();
    assert.deepEqual(problems, []);
    if (!root && process.argv.includes("--refresh-sheet")) {
      await copyFile(".tmp/link-check-blank.pdf", sheetPath);
      console.log("Saved printable form", sheetPath);
    }
    console.log(
      "PASS offline benchmark, seven widths, keyboard, diagnostic comparison, filter, invalid file preservation, no network" +
        (real ? ", native 23-topic export" : "")
    );
  } finally {
    await browser.close();
  }
}
module.exports = { drivingTestRun };
if (require.main === module)
  smoke().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
