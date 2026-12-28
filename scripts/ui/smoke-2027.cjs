// Operates only the packaged test profile and an explicitly loopback-only broker.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { mkdir, readFile } = require("node:fs/promises");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.connectOverCDP(
    process.env.CLIENT_CDP_URL || "http://127.0.0.1:9223"
  );
  const page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => /tauri\.localhost|localhost:5173/.test(p.url()));
  assert(page, "WebView2 page missing");
  page.setDefaultTimeout(7000);
  const failures = [];
  page.on("pageerror", (e) => failures.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const close = () => click("关闭面板");
  const dashboard = page.locator(".operator-station");
  const vitals = page.locator(".hud-vitals");
  const settings = page.locator("dialog.settings");
  const connection = page.locator(".simulator-settings");
  const status = connection.getByRole("status");
  const output = path.resolve(".tmp/native-recordings");
  const commands = page.locator("dialog.commands");
  const brokerPort = Number(process.env.TEST_MQTT_PORT || 13333);
  const httpPort = Number(process.env.TEST_CONTROL_PORT || 18081);
  const url = "http://127.0.0.1:" + httpPort;
  let broker,
    log = "";
  const until = async (predicate, what, ms = 7000) => {
    for (let elapsed = 0; elapsed < ms; elapsed += 50) {
      if (predicate()) return;
      await delay(50);
    }
    throw new Error("Timed out waiting for " + what);
  };
  const start = async (team = "blue", robot = 3, probe = false, radarSlots = 8) => {
    const argv = [
      "--port",
      String(brokerPort),
      "--web-port",
      String(httpPort),
      "--team",
      team,
      "--robot",
      String(robot),
      "--radar-slots",
      String(radarSlots),
      ...(probe ? ["--probe-event"] : []),
    ];
    log = "";
    broker = spawn(process.execPath, ["simulator/mqtt-2027.mjs", ...argv], { windowsHide: true });
    broker.stdout.on("data", (s) => (log += s.toString()));
    broker.stderr.on("data", (s) => {
      log += s.toString();
      process.stderr.write(s);
    });
    await until(() => log.includes("READY") && log.includes("CONTROL"), "MQTT broker");
  };
  const stop = async () => {
    if (broker && broker.exitCode === null) {
      const ended = once(broker, "exit");
      broker.kill();
      await ended;
    }
    broker = undefined;
  };
  const change = async (patch) => {
    const res = await fetch(url + "/api/state", {
      method: "POST",
      headers: { Origin: url, "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    assert.equal(res.status, 200);
  };
  const connect = async (team = "blue", robot = "infantry1", radarSlots = 8) => {
    if (!(await settings.isVisible())) await click("设置");
    await connection.getByLabel("通信协议").selectOption("2027");
    await connection.getByLabel("数据来源").selectOption("simulator");
    await connection.getByLabel("己方颜色").selectOption(team);
    await connection.getByLabel("当前连接机器人").selectOption(robot);
    await connection.getByLabel("Broker 端口").fill(String(brokerPort));
    if (radarSlots === 10) {
      const slots = connection.getByLabel("雷达位置排列");
      if (!(await slots.isVisible()))
        await connection.locator("summary").filter({ hasText: "地图范围与坐标" }).click();
      await slots.selectOption("10");
    }
    await click("连接本机 MQTT");
    await status.filter({ hasText: /MQTT 已连接.*收包 [1-9]/ }).waitFor();
  };
  const send = async () => {
    await click("发送联调指令");
    await click("确认发送到本机模拟器");
    await button("确认发送到本机模拟器").waitFor({ state: "hidden" });
    assert.equal(await commands.getByRole("alert").count(), 0, await commands.innerText());
  };
  const posts = (topic) =>
    log
      .split(/\r?\n/)
      .filter((s) => s.startsWith("COMMAND " + topic + " ") && s.endsWith("}"))
      .map((s) => JSON.parse(s.slice(s.indexOf("{"))));
  try {
    await mkdir(output, { recursive: true });
    await dashboard.waitFor();
    const cdp = await browser.newBrowserCDPSession();
    await cdp.send("Browser.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: output,
      eventsEnabled: true,
    });
    const download = async (action) => {
      const file = new Promise((resolve) =>
        cdp.once("Browser.downloadWillBegin", (ev) => resolve(ev.suggestedFilename))
      );
      const done = new Promise((resolve, reject) => {
        const finish = (ev) => {
          if (ev.state === "completed" || ev.state === "canceled") {
            cdp.off("Browser.downloadProgress", finish);
            if (ev.state === "completed") resolve();
            else reject(Error("Download canceled"));
          }
        };
        cdp.on("Browser.downloadProgress", finish);
      });
      await action();
      const name = await Promise.race([file, delay(6000).then(() => null)]);
      assert(name, "Native export should start a download");
      await Promise.race([done, delay(3000)]);
      return path.join(output, name);
    };
    await start();
    await connect();
    await close();
    await page.locator(".score-team.blue .team-insignia").filter({ hasText: "己方" }).waitFor();
    await vitals.filter({ hasText: "200" }).waitFor();
    await page.locator(".hud-ammo strong").filter({ hasText: /^0$/ }).waitFor();
    await page.locator(".score-team.red .base-gauge").filter({ hasText: "10000" }).waitFor();
    await page.locator(".battle-map .enemy-unit").first().waitFor();
    assert.match(await button("切换地图视角").innerText(), /蓝方/);
    await change({ health: 113, heat: 17, economy: 360, ammo: 87 });
    await page.locator(".hud-life").filter({ hasText: "113" }).waitFor();
    await page.locator(".hud-heat").filter({ hasText: "17" }).waitFor();
    await page.locator(".resources").filter({ hasText: "360" }).waitFor();
    console.log("PASS 2027 Protobuf ~ UI, 103 identity, mirrored projection, live HP/heat/economy");
    await page.locator(".command-trigger").click();
    await send();
    await until(() => posts("CommonCommand").length === 1, "CommonCommand");
    await page.locator(".hud-ammo").filter({ hasText: "97" }).waitFor();
    await click("哨兵控制");
    await send();
    await commands.getByRole("log").filter({ hasText: "模拟器确认成功" }).waitFor();
    await change({ ack: "reject", malformedEvery: 3 });
    await delay(130);
    await commands.getByLabel("哨兵指令").selectOption("9");
    await send();
    await commands.getByRole("log").filter({ hasText: "模拟器拒绝" }).waitFor();
    await change({ ack: "drop" });
    await delay(130);
    await commands.getByLabel("哨兵指令").selectOption("7");
    await send();
    await commands.getByRole("log").filter({ hasText: "回执超时，执行结果未知" }).waitFor();
    await change({ ack: "success", malformedEvery: 0 });
    // A command with an unknown outcome is already blocked before review.
    // Restoring the simulated receiver cannot resolve a previous attempt.
    const repeated = commands.getByRole("button", { name: "发送联调指令", exact: true });
    assert(await repeated.isDisabled());
    await repeated.evaluate((button) => button.click());
    assert.equal(await commands.getByRole("button", { name: "确认发送到本机模拟器" }).count(), 0);
    await commands
      .getByRole("alert")
      .filter({ hasText: /结果未知/ })
      .waitFor();
    assert.equal(posts("SentryCtrlCommand").length, 3);
    console.log("PASS command ACK success, reject, unknown and blocked repeat");
    for (const [tab, topic] of [
      ["性能配置", "RobotPerformanceSelectionCommand"],
      ["重装装配", "AssemblyCommand"],
      ["能量机关", "RuneActivateCommand"],
      ["飞镖控制", "DartCommand"],
      ["自定义数据", "CustomControl"],
    ]) {
      await click(tab);
      if (tab === "飞镖控制") await commands.getByLabel("操作", { exact: true }).selectOption("1");
      await send();
      await until(() => posts(topic).length === 1, topic);
    }
    await click("键鼠输入");
    await click("启动键鼠采集");
    await page.locator(".input-zone.active").waitFor();
    // The packaged simulator logs only whether all seven fields were neutral.
    // smoke-driving.cjs independently decodes and checks exact masks and axes.
    const received = () => posts("KeyboardMouseControl");
    const beforeKeys = received().length;
    await page.keyboard.down("w");
    await page.keyboard.down("Shift");
    await until(
      () =>
        received()
          .slice(beforeKeys)
          .some((d) => d.neutral === false),
      "non-neutral input after holding W + Shift"
    );
    const held = received().length;
    await page.keyboard.press("Escape");
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    await until(
      () => received().length > held && received().at(-1)?.neutral === true,
      "new neutral frame after Escape"
    );
    await delay(120);
    const count = received().length;
    await delay(170);
    assert.equal(received().length, count);
    for (const frame of received()) assert.deepEqual(Object.keys(frame), ["neutral"]);
    assert.deepEqual(posts("CustomControl"), [{ received: true }]);
    const { overview } = await (await fetch(url + "/api/state")).json();
    assert.equal(overview.keyboard.frames, count);
    assert.equal(overview.keyboard.neutral, true);
    assert.equal(overview.keyboard.state, "stopped");
    assert.equal(overview.keyboard.invalid, 0);
    if (await commands.isVisible()) await close();
    await click("战术地图");
    await click("本地标记");
    await page.locator(".battle-map").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await click("标记指令");
    await send();
    await close();
    await until(() => posts("MapClickCmd").length === 1, "MapClickCmd");
    const pin = posts("MapClickCmd")[0];
    assert(Math.abs(pin.map_x - 13.72) < 0.01);
    assert.equal(pin.map_y, 7.5);
    await page.locator(".battle-map .server-point").waitFor();
    await delay(350);
    assert.equal(posts("MapClickCmd").length, 1, "server pin must not emit an uplink");
    await click("作战视图");
    console.log(
      "PASS all nine uplink topics, keyboard release on Escape and no automatic map echo"
    );
    await click("设置");
    await status.filter({ hasText: /异常 [1-9]/ }).waitFor();
    await click("链路诊断");
    const topics = page.locator(".topic-diagnostics");
    assert.equal(await topics.locator(".packet").count(), 23);
    await topics.getByLabel("查找下行消息").fill("自定义");
    const byteRow = topics.locator('[data-topic="CustomByteBlock"]');
    await byteRow.locator("summary").click();
    await byteRow
      .locator("pre")
      .filter({ hasText: /27 [0-9A-F]{2} 00 FF/ })
      .waitFor();
    assert.equal(await topics.locator(".packet").count(), 1);
    await page.screenshot({ path: ".tmp/native-packets.png" });
    await topics.getByLabel("查找下行消息").fill("");
    assert(await topics.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await click("运行预检");
    await page.locator(".preflight").filter({ hasText: "检查完成" }).waitFor();
    assert.equal(await page.locator(".preflight li").count(), 6);
    const file = await download(() => click("导出诊断"));
    const diag = JSON.parse(await readFile(file, "utf8"));
    assert(diag.received > 20 && diag.malformed > 0 && diag.config.season === 2027);
    assert.deepEqual(Object.keys(diag.lastMalformed).sort(), ["at", "bytes", "topic"]);
    assert(diag.lastMalformed.bytes > 0 && diag.lastMalformed.topic);
    await settings.locator("summary").filter({ hasText: "最近解码异常" }).waitFor();
    assert(!("data" in diag.topics[0]));
    assert.equal(diag.video.metricsState, "idle");
    assert.deepEqual(diag.video.metrics, {});
    assert.equal(diag.topics.length, 23);
    assert(diag.topics.every((t) => !("data" in t) && !("payload" in t)));
    const custom = diag.topics.find((t) => t.topic === "CustomByteBlock");
    assert(custom.received > 20 && custom.ageMs !== null && custom.observedHz > 10);
    console.log("PASS 23 topic diagnostics, hex preview, CustomByteBlock Hz", custom.observedHz);
    assert.equal(diag.preflight.native.status, "available");
    assert.equal(diag.preflight.environment, "desktop");
    assert.equal(diag.preflight.hevc.status, "supported");
    assert.equal(diag.preflight.native.result.checks.loopback_video.status, "available");
    assert.equal(diag.calibration.enabled, false);
    assert.equal(diag.reconnectExhausted, false);
    await close();
    await change({ paused: true });
    await page.getByText("遥测已过期 · 数值暂不可用").waitFor();
    assert.equal(await page.locator(".map-unit,.enemy-unit").count(), 0);
    assert(await page.locator(".command-trigger").isDisabled());
    await change({ paused: false, health: 188 });
    await page.locator(".hud-life").filter({ hasText: "188" }).waitFor();
    await click("设置");
    await stop();
    await status.filter({ hasText: /MQTT 已断开/ }).waitFor({ timeout: 12000 });
    await start("blue", 3, true);
    await status.filter({ hasText: /MQTT 已连接.*重连 1/ }).waitFor({ timeout: 20000 });
    await close();
    await page.locator(".event-preview").filter({ hasText: "对方前哨站停转" }).waitFor();
    assert.equal(log.split("PROBE Event 12").length - 1, 1);
    console.log("PASS single event sent immediately on automatic resubscription");
    await page.locator(".hud-life").filter({ hasText: "200" }).waitFor();
    console.log(
      "PASS malformed counter, exported diagnostic, stale suppression, recovery, broker restart"
    );
    await click("赛事复盘");
    const tapeFile = await download(() => click("导出遥测"));
    const tape = JSON.parse(await readFile(tapeFile, "utf8"));
    assert.equal(tape.format, "rmuc-telemetry/1");
    assert(tape.entries.some((e) => e[1] === "disconnect"));
    assert(!tape.entries.some((e) => e[1] === "KeyboardMouseControl"));
    await click("断开并进入复盘");
    await page.locator(".replay-type").filter({ hasText: "已载入" }).waitFor();
    await page.getByLabel("导入遥测文件").setInputFiles(tapeFile);
    const slider = page.getByLabel("复盘时间");
    await slider.focus();
    await page.keyboard.press("End");
    await page.locator(".squad-row.selected").filter({ hasText: "200" }).waitFor();
    assert(!(await page.locator(".command-trigger").count()));
    await click("结束复盘");
    await stop();
    console.log("PASS native session export, import and replay across a disconnect");
    await start("red", 6);
    await connect("red", "aerial");
    await close();
    await page.locator(".pilot-badge").filter({ hasText: "空中系统" }).waitFor();
    await page.locator(".air-sentry").filter({ hasText: "400" }).waitFor();
    assert.equal(await page.locator(".hud-ammo,.hud-energy,.hud-life,.hud-heat").count(), 0);
    assert.equal(await page.locator(".air-overview li[data-status='up']").count(), 8);
    await click("查看步兵 1状态");
    await page.locator(".hud-observation").filter({ hasText: "地图坐标" }).waitFor();
    await page.keyboard.press("6");
    await page.locator(".air-sentry").waitFor();
    await click("设置");
    await click("断开并返回演示");
    await close();
    await stop();
    await start("red", 1);
    await connect("red", "infantry1");
    await close();
    await page
      .getByText(/身份不匹配/)
      .first()
      .waitFor();
    assert.equal(await page.locator(".hud-heat b").innerText(), "—");
    await click("设置");
    await click("断开并返回演示");
    await close();
    assert.deepEqual(failures, []);
    console.log("PASS air role and rejection of data from wrong identity");
    await click("赛事复盘");
    await click("历史会话");
    const archive = page.locator("dialog.history .session-summary");
    assert((await archive.count()) >= 2);
    const air = archive.filter({ hasText: "空中系统" }).first();
    const pastFile = await download(() => air.getByRole("button", { name: "导出遥测" }).click());
    const past = JSON.parse(await readFile(pastFile, "utf8"));
    assert.equal(past.config.robot, "aerial");
    await air.getByRole("button", { name: "打开复盘" }).click();
    await page.locator(".squad-row.selected").filter({ hasText: "空中系统" }).waitFor();
    await click("历史会话");
    await air.getByRole("button", { name: "移除", exact: true }).click();
    await air.getByRole("button", { name: "确认移除" }).click();
    await air.waitFor({ state: "detached" });
    await close();
    await page.locator(".squad-row.selected").filter({ hasText: "空中系统" }).waitFor();
    await click("结束复盘");
    assert.deepEqual(failures, []);
    console.log(
      "PASS prior session export, selection and removal without corrupting the open replay"
    );
    await stop();
    await start("red", 3, false, 10);
    await connect("red", "infantry1");
    await close();
    await click("设置");
    await click("链路诊断");
    await settings.getByRole("alert").filter({ hasText: "雷达载荷与当前 8" }).waitFor();
    await close();
    assert.equal(await page.locator(".battle-map .enemy-unit").count(), 0);
    await click("设置");
    await click("数据连接");
    await click("断开并返回演示");
    await connect("red", "infantry1", 10);
    await close();
    await page.locator(".battle-map .enemy-unit").nth(4).waitFor();
    assert.equal(await page.locator(".battle-map .enemy-unit").count(), 5);
    await click("设置");
    await click("断开并返回演示");
    await close();
    assert.deepEqual(failures, []);
    console.log(
      "PASS explicit ten-slot radar: mismatch suppresses points, opt-in restores correct roster"
    );
  } catch (e) {
    console.error(
      "NATIVE",
      failures,
      log.slice(-1100),
      (
        await page
          .locator("body")
          .innerText()
          .catch(() => "")
      ).slice(-1350)
    );
    await page.screenshot({ path: ".tmp/2027-failure.png", scale: "css" }).catch(() => {});
    throw e;
  } finally {
    await stop();
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
