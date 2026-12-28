// Local broker accepts a subset of topics and stores an event before the client subscribes.
// Check that the desktop client shows the warning without playing old events as fresh ones.
const { chromium } = require("playwright");
const { createServer } = require("node:net");
const { once } = require("node:events");
const { readFileSync } = require("node:fs");
const protobuf = require("protobufjs");
const assert = require("node:assert/strict");

(async () => {
  const { Aedes } = await import("aedes");
  const browser = await chromium.connectOverCDP(
    process.env.CLIENT_CDP_URL || "http://127.0.0.1:9223"
  );
  const broker = await Aedes.createBroker();
  const server = createServer(broker.handle);
  const schema = protobuf.parse(readFileSync("src/protocol/season27/rmuc_2027.proto", "utf8"), {
    keepCase: true,
  }).root;
  const publish = (topic, fields, retain = false) =>
    new Promise((resolve, reject) => {
      const type = schema.lookupType("rmuc.season27." + topic);
      assert.equal(type.verify(fields), null);
      const payload = Buffer.from(type.encode(type.create(fields)).finish());
      broker.publish({ cmd: "publish", qos: 0, dup: false, topic, payload, retain }, (err) =>
        err ? reject(err) : resolve()
      );
    });
  const denied = "GlobalSpecialMechanism";
  broker.authorizeSubscribe = (_client, sub, finish) =>
    finish(null, sub.topic === denied ? null : sub);
  const errors = [];
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    await publish("Event", { event_id: 11 }, true);
    const page = browser
      .contexts()
      .flatMap((c) => c.pages())
      .find((p) => p.url().includes("tauri.localhost"));
    assert(page);
    page.setDefaultTimeout(7500);
    page.on("pageerror", (e) => errors.push(e.message));
    const click = (name) => page.getByRole("button", { name, exact: true }).click();
    await click("设置");
    await click("数据连接");
    const settings = page.locator(".simulator-settings");
    await settings.getByLabel("通信协议").selectOption("2027");
    await settings.getByLabel("数据来源").selectOption("simulator");
    await settings.getByLabel("当前连接机器人").selectOption("infantry1");
    await settings.getByLabel("Broker 端口").fill(String(server.address().port));
    await click("连接本机 MQTT");
    const warnings = settings.getByRole("alert");
    await warnings.filter({ hasText: "已忽略 1 条保留消息" }).waitFor();
    assert.match(await warnings.innerText(), /订阅被拒绝.*GlobalSpecialMechanism/);
    const status = settings.getByRole("status");
    await status.filter({ hasText: /MQTT 已连接.*收包 0.*丢弃 1/ }).waitFor();
    await publish("GameStatus", { current_stage: 4, stage_countdown_sec: 175 });
    await status.filter({ hasText: /收包 1 / }).waitFor();
    await click("关闭面板");
    assert.equal(await page.locator(".score-clock strong").innerText(), "02:55");
    assert.doesNotMatch(await page.locator(".event-preview").innerText(), /己方基地遭到攻击/);
    assert.match(await page.locator(".station-footer .link-warning").innerText(), /丢弃 1/);
    await page.locator(".source-badge.bad").click();
    const warning = page.getByRole("button", { name: /查看链路告警/ });
    assert.match(await warning.innerText(), /GlobalSpecialMechanism/);
    await warning.click();
    await page.locator("dialog.settings").getByRole("alert").filter({ hasText: denied }).waitFor();
    await click("关闭面板");
    await publish("Event", { event_id: 11 });
    await page.locator(".event-preview").filter({ hasText: "己方基地遭到攻击" }).waitFor();
    await click("设置");
    await click("数据连接");
    await status.filter({ hasText: /收包 2 .*丢弃 1/ }).waitFor();
    assert.match(await warnings.innerText(), /订阅被拒绝.*GlobalSpecialMechanism/);
    await click("断开并返回演示");
    await click("关闭面板");
    assert.deepEqual(errors, []);
    console.log(
      "PASS partial SUBACK denial, retained event filtered, fresh status and event delivered on other topics"
    );
  } finally {
    server.close();
    await new Promise((resolve) => broker.close(resolve));
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
