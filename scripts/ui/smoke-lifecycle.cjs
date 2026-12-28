// Cross a complete, continuously ticking simulated 2027 game with actual
// packaged MQTT and HEVC peers. There is no way to select a real address.
const { spawn } = require("node:child_process");
const { createHash } = require("node:crypto");
const { once } = require("node:events");
const { readFile, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { desktop, until, delay, assert } = require("./control-desktop.cjs");
const { startVideo, checkVideoPort } = require("./soak-driving.cjs");

desktop(async ({ page, click, button, typed, arm, close, ready }) => {
  const speed = Number(process.env.RMUC_LIFECYCLE_SPEED || 5);
  assert([1, 5].includes(speed), "Only real-time or 5x local simulation is supported");
  const { unusedPort } = await import("../test/loopback.mjs");
  const root = path.resolve(process.env.RMUC_TRAINING || ".tmp/portable-training");
  const sha = async (file) =>
    createHash("sha256")
      .update(await readFile(file))
      .digest("hex");
  const evidence = {
    format: "rmuc-lifecycle/1",
    profile: "localhost-rehearsal",
    robot: 104,
    speed,
    exeSha256: await sha(process.env.CLIENT_DESKTOP_EXE),
    scriptSha256: await sha(__filename),
    fixtureSha256: await sha(path.join(root, "simulator/fixtures/default.hevc")),
    stages: [],
  };
  const mqttPort = await unusedPort();
  let webPort = await unusedPort();
  while (webPort === mqttPort) webPort = await unusedPort();
  const seconds = Math.ceil(623 / speed);
  evidence.startedAt = new Date().toISOString();
  const origin = performance.now();
  const broker = spawn(
    path.join(root, "runtime/node.exe"),
    [
      path.join(root, "simulator/mqtt-2027.mjs"),
      "--port",
      String(mqttPort),
      "--web-port",
      String(webPort),
      "--scenario",
      "lifecycle",
      "--speed",
      String(speed),
      "--team",
      "blue",
      "--robot",
      "4",
    ],
    {
      cwd: root,
      windowsHide: true,
      env: { ...process.env, PATH: "", NODE_OPTIONS: "", NODE_PATH: "" },
    }
  );
  const done = once(broker, "exit");
  const alive = () => broker.exitCode === null && broker.signalCode === null;
  let log = "";
  broker.stdout.on("data", (s) => {
    log = (log + s.toString()).slice(-8192);
  });
  broker.stderr.on("data", (s) => process.stderr.write(s));
  const read = async () => {
    assert(alive(), "Test peer exited");
    const reply = await fetch("http://127.0.0.1:" + webPort + "/api/state", {
      redirect: "error",
      signal: AbortSignal.timeout(2000),
    });
    assert.equal(reply.status, 200);
    const { season, team, robotId, mqttPort: port, overview } = await reply.json();
    assert.deepEqual(
      [season, team, robotId, port, overview.scenario, overview.speed],
      ["2027", "blue", 104, mqttPort, "lifecycle", speed]
    );
    assert.equal(overview.keyboard.invalid, 0);
    assert.equal(overview.keyboard.interruptions, 0);
    if (evidence.stages.at(-1)?.stage !== overview.stage) {
      assert.equal(overview.stage, evidence.stages.length, "Missing or repeated match stage");
      evidence.stages.push({
        stage: overview.stage,
        elapsedMs: Math.round(performance.now() - origin),
        remaining: overview.remaining,
        frames: overview.keyboard.frames,
      });
    }
    return overview;
  };
  const idle = page.locator(".pilot-arm:not(.granted)");
  const enabled = page.locator(".pilot-start").filter({ hasText: "启动键鼠" });
  const driving = page.locator(".operator-station[data-driving]");
  const active = async () => {
    await enabled.waitFor();
    await page.keyboard.press("F8");
    await driving.waitFor();
    await page.keyboard.down("w");
    await page.mouse.down({ button: "right" });
    await until(async () => {
      const { keyboard: k } = await read();
      return k.state === "receiving" && k.neutral === false;
    }, "active inputs");
  };
  const released = async () => {
    await idle.waitFor();
    await page.keyboard.up("w");
    await page.mouse.up({ button: "right" });
    await until(async () => {
      const { keyboard: k } = await read();
      return k.state === "stopped" && k.neutral === true;
    }, "stream stopped after neutral");
    assert(!(await page.evaluate(() => !!document.pointerLockElement)));
    return (await read()).keyboard.frames;
  };
  const settings = page.locator("dialog.settings");
  let video;
  try {
    await until(
      () =>
        log.includes("READY mqtt://127.0.0.1:" + mqttPort) &&
        log.includes("CONTROL http://127.0.0.1:" + webPort),
      "isolated packaged peer"
    );
    assert.equal((await read()).stage, 0, "Must start before preparation");
    await click("设置");
    await typed("通信协议", "2027");
    await typed("数据来源", "rehearsal");
    await typed("己方颜色", "blue");
    await typed("当前连接机器人", "infantry2");
    await page.getByLabel("Broker 端口", { exact: true }).fill(String(mqttPort));
    await click("连接比赛演练");
    await page
      .locator(".live-status")
      .filter({ hasText: /MQTT 已连接.*收包 [1-9]/ })
      .waitFor();
    await click("视频图传");
    await settings.getByLabel("图传来源（与数据连接分开选择）").selectOption("simulator");
    await checkVideoPort();
    await settings.getByRole("button", { name: "连接本地图传", exact: true }).click();
    await settings.getByRole("button", { name: "断开图传", exact: true }).waitFor();
    await close();
    video = await startVideo(root, seconds);
    await page.locator(".main-video.status-playing").waitFor();
    await until(async () => (await read()).stage === 1, "preparation", 7000);
    await arm({ keyboard: true, vision: "camera" });
    assert.equal((await read()).uplinks, 0);
    await page.locator(".command-trigger").click();
    await page
      .locator(".drawer-nav")
      .getByRole("button", { name: "性能配置", exact: true })
      .click();
    await typed("发射机构", 2);
    await click("核对指令");
    await ready(button("确认发送至本机"));
    await click("确认发送至本机");
    await page.locator(".match-receipt").filter({ hasText: "代理已确认" }).waitFor();
    await close();
    assert.equal((await read()).commands[0].topic, "RobotPerformanceSelectionCommand");
    await active();
    const warm = await read();
    assert.equal(warm.stage, 1);
    assert(warm.remaining > 30);
    console.log("WARMUP", speed + "x", warm.remaining);
    await idle.waitFor({ timeout: Math.ceil(180000 / speed) + 3000 });
    const cutoff = await read();
    assert.equal(cutoff.stage, 1);
    assert(
      cutoff.remaining <= 30 && cutoff.remaining >= 20,
      "Wrong prep cutoff: " + cutoff.remaining
    );
    const warmFrames = await released();
    evidence.prep = { remaining: cutoff.remaining, frames: warmFrames };
    await arm({ keyboard: true, vision: "camera" });
    const phases = new Set();
    let state;
    for (let i = 0; i < Math.ceil(620 / speed); i++) {
      state = await read();
      assert.equal(state.keyboard.frames, warmFrames, "Input before manual match start");
      if (state.stage === 4) break;
      if (state.stage === 2 && !phases.has(2)) {
        // Prep consent cannot transfer into self-check. A fresh grant during
        // self-check can be held in readiness, but must never start a stream.
        await idle.waitFor();
        await arm({ keyboard: true, vision: "camera" });
        assert.equal(await enabled.count(), 0);
      }
      phases.add(state.stage);
      assert.equal(await driving.count(), 0);
      await delay(100);
    }
    assert.deepEqual([...phases], [1, 2, 3]);
    assert.equal(state.stage, 4);
    await enabled.waitFor();
    assert.equal((await read()).keyboard.frames, warmFrames);
    for (const point of evidence.stages.slice(2, 5)) assert.equal(point.frames, warmFrames);
    console.log(
      "PASS prep cutoff",
      cutoff.remaining,
      "s",
      warmFrames,
      "frames; no input through self-check or countdown"
    );
    await active();
    const begin = performance.now();
    let lastObserved = warmFrames,
      lowest = 420;
    const milestones = [360, 300, 240, 180, 120, 60, 10];
    while (performance.now() - begin < 430000 / speed + 5000) {
      const sample = await read();
      if (sample.stage === 5) break;
      assert.equal(sample.stage, 4);
      assert(sample.remaining > 0 && sample.remaining <= lowest);
      lowest = sample.remaining;
      assert.equal(sample.keyboard.neutral, false);
      assert.equal(sample.keyboard.state, "receiving");
      assert.equal(sample.clients, 1);
      assert(sample.keyboard.frames > lastObserved);
      lastObserved = sample.keyboard.frames;
      if (lowest <= milestones[0]) {
        milestones.shift();
        console.log(
          "MATCH remaining",
          lowest,
          "frames",
          sample.keyboard.frames,
          "input Hz",
          sample.keyboard.hz
        );
      }
      await delay(240);
    }
    assert.deepEqual(milestones, []);
    assert.equal((await read()).stage, 5);
    const total = await released();
    assert(total - warmFrames > 60 * (420 / speed - 3));
    await delay(800);
    const final = await read();
    assert.equal(final.uplinks, total + 1);
    assert.equal(final.keyboard.frames, total);
    const phasesSeen = evidence.stages;
    assert.equal(phasesSeen.length, 6);
    // Check the peer's clock against a monotonic observer. Polling, TCP
    // delivery and switching the UI from prep to live can cost a fraction
    // of a second, regardless of the configured match clock multiplier.
    for (const [start, end, span] of [
      [0, 2, 183],
      [2, 3, 15],
      [3, 4, 5],
      [4, 5, 420],
      [0, 5, 623],
    ]) {
      const actual = phasesSeen[end].elapsedMs - phasesSeen[start].elapsedMs;
      assert(
        Math.abs(actual - (span * 1000) / speed) < 1500,
        "Stage duration outside tolerance " + actual
      );
    }
    evidence.matchMs = phasesSeen[5].elapsedMs - phasesSeen[4].elapsedMs;
    evidence.matchFrames = total - warmFrames;
    evidence.keyboard = {
      frames: total,
      invalid: final.keyboard.invalid,
      interruptions: final.keyboard.interruptions,
      neutral: final.keyboard.neutral,
      state: final.keyboard.state,
    };
    await click("控制接管");
    await page.locator(".match-console").filter({ hasText: "比赛结算" }).waitFor();
    assert(await page.getByLabel("已核对连接身份").isDisabled());
    assert(await button("确认接管演练").isDisabled());
    await page
      .getByText(new RegExp("键鼠累计确认 " + total + " / " + total + " · 当前待确认 0"))
      .waitFor();
    await close();
    console.log(
      "PASS natural match end",
      total,
      "frames and PUBACKs, neutral then stop, no recovery during settlement"
    );
    await click("设置");
    await click("视频图传");
    await settings.getByRole("button", { name: "断开图传", exact: true }).click();
    await settings.getByRole("button", { name: "连接本地图传", exact: true }).waitFor();
    await click("数据连接");
    await click("断开并返回演示");
    await close();
    await page.locator(".operator-station[data-source=demo]").waitFor();
    evidence.endedAt = new Date().toISOString();
    evidence.acknowledged = total;
    evidence.commands = final.uplinks - total;
    evidence.passed = true;
    const output = path.resolve(".tmp", "lifecycle-2027-" + speed + "x.json");
    await writeFile(output, JSON.stringify(evidence, null, 2) + "\n");
    console.log(
      "PASS match stage duration",
      evidence.matchMs,
      "ms",
      evidence.matchFrames,
      "frames"
    );
  } finally {
    if (video) await video.stop();
    if (alive()) broker.kill();
    await done;
  }
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
