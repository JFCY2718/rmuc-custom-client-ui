// Test all ten operator identities through the actual packaged UI. The only
// real-profile check below reads the unconnected setup form.
const { desktop, until, delay, neutral, assert } = require("./control-desktop.cjs");
desktop(async ({ page, click, button, typed, arm, connect, disconnect, close, snap }) => {
  const idle = () => page.locator(".pilot-arm:not(.granted)").waitFor();
  const locked = () => page.evaluate(() => !!document.pointerLockElement);
  const start = async (peer) => {
    const n = peer.packets.length;
    await page.keyboard.press("F8");
    await until(() => peer.packets.length >= n + 2, "new input stream");
    assert(await locked());
    assert.deepEqual(peer.packets[n].data, neutral);
  };
  const waitRelease = async (peer) => {
    await idle();
    await until(
      async () => !(await locked()) && peer.packets.at(-1)?.data.keyboard_value === 0,
      "released"
    );
    await delay(130);
    assert.deepEqual(peer.packets.at(-1).data, neutral);
    const n = peer.packets.length;
    await delay(140);
    assert.equal(peer.packets.length, n, "late packet");
  };
  await click("设置");
  await typed("通信协议", 2027);
  await typed("数据来源", "competition");
  await typed("己方颜色", "blue");
  await typed("当前连接机器人", "infantry2");
  const port = page.getByLabel("Broker 端口");
  assert(await port.isDisabled());
  assert.equal(await port.inputValue(), "3333");
  const details = await page.locator(".connection-hint").innerText();
  assert.match(details, /192\.168\.12\.1:3333.*104/);
  assert.match(details, /192\.168\.12\.2/);
  assert(await button("连接比赛终端").isEnabled());
  const summary = await page.locator(".live-status").innerText();
  if (summary.includes("收包")) assert.match(summary, /上次连接收包/);
  await delay(350);
  await snap("control-real-setup");
  await typed("通信协议", 2026);
  assert.equal(
    await page.locator('option[value="competition"],option[value="rehearsal"]').count(),
    0
  );
  await close();
  assert(await page.locator(".operator-station[data-source=demo]").isVisible());
  console.log(
    "PASS fixed competition address and robot ID, 2026 excludes competition. Real connection skipped."
  );
  for (const id of [1, 3, 4, 6, 7, 101, 103, 104, 106, 107]) {
    const peer = await connect({ id });
    await idle();
    await page.keyboard.press("F8");
    await page.locator("dialog.control").waitFor();
    assert(await button("确认接管演练").isDisabled());
    assert(
      (await page.getByRole("button", { name: /^指令与键鼠/ }).isDisabled()) === (id % 100 === 7)
    );
    assert.equal(peer.packets.length, 0);
    if (id === 3) {
      await page.getByRole("button", { name: /^指令与键鼠/ }).click();
      await page.getByLabel("已核对连接身份").check();
      const source = page.getByLabel("已确认唯一键鼠来源");
      assert(await source.isDisabled());
      assert(await button("确认接管演练").isDisabled(), "no frame yet");
      await click("独立画面");
      await source.check();
      assert(await button("确认接管演练").isEnabled());
      await page.keyboard.press("F10");
      await until(
        async () =>
          !(await source.isChecked()) && !(await page.getByLabel("已核对连接身份").isChecked()),
        "both consents invalidated"
      );
      await page.getByLabel("已核对连接身份").check();
      assert(await button("确认接管演练").isDisabled());
      assert.equal(peer.packets.length, 0);
      console.log(
        "PASS F10 resets both identity and sole input-source consent before authorization"
      );
    }
    await close();
    const key = id % 100 !== 7;
    await arm({ keyboard: key, raw: id !== 103, scale: id === 103 ? 0.5 : 1 });
    assert.equal(peer.packets.length, 0);
    if (key) {
      if (id === 6) await page.keyboard.press("z");
      await start(peer);
      await page.keyboard.down("d");
      await until(() => peer.packets.at(-1)?.data.keyboard_value === 8, "D hold");
      if (id === 103) {
        await page.mouse.move(430, 325);
        await delay(85);
        const n = peer.packets.length;
        await page.mouse.move(410, 309);
        await delay(85);
        const total = peer.packets
          .slice(n)
          .reduce((p, { data }) => [p[0] + data.mouse_x, p[1] + data.mouse_y], [0, 0]);
        assert.deepEqual(total, [-10, 8], "system motion at half sensitivity");
      }
      if (id === 1) peer.update({ stage: 5 });
      else if (id === 106) peer.update({ round: 2 });
      else if (id === 3) peer.update({ remaining: 0 });
      else if (id === 4) peer.update({ id: 104 });
      else if (id === 104) peer.update({ online: false });
      else if (id === 101) peer.update({ onField: false });
      else await page.keyboard.press("F10");
      if (id === 6) {
        await until(async () => !(await locked()), "focus view release");
        await page.keyboard.press("z");
      }
      await waitRelease(peer);
      await page.keyboard.up("d");
      assert(
        peer.packets.every(
          (p) =>
            p.clientId === String(id) &&
            p.topic === "KeyboardMouseControl" &&
            p.qos === 1 &&
            !p.dup &&
            !p.retain
        )
      );
    } else {
      assert.equal(await page.locator(".pilot-start").count(), 0);
      await page.keyboard.press("F10");
      await idle();
      assert.equal(peer.packets.length, 0);
    }
    console.log("PASS", id, key ? "independent drive and neutral" : "sentry input denied");
    await disconnect();
  }
  const peer = await connect({ id: 3, stage: 2 });
  await arm({ keyboard: true });
  await page.locator(".pilot-start").filter({ hasText: "检查键鼠" }).waitFor();
  peer.update({ stage: 3 });
  await delay(250);
  assert.equal(peer.packets.length, 0);
  peer.update({ stage: 4, remaining: 420 });
  await page.locator(".pilot-start").filter({ hasText: "启动键鼠" }).waitFor();
  assert.equal(peer.packets.length, 0);
  await start(peer);
  await page.keyboard.down("w");
  await until(() => peer.packets.at(-1)?.data.keyboard_value === 1, "W");
  peer.update({ stage: 1, remaining: 31 });
  await waitRelease(peer);
  await page.keyboard.up("w");
  await arm({ keyboard: true });
  await start(peer);
  await page.keyboard.down("w");
  await until(() => peer.packets.at(-1)?.data.keyboard_value === 1, "warmup W");
  peer.update({ remaining: 30 });
  await waitRelease(peer);
  await page.keyboard.up("w");
  console.log("PASS no automatic start, stage 2/3/4 and warmup cutoff 31→30s");
  await disconnect();
  const rejected = await connect({ deny: ["GameStatus"] });
  await click("控制接管");
  await page
    .locator(".match-metrics")
    .filter({ hasText: /22\s*\/\s*23/ })
    .waitFor();
  assert(await page.getByLabel("已核对连接身份").isDisabled());
  assert(await button("确认接管演练").isDisabled());
  assert.equal(rejected.packets.length, 0);
  await close();
  await disconnect();
  console.log("PASS missing critical topic denies control");
  const reload = await connect();
  await click("设置");
  await click("前往控制接管");
  await page.locator("dialog.control").waitFor();
  await close();
  await arm({ keyboard: true });
  await start(reload);
  await page.keyboard.down("d");
  await until(() => reload.packets.at(-1)?.data.keyboard_value === 8, "held during reload");
  await page.reload();
  await page.locator(".operator-station[data-source=demo]").waitFor();
  await page.keyboard.up("d");
  await until(() => reload.packets.at(-1)?.data.keyboard_value === 0, "reload clears keys");
  assert.deepEqual(reload.packets.at(-1).data, neutral);
  const total = reload.packets.length;
  await delay(600);
  assert.equal(reload.packets.length, total);
  assert.deepEqual(reload.clients, ["3"]);
  await click("设置");
  const choice = await page.getByLabel("数据来源").inputValue();
  assert(!["competition", "rehearsal"].includes(choice));
  await close();
  console.log("PASS document reload releases controls and never persists a control profile");
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
