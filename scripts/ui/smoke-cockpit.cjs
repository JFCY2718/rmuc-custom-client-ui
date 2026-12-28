// Inspect the real layout in WebView2 at representative effective Windows
// viewport sizes. Capturing an image is intentionally outside timing tests.
const { desktop, until, delay, neutral, assert } = require("./control-desktop.cjs");
const { startVideo, checkVideoPort } = require("./soak-driving.cjs");
const path = require("node:path");

function checkGeometry() {
  const bounds = (selector) => {
    const e = document.querySelector(selector);
    if (!e || !e.getBoundingClientRect().width || !e.getBoundingClientRect().height) return;
    const { x, y, width, height } = e.getBoundingClientRect();
    return { x, y, width, height };
  };
  const issues = [];
  const overlap = (s, t) => {
    const a = bounds(s),
      b = bounds(t);
    if (
      a &&
      b &&
      Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 &&
      Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1
    )
      issues.push(s + " overlaps " + t);
  };
  const inside = (selector) => {
    const b = bounds(selector);
    if (
      b &&
      (b.x < -0.5 ||
        b.y < -0.5 ||
        b.x + b.width > innerWidth + 1 ||
        b.y + b.height > innerHeight + 1)
    )
      issues.push(selector + " offscreen");
  };
  for (const other of [
    ".bearing",
    ".role-hud",
    ".byte-hud",
    ".camera-notices",
    ".sight-frame .reticle",
    ".pilot-badge",
  ]) {
    overlap(".pilot-live", other);
  }
  for (const selector of [
    ".input-deck",
    ".pilot-live",
    ".focus-controls",
    ".source-badge",
    ".pilot-arm",
    ".pilot-start",
    ".command-trigger",
    ".station-footer",
    ".resources",
    ".event-preview",
  ]) {
    inside(selector);
  }
  for (const selector of [".pilot-live", ".input-deck", ".operator-deck"]) {
    const e = document.querySelector(selector);
    if (
      e &&
      e.clientWidth > 0 &&
      (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2)
    )
      issues.push(selector + " content overflow");
  }
  return {
    issues,
    width: innerWidth,
    height: innerHeight,
    pilot: bounds(".pilot-live"),
    desk: bounds(".input-deck"),
  };
}

desktop(async ({ page, click, close, arm, connect, snap, disconnect }) => {
  const cdp = await page.context().newCDPSession(page);
  const root = path.resolve(process.env.RMUC_TRAINING || ".tmp/portable-training");
  const peer = await connect({ id: 6 });
  const settings = page.locator("dialog.settings");
  let video;
  const issues = [];
  try {
    await click("设置");
    await click("视频图传");
    await settings.getByLabel("图传来源（与数据连接分开选择）").selectOption("simulator");
    await checkVideoPort();
    await settings.getByRole("button", { name: "连接本地图传", exact: true }).click();
    await settings.getByRole("button", { name: "断开图传", exact: true }).waitFor();
    await close();
    video = await startVideo(root, 90);
    await page.locator(".main-video.status-playing").waitFor();
    await page
      .locator(".station-footer")
      .filter({ hasText: /1920\s*×\s*1080.*[1-9]\d\s*FPS/ })
      .waitFor();
    for (const [width, height, focus] of [
      [1280, 720, false],
      [1920, 1080, false],
      [900, 580, false],
      [1280, 720, true],
      [1366, 768, false],
    ]) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await delay(150);
      const name = width + (focus ? "-focus" : "");
      await arm({ keyboard: true, vision: "camera", shot: "cockpit-arm-" + name });
      if (focus) await page.keyboard.press("z");
      await delay(130);
      const before = await page.evaluate(checkGeometry);
      // Capturing a 4K compositor surface can stall the renderer long enough
      // to invalidate an otherwise fresh authorization. Inspect pre-drive
      // geometry directly, then only capture after peer verification.
      await page
        .locator(".pilot-start")
        .filter({ hasText: "启动键鼠" })
        .waitFor({ state: "attached" });
      await delay(150);
      const n = peer.packets.length;
      await page.keyboard.press("F8");
      await page.locator(".operator-station[data-driving]").waitFor();
      for (const key of ["w", "Shift", "a"]) await page.keyboard.down(key);
      await page.mouse.down({ button: "left" });
      await until(
        () =>
          peer.packets
            .slice(n)
            .some((p) => p.data.keyboard_value === 21 && p.data.left_button_down),
        "confirmed live input"
      );
      await delay(500);
      const after = await page.evaluate(checkGeometry);
      assert.equal(await page.locator(".footer-shortcuts").getByText("事件记录").count(), 0);
      assert(after.pilot);
      assert.equal(!!after.desk, !focus);
      console.log("HUD", name, JSON.stringify(before.issues), JSON.stringify(after));
      if (before.issues.length || after.issues.length) issues.push({ name, before, after });
      await snap("cockpit-live-" + name);
      await page.keyboard.press("F10");
      await page.mouse.up({ button: "left" });
      for (const key of ["w", "Shift", "a"]) await page.keyboard.up(key);
      await until(
        async () => !(await page.evaluate(() => !!document.pointerLockElement)),
        "unlocked"
      );
      if (focus) await page.keyboard.press("z");
      await page.locator(".pilot-arm:not(.granted)").waitFor();
      await delay(180);
      assert.deepEqual(peer.packets.at(-1).data, neutral);
    }
    await cdp.send("Emulation.clearDeviceMetricsOverride");
    await cdp.detach();
    await arm({ keyboard: true, vision: "camera" });
    await page.keyboard.press("F8");
    await page.locator(".operator-station[data-driving]").waitFor();
    await page.keyboard.press("Escape");
    await page.locator(".pilot-arm.granted").waitFor();
    await delay(250);
    assert.deepEqual(peer.packets.at(-1).data, neutral);
    const total = peer.packets.length;
    await video.stop();
    video = undefined;
    await page.locator(".pilot-arm:not(.granted)").waitFor();
    assert.equal(peer.packets.length, total);
    video = await startVideo(root, 30);
    await page.locator(".main-video.status-playing").waitFor();
    await delay(800);
    assert.equal(peer.packets.length, total);
    assert(await page.locator(".pilot-arm:not(.granted)").isVisible());
    console.log(
      "PASS loss of same-source video after Esc revokes standby authority; resuming never starts drive"
    );
    await arm({ keyboard: true, vision: "camera" });
    await click("设置");
    await click("视频图传");
    await settings.getByRole("button", { name: "断开图传", exact: true }).click();
    await close();
    await page.locator(".pilot-arm:not(.granted)").waitFor();
    await video.stop();
    video = undefined;
    assert.equal(peer.packets.length, total);
    console.log("PASS stopping a bound camera before F8 also revokes the grant");
    await disconnect();
    assert.deepEqual(issues, []);
    console.log("PASS desktop cockpit geometry, four sizes plus focus mode");
  } finally {
    if (video) await video.stop();
  }
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
