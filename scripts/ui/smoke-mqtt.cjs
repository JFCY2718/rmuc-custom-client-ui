const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { mkdir } = require("node:fs/promises");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.connectOverCDP(
    process.env.CLIENT_CDP_URL || "http://127.0.0.1:9223"
  );
  const page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => /localhost:5173|127\.0\.0\.1:5173|tauri\.localhost/.test(p.url()));
  assert(page, "Start an isolated Tauri client with the configured CDP port");
  page.setDefaultTimeout(7000);
  let broker;
  async function stopBroker() {
    if (broker && broker.exitCode === null) {
      const ended = once(broker, "exit");
      broker.kill();
      await ended;
    }
    broker = undefined;
  }
  async function startBroker(args = []) {
    broker = spawn(process.execPath, ["simulator/mqtt-simulator.mjs", "--port", "18884", ...args], {
      cwd: process.cwd(),
      windowsHide: true,
    });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Test broker startup timed out")), 10000);
      broker.stdout.on("data", (chunk) => {
        if (chunk.toString().includes("READY")) {
          clearTimeout(timer);
          resolve();
        }
      });
      broker.stderr.on("data", (chunk) => process.stderr.write(chunk));
      broker.once("error", reject);
      broker.once("exit", (code) => {
        clearTimeout(timer);
        reject(new Error("Broker exited " + code));
      });
    });
  }
  const settings = () => page.getByRole("dialog", { name: "客户端设置" });
  const panel = () => page.getByRole("region", { name: "数据连接" });
  async function openSettings() {
    if (!(await settings().isVisible()))
      await page.getByRole("button", { name: "设置", exact: true }).click();
  }
  async function closeSettings() {
    await settings().getByRole("button", { name: "关闭面板" }).click();
  }
  async function disconnect() {
    await openSettings();
    const b = panel().getByRole("button", { name: "断开并返回演示" });
    if (await b.isEnabled()) await b.click();
  }
  async function connect() {
    await openSettings();
    await panel().getByLabel("通信协议").selectOption("2026");
    await panel().getByLabel("数据来源").selectOption("simulator");
    await panel().getByLabel("Broker 端口").fill("18884");
    await panel().getByLabel("己方颜色").selectOption("red");
    await panel().getByLabel("当前连接机器人").selectOption("hero");
    await panel().getByRole("button", { name: "连接本机 MQTT", exact: true }).click();
    await panel()
      .getByRole("status")
      .filter({ hasText: /MQTT 已连接.*收包 [1-9]/ })
      .waitFor({ timeout: 15000 });
  }
  async function command(expected) {
    await closeSettings();
    await page.getByRole("button", { name: /^指令联调/ }).click();
    const loop = page.getByRole("region", { name: "MQTT 指令回环" });
    await loop.getByRole("button", { name: "发送联调指令", exact: true }).click();
    await loop.getByRole("button", { name: "确认发送到本机模拟器" }).click();
    await loop.getByRole("log").filter({ hasText: expected }).waitFor({ timeout: 8000 });
    await page.getByRole("dialog").getByRole("button", { name: "关闭面板" }).click();
    await openSettings();
  }
  try {
    await disconnect();
    await startBroker();
    await connect();
    await closeSettings();
    await page
      .getByRole("region", { name: "比赛状态" })
      .getByText("1450", { exact: false })
      .waitFor();
    assert.match(await page.getByRole("region", { name: "比赛状态" }).innerText(), /1234/);
    assert.match(await page.getByRole("region", { name: "比赛状态" }).innerText(), /比赛进行中/);
    assert.match(await page.getByRole("region", { name: "所选机器人遥测" }).innerText(), /97/);
    assert.match(await page.getByRole("region", { name: "所选机器人遥测" }).innerText(), /250/);
    await openSettings();
    await command("模拟器确认成功");
    const before = Number((await panel().getByRole("status").innerText()).match(/收包 (\d+)/)[1]);
    await stopBroker();
    await panel()
      .getByRole("status")
      .filter({ hasText: "MQTT 已断开" })
      .waitFor({ timeout: 10000 });
    await startBroker();
    await panel()
      .getByRole("status")
      .filter({ hasText: "MQTT 已连接" })
      .waitFor({ timeout: 20000 });
    await page.waitForFunction((before) => {
      const p = document.querySelector('[aria-label="数据连接"] [role=status]');
      return Number(p.textContent.match(/收包 (\d+)/)[1]) > before + 5;
    }, before);
    console.log(
      "PASS native MQTT receipt, V2 projection, command ACK and broker restart/resubscribe"
    );
    await disconnect();
    await stopBroker();
    await startBroker(["--ack", "reject", "--malformed-every", "10"]);
    await connect();
    await command("模拟器拒绝");
    await panel()
      .getByRole("status")
      .filter({ hasText: /异常 [1-9]/ })
      .waitFor();
    console.log("PASS malformed packets are counted and valid packets continue; negative ACK");
    await disconnect();
    await stopBroker();
    await startBroker(["--ack", "drop"]);
    await connect();
    await command("回执超时，执行结果未知");
    console.log("PASS missing command ACK is reported as unknown");
    await disconnect();
    await stopBroker();
    await startBroker(["--pause-after", "3"]);
    await connect();
    await closeSettings();
    await page.getByText("遥测已过期 · 数值暂不可用").waitFor({ timeout: 10000 });
    assert.match(await page.getByRole("region", { name: "所选机器人遥测" }).innerText(), /—/);
    await openSettings();
    await disconnect();
    await stopBroker();
    console.log("PASS stale telemetry masking and explicit disconnect");
    await startBroker();
    await connect();
    await closeSettings();
    await page
      .getByRole("region", { name: "比赛状态" })
      .getByText("1450", { exact: false })
      .waitFor();
    await page
      .getByRole("region", { name: "所选机器人遥测" })
      .getByText("250", { exact: false })
      .waitFor();
    await mkdir(".tmp", { recursive: true });
    await page.screenshot({ path: ".tmp/mqtt-station.png" });
  } finally {
    if (await page.locator("dialog.commands[open]").count()) await page.keyboard.press("Escape");
    await disconnect().catch(() => {});
    await closeSettings().catch(() => {});
    await stopBroker();
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
