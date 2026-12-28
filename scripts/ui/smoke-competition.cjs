// Full desktop command path. Every publication is independently decoded off
// the local TCP socket and compared to the operator's exact selection.
const { desktop, until, delay, assert } = require("./control-desktop.cjs");
desktop(async ({ page, click, button, typed, ready, arm, connect, close, snap, disconnect }) => {
  let peer;
  let count = 0;
  const open = async () => {
    await page.locator(".command-trigger").click();
    await page.locator(".drawer-nav").waitFor();
  };
  const group = async (name) =>
    page.locator(".drawer-nav").getByRole("button", { name, exact: true }).click();
  const confirm = button("确认发送至本机");
  const review = button("核对指令");
  const submit = async (topic, expected, { screenshot, fire = false } = {}) => {
    const before = peer.packets.length;
    await ready(review);
    await review.click();
    await page.locator(".competition-review").waitFor();
    assert.equal(peer.packets.length, before);
    assert(await confirm.isDisabled(), "Confirmation must not immediately submit");
    if (screenshot) await snap(screenshot);
    if (fire) {
      await delay(520);
      assert(await confirm.isDisabled(), "Cannot launch without independent check");
      await page.getByLabel("已核对闸门与飞镖目标").check();
    }
    await ready(confirm);
    await confirm.click();
    await until(() => peer.packets.length > before, "broker received " + topic);
    const { data, qos, retain, dup, clientId, topic: name } = peer.packets[before];
    assert.equal(name, topic);
    assert.deepEqual(
      { qos, retain, dup, clientId },
      { qos: 1, retain: false, dup: false, clientId: peer.clients.at(-1) }
    );
    assert.deepEqual(data, expected);
    await page.locator(".competition-review").waitFor({ state: "detached" });
    await page.locator(".match-receipt").first().getByText("代理已确认").waitFor();
    await delay(150);
    assert.equal(peer.packets.length, before + 1, "Duplicate command");
    console.log(
      "PASS",
      clientId,
      topic,
      topic === "CustomControl" ? "payload verified" : JSON.stringify(data)
    );
    count++;
  };
  const enter = async (cfg) => {
    peer = await connect(cfg);
    await arm();
    assert.equal(peer.packets.length, 0);
    await open();
  };
  const leave = async () => {
    await close();
    await page.keyboard.press("F10");
    await page.locator(".pilot-arm:not(.granted)").waitFor();
    await disconnect();
  };
  peer = await connect();
  await open();
  assert(await review.isDisabled(), "Receiving mode must reject commands");
  await group("地图标记");
  await click("前往接管");
  await page.getByLabel("已核对连接身份").check();
  await click("确认接管演练");
  await page.locator(".drawer-body h3").filter({ hasText: "地图标记" }).waitFor();
  assert.equal(peer.packets.length, 0);
  assert.equal(await confirm.count(), 0);
  console.log(
    "PASS command-only authorization returns to the requested tab with no pending confirmation"
  );
  await group("补给与复活");
  await ready(review);
  await review.click();
  await click("取消");
  assert.equal(peer.packets.length, 0);
  await submit("CommonCommand", { cmd_type: 1, param: 10 }, { screenshot: "control-command" });
  await group("地图标记");
  await typed("标记模式", 2);
  await submit("MapClickCmd", {
    is_send_all: 0,
    robot_id: Uint8Array.of(3, 0, 0, 0, 0, 0, 0),
    mode: 2,
    type: 2,
    ascii: 0,
    enemy_id: 103,
    map_x: 0,
    map_y: 0,
  });
  await close();
  await open();
  await group("地图标记");
  await page.locator(".match-receipt").filter({ hasText: "地图标记" }).waitFor();
  assert(await page.getByRole("button", { name: /秒后可用/ }).isDisabled());
  console.log("PASS operator receipt and native map cooldown survive closing the command drawer");
  await group("能量机关");
  await submit("RuneActivateCommand", { activate: 1 });
  await group("自定义数据");
  const field = page.getByLabel("十六进制字节");
  await field.fill("ff xz");
  await review.click();
  assert.equal(await confirm.count(), 0);
  await field.fill("00 7F 80 ff");
  await submit("CustomControl", { data: Uint8Array.of(0, 127, 128, 255) });
  await group("补给与复活");
  await ready(review);
  await review.click();
  await confirm.waitFor();
  peer.update({ paused: true });
  await until(
    async () => !(await confirm.isVisible()) || (await confirm.isDisabled()),
    "pause invalidates confirmation"
  );
  await page.locator(".pilot-arm:not(.granted)").waitFor();
  assert.equal(peer.packets.length, 4);
  peer.update({ paused: false });
  await delay(400);
  assert(await review.isDisabled());
  await close();
  await disconnect();
  console.log("PASS paused game clears a pending review and never resumes");
  await enter({ id: 104, stage: 1 });
  await group("性能配置");
  await typed("发射机构", 2);
  await submit("RobotPerformanceSelectionCommand", { shooter: 2 });
  await leave();
  await enter({ id: 1 });
  await group("重装装配");
  await submit("AssemblyCommand", { operation: 0, difficulty: 1 });
  await leave();
  await enter({ id: 6 });
  await group("哨兵控制");
  await submit("SentryCtrlCommand", { command_id: 8 });
  await page
    .getByRole("log")
    .getByText(/哨兵执行成功/)
    .waitFor();
  await group("飞镖控制");
  await typed("操作", 3);
  await typed("飞镖目标", 2);
  await submit("DartCommand", { target_id: 2 });
  await typed("操作", 1);
  await submit("DartCommand", { open: true });
  await typed("操作", 2);
  await submit(
    "DartCommand",
    { target_id: 2, launch_confirm: true },
    { fire: true, screenshot: "control-review" }
  );
  await typed("操作", 0);
  await submit("DartCommand", { open: false });
  await leave();
  await enter({ id: 107, sentryResult: null });
  await group("哨兵控制");
  await submit("SentryCtrlCommand", { command_id: 8 });
  const log = page.getByRole("log");
  await log.getByText(/等待哨兵执行回执/).waitFor();
  peer.publish("SentryCtrlResult", { command_id: 7, result_code: 0 });
  assert(await button("等待回执").isDisabled());
  await log.getByText(/回执超时，执行结果未知/).waitFor({ timeout: 7200 });
  peer.publish("SentryCtrlResult", { command_id: 8, result_code: 0 });
  await close();
  await open();
  await group("哨兵控制");
  await page.getByRole("alert").filter({ hasText: "手动重连前不可重复发送" }).waitFor();
  assert(await review.isDisabled());
  assert.equal(await log.getByText(/哨兵执行成功/).count(), 0);
  assert.equal(peer.packets.length, 1);
  await leave();
  console.log(
    "PASS PUBACK is not an execution receipt; mismatched/late feedback cannot unlock retry"
  );
  await enter({ id: 106, sentryResult: 1 });
  await group("哨兵控制");
  await submit("SentryCtrlCommand", { command_id: 8 });
  await log.getByText(/哨兵拒绝（1）/).waitFor();
  await leave();
  console.log("PASS explicit negative sentry result remains distinct from PUBACK");
  peer = await connect({ id: 103 });
  peer.update({ alive: false });
  await arm();
  await page.locator(".command-trigger").click();
  await page.getByText(/免费复活 已就绪/).waitFor();
  await submit("CommonCommand", { cmd_type: 3, param: 0 });
  await leave();
  console.log("PASS available free respawn takes precedence over spending gold");
  assert.equal(count, 14);
  console.log("PASS all 8 discrete topics, separate keyboard channel tested in smoke-driving");
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
