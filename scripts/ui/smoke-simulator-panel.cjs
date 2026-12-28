// Requires an isolated Tauri client with CDP. Only the loopback peers created here are used.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { mkdir } = require("node:fs/promises");
const assert = require("node:assert/strict");

(async () => {
  const { unusedPort } = await import("../test/loopback.mjs");
  const allocated = new Set();
  async function freePort() {
    const port = await unusedPort(allocated);
    allocated.add(port);
    return port;
  }
  const native = await chromium.connectOverCDP(
    process.env.CLIENT_CDP_URL || "http://127.0.0.1:9225"
  );
  const client = native
    .contexts()
    .flatMap((context) => context.pages())
    .find((page) => /tauri\.localhost|localhost:5173/.test(page.url()));
  assert(client, "Start an isolated Tauri client with CDP enabled");
  client.setDefaultTimeout(12000);
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  const web = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  web.setDefaultTimeout(10000);
  const errors = [];
  web.on("pageerror", (error) => errors.push("panel: " + error.message));
  client.on("pageerror", (error) => errors.push("desktop: " + error.message));
  let processHandle;
  let output = "";
  const settings = client.getByRole("dialog", { name: "客户端设置" });
  const connection = client.getByRole("region", { name: "数据连接" });
  const telemetry = client.getByRole("region", { name: "所选机器人遥测" });
  const match = client.getByRole("region", { name: "比赛状态" });
  const field = (name) => web.locator('[name="' + name + '"]');
  const openSettings = async () => {
    if (!(await settings.isVisible()))
      await client.getByRole("button", { name: "设置", exact: true }).click();
    await settings.getByRole("button", { name: "数据连接", exact: true }).click();
  };
  const closeDialog = () =>
    client.getByRole("dialog").getByRole("button", { name: "关闭面板" }).click();
  const disconnect = async () => {
    await client.keyboard.press("Escape");
    await openSettings();
    const button = connection.getByRole("button", { name: "断开并返回演示" });
    if (await button.isEnabled()) await button.click();
  };
  const stop = async () => {
    if (processHandle && processHandle.exitCode === null) {
      const exited = once(processHandle, "exit");
      processHandle.kill();
      let timer;
      try {
        await Promise.race([
          exited,
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("Owned simulator did not stop")), 5000);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    }
    processHandle = undefined;
  };
  const start = async (season, port, webPort, team, robot) => {
    output = "";
    await new Promise((resolve, reject) => {
      const script = season === 2027 ? "simulator/mqtt-2027.mjs" : "simulator/mqtt-simulator.mjs";
      processHandle = spawn(
        process.execPath,
        [
          script,
          "--port",
          String(port),
          "--web-port",
          String(webPort),
          "--team",
          team,
          "--robot",
          String(robot),
        ],
        { cwd: process.cwd(), windowsHide: true }
      );
      const timer = setTimeout(
        () => reject(new Error("Simulator startup timeout: " + output)),
        10000
      );
      processHandle.stdout.on("data", (chunk) => {
        output = (output + chunk).slice(-30000);
        if (output.includes("READY") && output.includes("CONTROL http://127.0.0.1:" + webPort)) {
          clearTimeout(timer);
          resolve();
        }
      });
      processHandle.stderr.on("data", (chunk) => {
        output += chunk;
        process.stderr.write(chunk);
      });
      processHandle.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      processHandle.once("exit", (code) => {
        clearTimeout(timer);
        reject(new Error("Simulator exited: " + code));
      });
    });
  };
  const apply = async () => {
    const [response] = await Promise.all([
      web.waitForResponse(
        (response) =>
          response.url().endsWith("/api/state") && response.request().method() === "POST"
      ),
      web.getByRole("button", { name: "应用数据与故障设置", exact: true }).click(),
    ]);
    assert.equal(response.status(), 200, await response.text());
    return response;
  };
  const command = async (season, id, expected) => {
    await client.getByRole("button", { name: /^指令联调/ }).click();
    const dialog = client.getByRole("dialog", { name: "指令联调", exact: true });
    if (season === 2027) {
      await dialog.getByRole("button", { name: "哨兵控制", exact: true }).click();
      await dialog.getByLabel("哨兵指令").selectOption(String(id));
    } else
      await dialog
        .getByRole("region", { name: "MQTT 指令回环" })
        .getByRole("combobox")
        .selectOption(String(id));
    await dialog.getByRole("button", { name: "发送联调指令", exact: true }).click();
    await dialog.getByRole("button", { name: "确认发送到本机模拟器", exact: true }).click();
    await dialog.getByRole("log").filter({ hasText: expected }).waitFor({ timeout: 9000 });
    await closeDialog();
  };
  try {
    await mkdir(".tmp", { recursive: true });
    for (const season of [2026, 2027]) {
      const port = await freePort(),
        webPort = await freePort();
      const team = season === 2027 ? "blue" : "red";
      const robot = season === 2027 ? 7 : 3;
      const role = season === 2027 ? "sentry" : "infantry1";
      const label = season === 2027 ? "查看哨兵状态" : "查看步兵 1状态";
      console.log("CHECK", season, "MQTT", port, "HTTP", webPort);
      await start(season, port, webPort, team, robot);
      await web.setViewportSize({ width: 1280, height: 900 });
      await web.goto("http://127.0.0.1:" + webPort);
      await web.getByRole("status").filter({ hasText: "发送中" }).waitFor();
      await web
        .locator("#identity")
        .filter({
          hasText: new RegExp(
            (team === "blue" ? "蓝方" : "红方") +
              ".*机器人 " +
              (robot + (team === "blue" ? 100 : 0)) +
              ".*" +
              port
          ),
        })
        .waitFor();
      await disconnect();
      await connection.getByLabel("通信协议").selectOption(String(season));
      await connection.getByLabel("数据来源").selectOption("simulator");
      await connection.getByLabel("Broker 端口").fill(String(port));
      await connection.getByLabel("己方颜色").selectOption(team);
      await connection.getByLabel("当前连接机器人").selectOption(role);
      await connection.getByRole("button", { name: "连接本机 MQTT", exact: true }).click();
      await connection
        .getByRole("status")
        .filter({ hasText: /MQTT 已连接.*收包 [1-9]/ })
        .waitFor({ timeout: 15000 });
      await closeDialog();
      const selected = client.getByRole("button", { name: label, exact: true });
      if ((await selected.getAttribute("aria-pressed")) !== "true") await selected.click();
      await field("health").fill("123");
      await field("heat").fill("99");
      await field("ammo").fill("42");
      await field("economy").fill("777");
      await field("stage").selectOption("1");
      await apply();
      await selected.filter({ hasText: "123" }).waitFor();
      await telemetry.filter({ hasText: /777/ }).waitFor();
      assert.match(await telemetry.innerText(), /99/);
      assert.match(await telemetry.innerText(), /42/);
      await match.filter({ hasText: "准备阶段" }).waitFor();
      // Incoming polling must preserve draft text. Applying one edited field must
      // not overwrite unrelated values with an older form snapshot.
      await field("economy").fill("778");
      await web.waitForResponse(
        (response) => response.url().endsWith("/api/state") && response.request().method() === "GET"
      );
      assert.equal(await field("economy").inputValue(), "778");
      const edited = await apply();
      assert.deepEqual(edited.request().postDataJSON(), { economy: 778 });
      await telemetry.filter({ hasText: /778/ }).waitFor();
      await field("economy").fill("777");
      await apply();
      await telemetry.filter({ hasText: /777/ }).waitFor();
      await web.getByRole("button", { name: "暂停遥测", exact: true }).click();
      await web.getByRole("status").filter({ hasText: "已暂停" }).waitFor();
      await client
        .getByText("遥测已过期 · 数值暂不可用", { exact: true })
        .waitFor({ timeout: 8000 });
      assert.match(await telemetry.innerText(), /—/);
      await web.getByRole("button", { name: "恢复遥测", exact: true }).click();
      await telemetry.filter({ hasText: /777/ }).waitFor();
      await field("ack").selectOption("reject");
      await field("malformedEvery").fill("1");
      await apply();
      await command(season, 8, "模拟器拒绝");
      await openSettings();
      await connection
        .getByRole("status")
        .filter({ hasText: /异常 [1-9]/ })
        .waitFor();
      await closeDialog();
      if (season === 2027) {
        const [response] = await Promise.all([
          web.waitForResponse(
            (response) =>
              response.url().endsWith("/api/state") && response.request().method() === "POST"
          ),
          web.getByRole("button", { name: "回执超时", exact: true }).click(),
        ]);
        assert.equal(response.status(), 200);
        assert.deepEqual(response.request().postDataJSON(), { ack: "drop" });
      } else {
        await field("ack").selectOption("drop");
        await apply();
      }
      await command(season, 9, "回执超时，执行结果未知");
      await web.getByRole("button", { name: "恢复默认", exact: true }).click();
      await telemetry.filter({ hasText: /250/ }).waitFor();
      await match.filter({ hasText: "比赛进行中" }).waitFor();
      assert.equal(await field("heat").inputValue(), "");
      assert.equal(await field("malformedEvery").inputValue(), "0");
      assert.equal(await field("ack").inputValue(), "success");
      // Real HTTP validation failures must preserve the previous simulator state.
      const invalid = await web.evaluate(async () => {
        const before = await (await fetch("/api/state")).json();
        const response = await fetch("/api/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ health: -1 }),
        });
        const error = await response.json();
        const after = await (await fetch("/api/state")).json();
        return { status: response.status, error, before: before.health, after: after.health };
      });
      assert.equal(invalid.status, 400);
      assert.match(invalid.error.error, /health/i);
      assert.equal(invalid.after, invalid.before);
      await web.screenshot({ path: ".tmp/simulator-panel-" + season + ".png", fullPage: true });
      await web.setViewportSize({ width: 390, height: 844 });
      assert(
        await web.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        season + " panel must fit mobile width"
      );
      await web.screenshot({
        path: ".tmp/simulator-panel-" + season + "-mobile.png",
        fullPage: true,
      });
      // Stop only our peer: the browser must disable writes, and the desktop must
      // invalidate telemetry. Restart the same peer and verify recovery on both ends.
      await stop();
      await web
        .getByRole("alert")
        .filter({ hasText: "模拟器连接已断开" })
        .waitFor({ timeout: 8000 });
      assert(
        await web.getByRole("button", { name: "应用数据与故障设置", exact: true }).isDisabled()
      );
      await openSettings();
      await connection
        .getByRole("status")
        .filter({ hasText: /MQTT 已断开/ })
        .waitFor({ timeout: 8000 });
      await start(season, port, webPort, team, robot);
      await web.getByRole("status").filter({ hasText: "发送中" }).waitFor({ timeout: 8000 });
      await connection
        .getByRole("status")
        .filter({ hasText: /MQTT 已连接.*重连 [1-9]/ })
        .waitFor({ timeout: 15000 });
      assert(
        await web.getByRole("button", { name: "应用数据与故障设置", exact: true }).isEnabled()
      );
      await closeDialog();
      await telemetry.filter({ hasText: /250/ }).waitFor();
      await disconnect();
      await closeDialog();
      await stop();
      console.log(
        "PASS",
        season,
        "panel -> real Tauri MQTT: identity, values, stage, pause/recovery, reject/timeout, malformed data, reset, HTTP validation, mobile layout, owned-server outage/reconnect"
      );
    }
    assert.deepEqual(errors, []);
  } catch (error) {
    await web
      .screenshot({ path: ".tmp/simulator-panel-failure.png", fullPage: true })
      .catch(() => {});
    await client.screenshot({ path: ".tmp/simulator-panel-client-failure.png" }).catch(() => {});
    console.error("SIMULATOR OUTPUT", output);
    throw error;
  } finally {
    await disconnect().catch(() => {});
    await closeDialog().catch(() => {});
    await stop();
    await browser.close();
    await native.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
