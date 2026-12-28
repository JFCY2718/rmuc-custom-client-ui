// Load the three exact files provided for first-time training, in a separate WebView2 profile.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const browser = await chromium.connectOverCDP(
    process.env.CLIENT_CDP_URL || "http://127.0.0.1:9223"
  );
  const file = (source, installed) =>
    process.env.RMUC_PORTABLE
      ? path.join(process.env.RMUC_PORTABLE, "示例", installed)
      : path.resolve("simulator/fixtures", source);
  const failures = [];
  try {
    const page = browser
      .contexts()
      .flatMap((context) => context.pages())
      .find((item) => item.url().includes("tauri.localhost"));
    assert(page);
    page.setDefaultTimeout(10000);
    page.on("pageerror", (error) => failures.push(error.message));
    const input = (name) => page.getByLabel(name, { exact: true });
    const click = (name) => page.getByRole("button", { name, exact: true }).click();
    await click("设置");
    await click("画面与准星");
    await input("画面方案文件").setInputFiles(file("example-display.json", "青色十字.json"));
    await page.locator(".hud-import").filter({ hasText: "青色" }).waitFor();
    await click("应用画面方案");
    assert.equal(await input("准星宽度").inputValue(), "20");
    await click("自定义数据");
    await input("导入自定义数据布局").setInputFiles(
      file("example-byte-layout.json", "模拟字节布局.json")
    );
    await page
      .getByRole("region", { name: "核对自定义数据布局" })
      .filter({ hasText: "帧序号" })
      .waitFor();
    assert.equal(await input("字段 1 标签").count(), 0);
    await click("应用数据布局");
    await click("关闭面板");
    await page.locator(".reticle.cross").waitFor();
    await page.locator(".byte-hud").filter({ hasText: "协议标记" }).waitFor();
    await click("赛事复盘");
    await input("导入遥测文件").setInputFiles(file("sample-replay.zip", "示例复盘.zip"));
    await page.locator(".replay-type").filter({ hasText: "已载入" }).waitFor();
    const video = page.locator(".compare-screen video");
    await video.waitFor();
    assert.equal(await page.locator(".alignment-issue,.replay-log [role=alert]").count(), 0);
    await click("继续复盘");
    await page.waitForFunction(() => {
      const v = document.querySelector(".compare-screen video");
      return (
        v &&
        v.videoWidth === 1920 &&
        v.videoHeight === 1080 &&
        v.currentTime > 0.3 &&
        v.duration > 18
      );
    });
    await click("暂停复盘");
    await page.screenshot({ path: ".tmp/replay-example.png" });
    assert((await page.locator(".replay-log .events-log button").count()) >= 2);
    await click("查看数据趋势");
    await page.locator(".trend-extrema").filter({ hasText: "38" }).waitFor();
    await page.getByRole("button", { name: /最低/ }).click();
    const t = Number(await input("复盘时间").inputValue());
    assert(t > 5500 && t < 16000, "Expected the example HP minimum during the middle of the clip");
    assert.deepEqual(failures, []);
    console.log(
      "PASS shared crosshair, byte layout and 1080p training archive with timeline events and minimum HP"
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
