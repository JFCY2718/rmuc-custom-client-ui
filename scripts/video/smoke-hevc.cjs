const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { mkdir } = require("node:fs/promises");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.connectOverCDP(
    process.env.CLIENT_CDP_URL || "http://127.0.0.1:9223"
  );
  const page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => /localhost:5173|tauri\.localhost/.test(p.url()));
  assert(page, "Tauri WebView2 page missing");
  if (await page.getByRole("button", { name: "设置", exact: true }).isVisible()) {
    await page.getByRole("button", { name: "设置", exact: true }).click();
    await page.getByRole("button", { name: "工作台", exact: true }).click();
    await page.getByRole("button", { name: "进入工作台 ↗" }).click();
  }
  const panel = page.getByRole("region", { name: "本地 HEVC 视频" });
  if (!(await panel.isVisible()))
    await page.getByText("视频面板（本地 HEVC / Dry Run）", { exact: true }).click();
  if (await panel.getByRole("button", { name: "停止视频" }).isEnabled()) {
    await panel.getByRole("button", { name: "停止视频" }).click();
    await page.waitForFunction(
      () =>
        document.querySelector('[aria-label="本地 HEVC 视频"] [role="status"]').textContent ===
        "已停止"
    );
  }
  const send = () =>
    new Promise((resolve, reject) => {
      const child = spawn(
        process.env.PYTHON_BIN || "python",
        ["-B", "simulator/video_sender.py", "--loops", "20"],
        { cwd: process.cwd(), windowsHide: true }
      );
      child.on("error", reject);
      child.on("exit", (code) =>
        code === 0 ? resolve() : reject(new Error(`sender exit ${code}`))
      );
    });
  const waitForPicture = async () => {
    await page.waitForFunction(
      () => {
        const node = document.querySelector('[aria-label="本地 HEVC 视频"] [role="status"]');
        return node && /正在显示.*320×180.*已显示 [1-9]/.test(node.textContent);
      },
      undefined,
      { timeout: 15000 }
    );
  };
  try {
    await panel.getByRole("button", { name: "启动本地视频" }).click();
    await page.waitForFunction(() =>
      document
        .querySelector('[aria-label="本地 HEVC 视频"] [role="status"]')
        .textContent.includes("等待带参数集")
    );
    const sending = send();
    await waitForPicture();
    const pixels = await panel.locator("canvas").evaluate((canvas) => {
      const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set();
      for (let i = 0; i < data.length; i += 400)
        colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
      return colors.size;
    });
    assert(pixels > 20, `Expected a real test pattern, got ${pixels} colors`);
    await mkdir(".tmp", { recursive: true });
    await panel.screenshot({ path: ".tmp/video-smoke.png" });
    console.log("LIVE", await panel.getByRole("status").innerText());
    console.log("COLORS", pixels);
    await sending;
    await page.waitForFunction(() =>
      document
        .querySelector('[aria-label="本地 HEVC 视频"] [role="status"]')
        .textContent.includes("视频中断")
    );
    console.log("STALL", await panel.getByRole("status").innerText());
    await panel.getByRole("button", { name: "停止视频" }).click();
    await page.waitForFunction(
      () =>
        document.querySelector('[aria-label="本地 HEVC 视频"] [role="status"]').textContent ===
        "已停止"
    );
    await panel.getByRole("button", { name: "启动本地视频" }).click();
    await page.waitForFunction(() =>
      document
        .querySelector('[aria-label="本地 HEVC 视频"] [role="status"]')
        .textContent.includes("等待带参数集")
    );
    const secondSend = send();
    await waitForPicture();
    console.log("RESTART", await panel.getByRole("status").innerText());
    await secondSend;
    await panel.getByRole("button", { name: "停止视频" }).click();
    await page.waitForFunction(
      () =>
        document.querySelector('[aria-label="本地 HEVC 视频"] [role="status"]').textContent ===
        "已停止"
    );
  } finally {
    if (await panel.getByRole("button", { name: "停止视频" }).isEnabled())
      await panel.getByRole("button", { name: "停止视频" }).click();
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
