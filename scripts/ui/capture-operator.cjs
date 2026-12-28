// Capture the actual production UI. No image composition or remote assets.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { mkdir } = require("node:fs/promises");
(async () => {
  const url = new URL(process.env.OPERATOR_URL);
  assert(["127.0.0.1", "localhost"].includes(url.hostname));
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1600, height: 900 },
      reducedMotion: "reduce",
      locale: "zh-CN",
    });
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.message));
    const click = (name) => page.getByRole("button", { name, exact: true }).first().click();
    const capture = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: "docs/images/" + name + "-2027.png",
        animations: "disabled",
        fullPage: true,
      });
    };
    await mkdir("docs/images", { recursive: true });
    await page.goto(url.href, { waitUntil: "networkidle" });
    await page.locator(".training-shot").evaluate((img) => img.decode());
    await page.mouse.move(0, 0);
    await capture("operator");
    await click("战术地图");
    await click("本地标记");
    await page.locator(".battle-map").focus();
    for (const key of [
      "Shift+ArrowRight",
      "Shift+ArrowRight",
      "Shift+ArrowUp",
      "Shift+ArrowUp",
      "Shift+ArrowUp",
      "Enter",
    ])
      await page.keyboard.press(key);
    await page.mouse.move(0, 0);
    await page.getByRole("button", { name: "标记指令" }).waitFor();
    await capture("map");
    await click("赛事复盘");
    await click("查看数据趋势");
    await page.getByRole("button", { name: /最低/ }).click();
    await click("热量");
    await page.mouse.move(0, 0);
    await page.locator(".replay-log button.current").filter({ hasText: "05:20" }).waitFor();
    await capture("review");
    await click("结束复盘");
    await click("设置");
    await click("画面与准星");
    await page.mouse.move(0, 0);
    await capture("display");
    assert.deepEqual(failures, []);
    console.log("PASS captured offline operator, tactical, review and display panels");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
