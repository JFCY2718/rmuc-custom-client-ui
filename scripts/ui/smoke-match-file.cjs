// Reopen a match exported by the standalone benchmark in a fresh desktop process.
const { chromium } = require("playwright");
const path = require("node:path");
const { stat, writeFile } = require("node:fs/promises");
const assert = require("node:assert/strict");
const { validateMatch } = require("./soak-archive.cjs");
(async () => {
  assert(process.env.RMUC_BENCH_ARCHIVE, "Set RMUC_BENCH_ARCHIVE to a test:soak match ZIP");
  const file = path.resolve(process.env.RMUC_BENCH_ARCHIVE);
  const data = { bytes: (await stat(file)).size };
  const browser = await chromium.connectOverCDP(process.env.CLIENT_CDP_URL);
  const page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => p.url().includes("tauri.localhost"));
  const errors = [];
  try {
    assert(page);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.getByRole("button", { name: "赛事复盘", exact: true }).click();
    await validateMatch(page, file, data, Number(process.env.SOAK_SECONDS || 420));
    assert.deepEqual(errors, []);
    await writeFile(".tmp/last-import.json", JSON.stringify(data, null, 2));
  } catch (e) {
    if (page) await page.screenshot({ path: ".tmp/readback-failure.png" }).catch(() => {});
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
