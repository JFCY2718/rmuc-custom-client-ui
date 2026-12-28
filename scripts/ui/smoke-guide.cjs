// Test the HTML guide from disk. Only user-clicked external links are allowed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { mkdir } = require("node:fs/promises");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  const file = process.env.RMUC_PORTABLE
    ? path.join(process.env.RMUC_PORTABLE, "使用指南.html")
    : path.resolve("docs/guide/terminal-2027.html");
  const unexpected = [];
  try {
    const page = await browser.newPage();
    await page.route(/^https?:/, (route) => {
      unexpected.push(route.request().url());
      return route.abort();
    });
    page.on("pageerror", (error) => unexpected.push(error.message));
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(async () =>
      Promise.all(
        Array.from(document.images, (img) => {
          img.loading = "eager";
          return img.decode();
        })
      )
    );
    assert.deepEqual(
      await page
        .locator("figure img")
        .evaluateAll((imgs) => imgs.map((img) => img.alt.trim() && img.src.split("/").pop())),
      [
        "operator",
        "loopback",
        "takeover",
        "driving",
        "submission",
        "air",
        "map",
        "display",
        "review",
        "connection",
      ].map((name) => name + "-2027.png")
    );
    const controls = page.locator("#controls");
    for (const text of ["指令与键鼠", "F8", "Esc", "F10", "指令", "独立画面"]) {
      assert((await controls.innerText()).includes(text), "Missing operator instruction " + text);
    }
    assert.equal(await controls.locator('a[href$="#drive"]').count(), 1);
    assert((await page.locator("#field").innerText()).includes("裁判系统（比赛控制）"));
    assert.deepEqual(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll('a[href^="#"]'))
          .map((a) => a.hash)
          .filter((h) => !document.querySelector(h))
      ),
      []
    );
    await mkdir(".tmp", { recursive: true });
    for (const [width, height] of [
      [1600, 900],
      [1200, 700],
      [1024, 768],
      [820, 560],
      [430, 900],
      [320, 600],
    ]) {
      await page.setViewportSize({ width, height });
      const layout = await page.evaluate(() => ({
        fit: document.documentElement.scrollWidth <= innerWidth + 1,
        good: [...document.images].every(
          (img) => img.naturalWidth >= 1280 && img.closest("a").href === img.src
        ),
        hidden: [...document.querySelectorAll("code,dd,a,article,li")]
          .filter((el) => el.offsetWidth > 0 && el.getBoundingClientRect().right > innerWidth + 2)
          .map((el) => el.innerText.substring(0, 80)),
      }));
      assert.deepEqual(
        layout,
        { fit: true, good: true, hidden: [] },
        "Unexpected guide layout at " + width + ": " + JSON.stringify(layout)
      );
      if (width === 1600 || width === 430)
        await page.screenshot({ path: ".tmp/guide-" + width + ".png" });
    }
    await page.locator('nav a[href="#help"]').click();
    const item = page.locator("details").last();
    await item.locator("summary").click();
    assert(await item.locator("p").isVisible());
    assert.deepEqual(unexpected, []);
    console.log(
      "PASS standalone offline handbook, local screenshots, navigation, expandable help and six widths"
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
