// Verify the relocatable training package against a real Tauri build and a fresh WebView2 profile.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const { once } = require("node:events");
const { mkdir, stat, readFile, copyFile } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");
(async () => {
  const browser = await chromium.connectOverCDP(
    process.env.CLIENT_CDP_URL || "http://127.0.0.1:9223"
  );
  const page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => /tauri\.localhost/.test(p.url()));
  assert(page);
  page.setDefaultTimeout(8500);
  const root = path.resolve(process.env.RMUC_TRAINING || ".tmp/portable-training");
  const run = (script, args) =>
    spawn(path.join(root, "runtime/node.exe"), [path.join(root, script), ...args], {
      cwd: root,
      windowsHide: true,
      env: { ...process.env, PATH: "", NODE_PATH: "" },
    });
  const button = (name) => page.getByRole("button", { name, exact: true }).first();
  const click = (name) => button(name).click();
  const close = () => click("关闭面板");
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const files = path.resolve(".tmp/archive-test");
  const makeExample = process.env.RMUC_MAKE_EXAMPLE === "1";
  await mkdir(files, { recursive: true });
  const cdp = await browser.newBrowserCDPSession();
  await cdp.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: files,
    eventsEnabled: true,
  });
  const save = async (name) => {
    const file = new Promise((resolve) =>
      cdp.once("Browser.downloadWillBegin", (ev) => resolve(path.join(files, ev.suggestedFilename)))
    );
    const done = new Promise((resolve) => {
      const listener = (ev) => {
        if (ev.state === "completed") {
          cdp.off("Browser.downloadProgress", listener);
          resolve();
        }
      };
      cdp.on("Browser.downloadProgress", listener);
    });
    await click(name);
    const [out] = await Promise.race([Promise.all([file, done]), delay(10000).then(() => [null])]);
    assert(out, "Missing " + name);
    assert((await stat(out)).size > 1000);
    return out;
  };
  let video,
    broker,
    log = "";
  try {
    broker = run("training.mjs", [
      "on",
      "--port",
      "14333",
      "--web-port",
      "18480",
      "--duration",
      "90",
      ...(makeExample ? ["--speed", "3"] : []),
    ]);
    broker.stderr.on("data", (c) => process.stderr.write(c));
    broker.stdout.on("data", (c) => {
      log += c.toString();
    });
    for (let i = 0; i < 75 && !log.includes("READY"); i++) await delay(100);
    assert(log.includes("READY"), log);
    await click("设置");
    await page.getByLabel("通信协议").selectOption("2027");
    await page.getByLabel("数据来源").selectOption("simulator");
    await page.getByLabel("Broker 端口").fill("14333");
    await page.getByLabel("己方颜色").selectOption("red");
    await page.getByLabel("当前连接机器人").selectOption("infantry1");
    await click("连接本机 MQTT");
    await page
      .locator(".live-status")
      .filter({ hasText: /MQTT 已连接.*收包 [1-9]/ })
      .waitFor();
    await click("视频图传");
    await page.getByLabel("图传来源（与数据连接分开选择）").selectOption("simulator");
    await page
      .locator("dialog.settings")
      .getByRole("button", { name: "连接本地图传", exact: true })
      .click();
    await button("断开图传").waitFor();
    video = run("simulator/video-sender.mjs", ["--loops", "1000", "--duration", "45"]);
    video.stderr.on("data", (c) => process.stderr.write(c));
    video.stdout.on("data", (c) => process.stdout.write(c));
    await page.locator(".main-video.status-playing").waitFor();
    await click("开始录像");
    await close();
    await page.locator(".station-footer .record-live").waitFor();
    const probeExit = async (label) => {
      if (!process.env.CLIENT_DESKTOP_PID || !process.env.CLIENT_DESKTOP_EXE)
        throw new Error("Use run-desktop.cjs to isolate the close-window check");
      execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          [
            "$ErrorActionPreference='Stop'",
            "$app=Get-Process -Id ([int]$env:CLIENT_DESKTOP_PID)",
            "if($app.Path -ne $env:CLIENT_DESKTOP_EXE){throw 'Unexpected test binary'}",
            "if(!$app.CloseMainWindow()){throw 'Cannot request a graceful window close'}",
          ].join(";"),
        ],
        { windowsHide: true }
      );
      const dialog = page.locator("dialog.video-exit[open]");
      await dialog.getByText(label, { exact: true }).waitFor();
      assert.equal(
        await dialog.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            Math.abs(r.left + r.right - innerWidth) < 4 &&
            Math.abs(r.top + r.bottom - innerHeight) < 4 &&
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            el.scrollWidth <= el.clientWidth + 1
          );
        }),
        true,
        "Close guard should be visible and centered"
      );
      await page.screenshot({ path: ".tmp/native-guard.png" });
      if (label === "图传正在录制") {
        const before = await page.locator(".main-video").getAttribute("class");
        await page.keyboard.press("v");
        assert.equal(await page.locator(".main-video").getAttribute("class"), before);
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
        return;
      }
      await dialog.getByRole("button", { name: "继续使用" }).click();
      await dialog.waitFor({ state: "hidden" });
    };
    await probeExit("图传正在录制");
    await page.locator(".station-footer .record-live").waitFor();
    const rates = [];
    // Only the optional showcase run alters the local simulation. The replay is
    // exported by the regular desktop UI and verified again before copying it.
    const drill = [
      [200, 4, 116, 615],
      [200, 12, 111, 615],
      [180, 28, 102, 615],
      [171, 32, 91, 615],
      [143, 38, 86, 615],
      [122, 31, 80, 615],
      [83, 25, 73, 615],
      [65, 32, 52, 615],
      [38, 37, 27, 615],
      [38, 26, 12, 615],
      [38, 14, 6, 615],
      [68, 6, 6, 615],
      [109, 0, 6, 615],
      [141, 0, 56, 515],
      [166, 0, 106, 415],
      [191, 5, 103, 415],
      [191, 11, 98, 415],
      [185, 22, 91, 415],
      [184, 18, 86, 415],
      [184, 10, 84, 415],
    ];
    for (let i = 0; i < (makeExample ? drill.length : 9); i++) {
      if (makeExample) {
        const [health, heat, ammo, economy] = drill[i];
        const origin = "http://127.0.0.1:18480";
        const changed = await fetch(origin + "/api/state", {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "application/json" },
          body: JSON.stringify({ health, heat, ammo, economy }),
          signal: AbortSignal.timeout(2000),
        });
        assert.equal(changed.status, 200);
      }
      await delay(1030);
      const info = await page.locator(".station-footer").innerText();
      rates.push(Number(info.match(/(\d+) FPS/)?.[1]));
    }
    console.log("CAMERA RECORDING + MQTT fps", rates);
    assert(rates.slice(2).filter((rate) => rate > 30).length >= 6);
    await click("设置");
    await click("视频图传");
    console.log("METRICS", (await page.locator(".data-grid").innerText()).split("\n").join(" "));
    await click("停止录像");
    await button("导出录像").waitFor();
    await probeExit("录像仍保存在内存中");
    await button("导出录像").waitFor();
    console.log("PASS native window-close guard during and after deliberate capture");
    const file = await save("导出录像");
    console.log("FILE", file, (await stat(file)).size);
    const zip = await save("导出复盘包");
    assert(zip.endsWith(".zip") && (await stat(zip)).size > (await stat(file)).size);
    console.log("ZIP", zip, (await stat(zip)).size);
    await close();
    await click("赛事复盘");
    const tape = await save("导出遥测");
    await click("断开并进入复盘");
    await click("本次录像");
    const offset = page.getByLabel("视频起点偏移秒");
    const started = Number(path.basename(file).match(/rmuc-camera-(\d+)/)[1]);
    const recording = JSON.parse(await readFile(tape, "utf8"));
    const delta = (started - recording.entries[0][0]) / 1000;
    assert(delta > 0);
    assert.equal(Number(await offset.inputValue()), delta);
    assert.equal(Number(await page.getByLabel("复盘时间").inputValue()), Math.round(delta * 1000));
    const player = page.locator(".compare-screen video");
    const playing = () =>
      page.waitForFunction(() => {
        const v = document.querySelector(".compare-screen video");
        return v && v.currentTime > 0.15 && !v.paused && v.videoWidth > 0;
      });
    // A transient WebView autoplay rejection must leave a functional retry.
    await page.evaluate(() => {
      const original = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        HTMLMediaElement.prototype.play = original;
        return Promise.reject(new DOMException("test autoplay", "NotAllowedError"));
      };
    });
    await click("继续复盘");
    await page.getByText("视频播放受限，请点击继续复盘重试。").waitFor();
    await click("继续复盘");
    await playing();
    await click("暂停复盘");
    assert(!(await page.getByText(/视频播放受限/).isVisible()));
    assert(await player.evaluate((v) => v.muted && v.paused && v.videoHeight > 100));
    await click("清零偏移");
    await click("前进 5 秒");
    await page.waitForFunction(
      () =>
        Math.abs(
          document.querySelector(".compare-screen video").currentTime -
            document.querySelector('[aria-label="复盘时间"]').value / 1000
        ) < 0.2
    );
    await click("地图");
    await page.locator(".tactical-panel.expanded").waitFor();
    await click("对照视频");
    await player.waitFor();
    await click("移除对照视频");
    await page.getByLabel("导入遥测文件").setInputFiles(tape);
    await page.getByLabel("选择本地视频").setInputFiles(file);
    await player.waitFor();
    assert.equal(Number(await offset.inputValue()), delta);
    await offset.fill("700");
    await offset.press("Enter");
    await page.locator(".offset-warning").waitFor();
    assert.equal(Number(await offset.inputValue()), delta);
    await click("清零偏移");
    await page.locator(".offset-warning").waitFor({ state: "hidden" });
    await click("继续复盘");
    await playing();
    await click("暂停复盘");
    const time = await player.evaluate((v) => [
      v.duration,
      v.currentTime,
      v.videoWidth,
      v.videoHeight,
    ]);
    console.log("REIMPORTED", time);
    assert(time[0] > 5 && time[0] < 25);
    await page.screenshot({ path: ".tmp/native-review.png", scale: "css" });
    const distant = {
      ...recording,
      entries: recording.entries.map(([at, ...fields]) => [at - 3600000, ...fields]),
    };
    await page.getByLabel("导入遥测文件").setInputFiles({
      name: "previous-session.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(distant)),
    });
    await page.locator(".alignment-issue").filter({ hasText: "没有重叠" }).waitFor();
    assert(await player.evaluate((el) => el.paused));
    await click("对齐到遥测起点");
    await page.locator(".alignment-issue").waitFor({ state: "hidden" });
    await click("继续复盘");
    await playing();
    await click("暂停复盘");
    await click("移除对照视频");
    await page.getByLabel("选择本地视频").setInputFiles({
      name: path.basename(file),
      mimeType: file.endsWith("mp4") ? "video/mp4" : "video/webm",
      buffer: await readFile(file),
    });
    await page.locator(".alignment-issue").waitFor();
    await page.getByLabel("导入遥测文件").setInputFiles(tape);
    await page.locator(".alignment-issue").waitFor({ state: "hidden" });
    assert.equal(Number(await offset.inputValue()), delta);
    console.log(
      "PASS automatic alignment in either import order, rejected play retry, disjoint clocks and manual offset"
    );
    await click("移除对照视频");
    await click("内置演练");
    await page.locator(".replay-type").filter({ hasText: "内置演练" }).waitFor();
    await page.getByLabel("导入遥测文件").setInputFiles(zip);
    await player.waitFor();
    await page.locator(".replay-type").filter({ hasText: "已载入" }).waitFor();
    assert.equal(Number(await offset.inputValue()), delta);
    await click("继续复盘");
    await playing();
    await click("暂停复盘");
    const existing = await player.getAttribute("src");
    await page.getByLabel("导入遥测文件").setInputFiles({
      name: "truncated.zip",
      mimeType: "application/zip",
      buffer: (await readFile(zip)).subarray(0, 100),
    });
    await page.locator(".replay-log").getByRole("alert").filter({ hasText: "导入失败" }).waitFor();
    assert.equal(await player.getAttribute("src"), existing);
    assert.equal(Number(await offset.inputValue()), delta);
    console.log(
      "PASS single ZIP video/telemetry round trip and non-destructive rejection of damaged file"
    );
    await click("结束复盘");
    await click("设置");
    await click("视频图传");
    await click("清除录像");
    await click("确认删除本段录像");
    await close();
    assert.deepEqual(errors, []);
    if (makeExample) {
      assert(file.endsWith(".mp4"));
      // The separately downloaded tape can have additional packets by now.
      const { checkTrainingExample } = await import("../release/verify-training-example.mjs");
      const example = await checkTrainingExample(zip);
      await copyFile(zip, path.resolve(".tmp/sample-replay.zip"));
      console.log("PASS exported sample from verified synthetic desktop session", example);
    }
    console.log(
      "PASS isolated package, parallel MQTT and HEVC, recording, export, sync, map toggle, disk reimport and discard"
    );
  } catch (error) {
    console.error(
      log.slice(-300),
      errors,
      (
        await page
          .locator("body")
          .innerText()
          .catch(() => "")
      ).slice(-640)
    );
    await page.screenshot({ path: ".tmp/archive-failure.png", scale: "css" }).catch(() => {});
    throw error;
  } finally {
    if (video && video.exitCode === null) video.kill();
    if (broker && broker.exitCode === null) {
      broker.kill();
      await Promise.race([once(broker, "exit"), delay(2000)]);
    }
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
