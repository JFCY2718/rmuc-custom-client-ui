const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");
const { mkdir } = require("node:fs/promises");
const { createServer } = require("node:net");
(async () => {
  const browser = await chromium.connectOverCDP(
    process.env.CLIENT_CDP_URL || "http://127.0.0.1:9223"
  );
  const page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => /tauri\.localhost|localhost:5173/.test(p.url()));
  assert(page, "WebView2 missing");
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const startLocalVideo = page
    .locator("dialog.settings")
    .getByRole("button", { name: "连接本地图传", exact: true });
  const stage = page.locator(".main-video"),
    picture = stage.locator("canvas");
  let sender;
  const stats = () =>
    page.evaluate(async () => window.__TAURI_INTERNALS__.invoke("udp_video_get_metrics"));
  const send = (file, loops = 1) => {
    sender = spawn(
      process.env.PYTHON_BIN || "python",
      ["-B", "simulator/video_sender.py", file, "--loops", String(loops)],
      { windowsHide: true, stdio: "inherit" }
    );
    return once(sender, "exit").then(([code]) => assert.equal(code, 0, "sender exit"));
  };
  const sample = () =>
    picture.evaluate((canvas) => {
      const ctx = canvas.getContext("2d");
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set();
      for (let i = 0; i < data.length; i += 308)
        colors.add(data[i] + 256 * data[i + 1] + 65536 * data[i + 2]);
      return { width: canvas.width, height: canvas.height, colors: colors.size };
    });
  const pattern = process.env.RMUC_1080_FILE;
  // Only exercise forced navigation with the run-desktop.cjs throwaway profile.
  const verifyReload = async (bars) => {
    const { Aedes } = await import("aedes");
    const broker = await Aedes.createBroker();
    const server = createServer(broker.handle);
    const mqtt = () => page.evaluate(() => window.__TAURI_INTERNALS__.invoke("mqtt_get_state"));
    const connect = async () => {
      await click("设置");
      await click("数据连接");
      const panel = page.locator(".simulator-settings");
      await panel.getByLabel("通信协议").selectOption("2027");
      await panel.getByLabel("数据来源").selectOption("simulator");
      await panel.getByLabel("Broker 端口").fill(String(server.address().port));
      await click("连接本机 MQTT");
      await panel
        .getByRole("status")
        .filter({ hasText: /MQTT 已连接/ })
        .waitFor();
      await click("视频图传");
      await page.getByLabel("图传来源（与数据连接分开选择）").selectOption("simulator");
      await startLocalVideo.click();
      await button("断开图传").waitFor();
      await click("关闭面板");
      const state = await mqtt();
      assert(state.connected && state.connection_id);
      return state.connection_id;
    };
    try {
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      const previous = await connect();
      const origin = await page.evaluate(() => performance.timeOrigin);
      for (const shortcut of ["F5", "Control+r", "Control+Shift+r", "Control+F5"]) {
        await page.keyboard.press(shortcut);
      }
      assert.equal(await page.evaluate(() => performance.timeOrigin), origin);
      assert.equal((await mqtt()).connection_id, previous);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator(".operator-station").waitFor();
      assert.notEqual(await page.evaluate(() => performance.timeOrigin), origin);
      assert.equal((await mqtt()).profile, "Mock", "Reload must release old MQTT");
      const next = await connect();
      assert.notEqual(next, previous, "A fresh MQTT connection must own the new document");
      const stream = send(bars, 8);
      await page.locator(".main-video.status-playing").waitFor();
      await stream;
      assert((await stats()).frames_completed > 0, "UDP must be reusable after document reload");
      await click("设置");
      await click("视频图传");
      await click("断开图传");
      await startLocalVideo.waitFor();
      await click("数据连接");
      await click("断开并返回演示");
      await page
        .locator(".simulator-settings [role=status]")
        .filter({ hasText: /未连接/ })
        .waitFor();
      await click("关闭面板");
      console.log(
        "PASS desktop shortcut guard, forced reload, MQTT reconnect and fresh UDP decode"
      );
    } finally {
      server.close();
      await new Promise((resolve) => broker.close(resolve));
    }
  };
  try {
    await mkdir(".tmp", { recursive: true });
    await click("设置");
    await click("视频图传");
    await page.getByLabel("图传来源（与数据连接分开选择）").selectOption("simulator");
    await startLocalVideo.click();
    await page.getByRole("button", { name: "断开图传" }).waitFor();
    await click("关闭面板");
    await page.locator(".source-badge").filter({ hasText: "仅图传" }).waitFor();
    assert.equal(
      await page.locator(".hud-vitals,.map-unit").count(),
      0,
      "No synthetic vitals or robots on live video"
    );
    await click("设置");
    await click("链路诊断");
    await click("运行预检");
    await page.locator(".preflight").filter({ hasText: "已跳过本机绑定检查" }).waitFor();
    await click("关闭面板");
    const bars = "simulator/fixtures/color-bars.hevc";
    const video = send(bars, 12);
    await page.locator(".main-video.status-playing").waitFor();
    const geometry = await page.locator(".sight-frame").evaluate((el) => ({
      w: el.getBoundingClientRect().width,
      h: el.getBoundingClientRect().height,
    }));
    assert(
      Math.abs(geometry.w / geometry.h - 16 / 9) < 0.005,
      "Sight stays in the actual picture area"
    );
    const basic = await sample();
    console.log("BARS", basic);
    assert(basic.colors > 10);
    assert.equal(basic.width, 320);
    await click("设置");
    await click("画面与准星");
    await page.locator(".sight-preview canvas").waitFor();
    await page.waitForFunction(() => {
      const c = document.querySelector(".sight-preview canvas");
      return c && c.getContext("2d").getImageData(35, 100, 1, 1).data[3] === 255;
    });
    assert.equal(await page.locator(".profile-setting [role=switch]").count(), 0);
    await click("关闭面板");
    await click("战术地图");
    await page.locator(".main-video.small-feed.status-playing").waitFor();
    await click("返回作战视图");
    await video;
    await page.locator(".main-video.status-stalled").waitFor({ timeout: 5000 });
    const cleared = await sample();
    assert.equal(cleared.colors, 1, "Dropped source must be cleared");
    assert(!(await picture.evaluate((c) => c.classList.contains("visible"))));
    const high = send(pattern || bars, pattern ? 3 : 5);
    await page.locator(".main-video.status-playing").waitFor();
    if (pattern) {
      await page.waitForFunction(() => document.querySelector(".main-video canvas").width === 1920);
      const rates = [];
      await delay(1250);
      for (let i = 0; i < 8; i++) {
        await delay(1050);
        const line = await page.locator(".station-footer").innerText();
        const fps = Number(line.match(/(\d+)\s*FPS/)?.[1]);
        rates.push(fps);
      }
      const HD = await sample();
      assert.equal(HD.height, 1080);
      assert(HD.colors > 100);
      console.log("HD", HD, "rates", rates, "metrics", await stats());
      assert(rates.filter((fps) => fps > 25).length >= 6, "Sustained video playback required");
      await page.screenshot({ path: ".tmp/video-hd.png", scale: "css" });
      await click("设置");
      await click("视频图传");
      console.log("DECODE", await page.locator(".data-grid").innerText());
      await click("关闭面板");
    }
    await high;
    await page.locator(".main-video.status-stalled").waitFor();
    await click("设置");
    await click("视频图传");
    const count = (label) =>
      page
        .locator(".data-grid>div")
        .filter({ has: page.getByText(label, { exact: true }) })
        .locator("b");
    const packets = count("收到分片");
    await packets.filter({ hasText: /^[1-9]/ }).waitFor();
    await page
      .locator("dialog.settings")
      .getByRole("button", { name: "重新接收", exact: true })
      .click();
    await packets.filter({ hasText: /^0$/ }).waitFor();
    assert.equal(await count("重组完成").innerText(), "0");
    assert.equal(await count("视频尺寸").innerText(), "—");
    await click("断开图传");
    await packets.filter({ hasText: "—" }).waitFor();
    console.log("PASS native receiver counters cleared on same-source restart and stop");
    await startLocalVideo.waitFor();
    await click("关闭面板");
    assert(await page.locator(".main-video.status-idle").isVisible());
    if (process.env.CLIENT_DESKTOP_EXE && /tauri\.localhost/.test(page.url()))
      await verifyReload(bars);
    assert.deepEqual(errors, []);
    console.log(
      "PASS native UDP HEVC frame content, switching views, stall clearing, automatic recovery and stop"
    );
  } catch (e) {
    console.error(
      "ERROR",
      errors,
      (await stage.innerText({ timeout: 2000 }).catch(() => "-")).slice(0, 700),
      await page.locator("dialog[open]").allInnerTexts(),
      await stats().catch(() => null)
    );
    throw e;
  } finally {
    if (sender && sender.exitCode === null) sender.kill();
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
