// Whole-match archive validation. Downloads from the same isolated WebView2 as the soak test.
const assert = require("node:assert/strict");
const { mkdtemp, stat } = require("node:fs/promises");
const path = require("node:path");
const { measureMatchClock, assertMatchClock } = require("./check-match-clock.cjs");

async function downloadMatch(browser, page, report) {
  const folder = await mkdtemp(path.resolve(".tmp", "soak-video-"));
  const control = await browser.newBrowserCDPSession();
  const start = performance.now();
  try {
    await control.send("Browser.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: folder,
      eventsEnabled: true,
    });
    let guid, name, finished;
    control.on("Browser.downloadWillBegin", (item) => {
      guid = item.guid;
      name = item.suggestedFilename;
    });
    control.on("Browser.downloadProgress", (item) => {
      if (item.guid === guid && item.state !== "inProgress") finished = item.state;
    });
    await page.getByRole("button", { name: "导出复盘包", exact: true }).click();
    while (!finished && performance.now() - start < 60000) await page.waitForTimeout(100);
    assert.equal(finished, "completed", "Full session export did not complete");
    assert.match(name, /^rmuc-replay-[0-9-]+\.zip$/);
    const file = path.join(folder, name);
    report.exportMs = Math.round(performance.now() - start);
    report.bytes = (await stat(file)).size;
    assert(report.bytes > 1000000);
    console.log("EXPORTED", file, report);
    return file;
  } finally {
    await control.detach();
  }
}

async function validateMatch(page, file, archive, seconds) {
  const click = (name) => page.getByRole("button", { name, exact: true }).click();
  const type = page.locator(".replay-type");
  await type.filter({ hasText: "内置演练" }).waitFor();
  const before = performance.now();
  // WebView2 and the test runner share this local file system. Give Chromium the
  // path rather than copying a match-length archive across the 50 MiB CDP bridge.
  assert(path.isAbsolute(file));
  const control = await page.context().newCDPSession(page);
  try {
    const { root } = await control.send("DOM.getDocument", { depth: 0 });
    const { nodeId } = await control.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: 'input[aria-label="导入遥测文件"]',
    });
    assert(nodeId, "Missing local replay file input");
    await control.send("DOM.setFileInputFiles", { nodeId, files: [file] });
  } finally {
    await control.detach();
  }
  await type.filter({ hasText: "已载入" }).waitFor({ timeout: 60000 });
  const video = page.locator(".compare-screen video");
  await video.waitFor();
  await page.waitForFunction(() => {
    const el = document.querySelector(".compare-screen video");
    return el && el.readyState >= 1 && el.videoWidth > 0 && Number.isFinite(el.duration);
  });
  archive.importMs = Math.round(performance.now() - before);
  assert.equal(await page.locator(".alignment-issue,.replay-log [role=alert]").count(), 0);
  archive.messages = Number((await type.innerText()).match(/已载入\s*(\d+)/)?.[1]);
  assert(archive.messages > 60 * seconds);
  const position = page.getByLabel("复盘时间");
  const offset = Number(await page.getByLabel("视频起点偏移秒").inputValue());
  const span = Number(await position.getAttribute("max"));
  archive.offsetMs = Math.round(offset * 1000);
  archive.telemetryMs = span;
  assert(span >= (seconds - 2) * 1000 && offset >= 0);
  await position.focus();
  await page.keyboard.press("End");
  // Seek into the last section of the imported MP4/WebM, then verify decoded frames advance.
  await click("后退 5 秒");
  await click("后退 5 秒");
  const at = Number(await position.inputValue());
  assert.equal(at, span - 10000);
  const target = at / 1000 - offset;
  await page.waitForFunction(
    (expected) => {
      const v = document.querySelector(".compare-screen video");
      return v && !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - expected) < 0.1;
    },
    target,
    { timeout: 15000 }
  );
  const first = await video.evaluate((el) => ({
    width: el.videoWidth,
    height: el.videoHeight,
    duration: el.duration,
    at: el.currentTime,
    decoded: el.getVideoPlaybackQuality().totalVideoFrames,
  }));
  assert.equal(first.width, 1920);
  assert.equal(first.height, 1080);
  assert(first.duration >= seconds - 4);
  await click("继续复盘");
  await page.waitForFunction(
    ({ at, decoded }) => {
      const v = document.querySelector(".compare-screen video");
      return (
        v && v.currentTime > at + 0.6 && v.getVideoPlaybackQuality().totalVideoFrames > decoded + 3
      );
    },
    first,
    { timeout: 12000 }
  );
  await click("暂停复盘");
  const last = await video.evaluate((el) => el.currentTime);
  archive.videoMs = Math.round(first.duration * 1000);
  archive.resolution = [first.width, first.height];
  archive.seekMs = Math.round(first.at * 1000);
  archive.advancedMs = Math.round((last - first.at) * 1000);
  archive.pausedDriftMs = Math.round(
    Math.abs(last * 1000 + archive.offsetMs - Number(await position.inputValue()))
  );
  assert(archive.pausedDriftMs < 350);
  await page.screenshot({ path: ".tmp/soak-video-tail.png" });
  archive.clock = await measureMatchClock(file);
  console.log("CLOCK", archive.clock);
  assertMatchClock(archive.clock, seconds);
  console.log("PASS archive imported, game clock, seek at end and synchronized playback", archive);
}

module.exports = { downloadMatch, validateMatch };
