const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { mkdir, readFile } = require("node:fs/promises");

(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(6500);
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  const button = (name) => page.getByRole("button", { name, exact: true }).first();
  const click = (name) => button(name).click();
  const input = (name) => page.getByLabel(name, { exact: true });
  const dialog = page.locator("dialog[open]");
  const close = () => click("关闭面板");
  const press = (key) => page.keyboard.press(key);
  const activate = async () => {
    await click("开始演练");
    await click("确认演练");
  };
  const contains = (sel, text) => page.locator(sel).filter({ hasText: text }).first().waitFor();
  const text = (sel) => page.locator(sel).innerText();
  await mkdir(".tmp", { recursive: true });
  try {
    await page.goto(process.env.OPERATOR_URL || "http://127.0.0.1:5173", {
      waitUntil: "networkidle",
    });
    await page.getByRole("region", { name: "主视频", exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.getByText("演示数据", { exact: true }).count(), 1);
    assert.equal(await page.locator(".map-unit").count(), 4);
    await click("暂停演示");
    const initialClock = await text(".score-clock strong");
    await click("查看步兵 2状态");
    assert.match(await text(".hud-vitals"), /步兵 2/);
    assert.equal(await button("选择步兵 2").getAttribute("aria-pressed"), "true");
    await click("战术地图");
    const left = () => button("选择步兵 2").evaluate((el) => parseFloat(el.style.left));
    const x = await left();
    await click("切换地图视角");
    assert(Math.abs(x + (await left()) - 100) < 0.02);
    await click("本地标记");
    const map = page.getByRole("group", { name: /地图标记/ });
    await map.focus();
    await press("ArrowRight");
    await press("Enter");
    assert.match(await text(".map-hint"), /本地标记.*13.7.*未发送/);
    await click("标记指令");
    await activate();
    await close();
    await page.locator(".battle-map .server-point").waitFor();
    await click("清除标记");
    await click("对方图层");
    assert.equal(await page.locator(".enemy-unit").count(), 0);
    await click("对方图层");
    assert.equal(await page.locator(".enemy-unit").count(), 4);
    await click("设置");
    await input("数据来源").selectOption("referee");
    await input("己方颜色").selectOption("blue");
    await input("当前连接机器人").selectOption("sentry");
    assert.match(await dialog.innerText(), /本客户端机器人 ID：107/);
    assert.equal(await input("Broker 端口").inputValue(), "3333");
    assert(await input("Broker 端口").isDisabled());
    assert(
      await button("连接裁判系统").isDisabled(),
      "Browser preview must not open native transport"
    );
    await dialog.screenshot({ path: ".tmp/referee-settings.png" });
    await click("视频图传");
    await input("图传来源（与数据连接分开选择）").selectOption("referee");
    await click("数据连接");
    assert.equal(
      await input("当前连接机器人").inputValue(),
      "sentry",
      "draft lost when switching tabs"
    );
    await press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await click("作战视图");
    await button("连接裁判图传").waitFor();
    assert(await button("连接裁判图传").isDisabled());
    await click("战术地图");
    await click("设置");
    await input("通信协议").selectOption("2026");
    await input("数据来源").selectOption("simulator");
    assert.equal(await input("Broker 端口").inputValue(), "1883");
    assert(await input("Broker 端口").isEnabled());
    await input("通信协议").selectOption("2027");
    assert.equal(await input("Broker 端口").inputValue(), "3333");
    await click("视频图传");
    await input("图传来源（与数据连接分开选择）").selectOption("simulator");
    await press("v");
    assert.equal(
      await page.locator(".view-switch button").nth(1).getAttribute("aria-pressed"),
      "true"
    );
    await press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await press("v");
    assert.equal(await button("作战视图").getAttribute("aria-pressed"), "true");
    assert.equal(await text(".score-clock strong"), initialClock);
    console.log(
      "PASS selection, perspective, map marker, opponent layer, read-only preview, draft retention and pause"
    );
    await press("c");
    await input("兑换数量（发）").fill("13");
    await click("开始演练");
    await dialog.getByRole("alert").filter({ hasText: /10/ }).waitFor();
    assert.equal(await button("确认演练").count(), 0);
    await input("兑换数量（发）").fill("20");
    await activate();
    await contains(".action-log", "已完成本地演练");
    await click("哨兵控制");
    await input("哨兵指令").selectOption("11");
    await activate();
    assert(!(await dialog.getByText("确认发送高风险指令？").count()));
    await close();
    assert.equal(await text(".hud-ammo strong"), "116");
    await press("3");
    assert.equal(await text(".hud-ammo strong"), "168");
    await press("7");
    await contains(".role-hud", "强化");
    await press("1");
    await contains(".role-hud", "科技核心");
    await click("机体详情");
    assert.match(await dialog.innerText(), /安装权限/);
    await close();
    await click("离线演示");
    await page.getByRole("button", { name: /步兵复活/ }).click();
    await contains(".camera-notices", "已阵亡");
    await contains(".hud-life", "复活读条");
    await press("c");
    assert.equal(await input("操作类型").inputValue(), "4");
    await activate();
    await close();
    assert.equal(await text(".hud-life strong"), "300");
    console.log("PASS invalid intent, role isolation, sentry, core and respawn drills");
    await click("离线演示");
    await page.getByRole("button", { name: /最后 31/ }).click();
    await page.locator(".clock-block.closing").waitFor();
    await page.locator(".clock-block.final").waitFor();
    await press("z");
    await page.locator(".focus-clock.final").waitFor();
    assert(await page.locator(".tactical-panel").isVisible());
    assert(!(await page.locator(".event-feed").isVisible()));
    await press("Escape");
    assert(!(await page.locator(".focus-mode").count()));
    await press("f");
    await page.waitForFunction(() => !!document.fullscreenElement);
    await press("f");
    await page.waitForFunction(() => !document.fullscreenElement);
    await press("e");
    await click("紧急");
    const download = page.waitForEvent("download");
    await click("导出事件");
    const events = JSON.parse(await readFile(await (await download).path(), "utf8"));
    assert(events.length > 0 && events.every((e) => e.level === "critical"));
    await close();
    await click("设置");
    await click("画面与准星");
    await click("环形");
    await click("青色");
    await close();
    await page.reload({ waitUntil: "networkidle" });
    // The reticle belongs to the camera picture, so without one only the preview shows it.
    assert.equal(await page.locator(".reticle").count(), 0);
    await click("设置");
    await click("画面与准星");
    const sight = (shape) => page.locator(".sight-preview .reticle." + shape).waitFor();
    await sight("ring");
    await click("恢复默认");
    const scopeButton = page.getByRole("switch", { name: "此机体单独设置" });
    await scopeButton.click();
    await click("十字");
    const preview = page.locator(".sight-preview");
    await preview.focus();
    await press("Home");
    await press("ArrowRight");
    await press("Shift+ArrowUp");
    assert.equal(await input("水平偏移").inputValue(), "1");
    assert.equal(await input("垂直偏移").inputValue(), "-10");
    await preview.click({ position: { x: 1, y: 1 } });
    assert.equal(await input("水平偏移").inputValue(), "-150");
    await click("居中");
    assert.equal(await input("垂直偏移").inputValue(), "0");
    await input("热量达到").focus();
    await press("End");
    assert.equal(await input("热量达到").inputValue(), "100");
    const exported = page.waitForEvent("download");
    await click("导出画面方案");
    const displayFile = await (await exported).path();
    const config = JSON.parse(await readFile(displayFile, "utf8"));
    assert.equal(config.format, "rmuc-display/1");
    assert.equal(config.display.sound, undefined);
    await click("恢复默认");
    const chooseDisplay = input("画面方案文件");
    await chooseDisplay.setInputFiles({
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ ...config, display: { ...config.display, offsetY: 200 } })
      ),
    });
    await dialog.getByRole("alert").filter({ hasText: "超出范围" }).waitFor();
    assert.equal(await input("热量达到").inputValue(), "85");
    await chooseDisplay.setInputFiles(displayFile);
    await click("取消导入");
    assert.equal(await input("热量达到").inputValue(), "85");
    await chooseDisplay.setInputFiles(displayFile);
    await click("应用画面方案");
    assert.equal(await input("热量达到").inputValue(), "100");
    await close();
    await press("7");
    await click("设置");
    await click("画面与准星");
    await sight("range");
    await close();
    await press("3");
    await page.reload({ waitUntil: "networkidle" });
    await click("设置");
    await click("画面与准星");
    await sight("cross");
    assert.equal(await input("热量达到").inputValue(), "100");
    await page.getByRole("switch", { name: "切回通用设置" }).click();
    assert.equal(await input("热量达到").inputValue(), "85");
    await click("自定义数据");
    await click("添加字段");
    await input("字段 1 标签").fill("队内状态");
    await close();
    await contains(".byte-hud", "队内状态");
    assert.match(await text(".byte-hud"), /39/);
    await press("7");
    assert.equal(await page.locator(".byte-hud").count(), 0);
    await press("3");
    await click("设置");
    await click("自定义数据");
    await click("清空字段");
    await click("保留当前布局");
    assert.equal(await input("字段 1 标签").inputValue(), "队内状态");
    const layoutInput = input("导入自定义数据布局");
    await layoutInput.setInputFiles("simulator/fixtures/example-byte-layout.json");
    await page
      .getByRole("region", { name: "核对自定义数据布局" })
      .filter({ hasText: "帧序号" })
      .waitFor();
    assert.equal(await input("字段 1 标签").inputValue(), "队内状态");
    await click("保留当前布局");
    await layoutInput.setInputFiles("simulator/fixtures/example-byte-layout.json");
    await click("应用数据布局");
    assert.equal(await input("字段 1 标签").inputValue(), "帧序号");
    await click("清空字段");
    await click("确认清空字段");
    assert.equal(await input("字段 1 标签").count(), 0);
    await click("地图标定");
    for (const point of [
      [0, 15, 10, 10],
      [28, 15, 90, 10],
      [28, 0, 90, 90],
      [0, 0, 10, 90],
    ]) {
      for (const [i, key] of [
        "实地 X（米）",
        "实地 Y（米）",
        "图上 X（%）",
        "图上 Y（%）",
      ].entries())
        await input(key).fill(String(point[i]));
      await click("添加控制点");
    }
    await page.locator(".calibration-enable input").check();
    await close();
    await click("战术地图");
    await contains(".map-hint", "已应用本机标定");
    await click("本地标记");
    await page.locator(".battle-map").focus();
    await press("ArrowRight");
    await press("Enter");
    assert.match(await text(".map-hint"), /14.3|13.7|14.4|13.6/);
    await click("设置");
    await click("地图标定");
    const [backup] = await Promise.all([page.waitForEvent("download"), click("导出标定备份")]);
    const saved = JSON.parse(await readFile(await backup.path(), "utf8"));
    assert.equal(saved.format, "rmuc-map-calibration/1");
    assert.equal(saved.points.length, 4);
    assert(!("fit" in saved) && !("enabled" in saved));
    await click("复位并禁用");
    await click("撤销上次修改");
    assert(!(await page.locator(".calibration-enable input").isChecked()));
    assert.equal(await page.locator(".calibration-points li").count(), 4);
    await click("复位并禁用");
    await input("导入标定备份文件").setInputFiles(await backup.path());
    await page.getByRole("region", { name: "标定导入预览" }).waitFor();
    assert.equal(await page.locator(".calibration-points li").count(), 0);
    await click("取消导入");
    await input("导入标定备份文件").setInputFiles(await backup.path());
    await click("确认替换标定点");
    assert.equal(await page.locator(".calibration-points li").count(), 4);
    assert(!(await page.locator(".calibration-enable input").isChecked()));
    await click("复位并禁用");
    await click("链路诊断");
    await click("运行预检");
    await contains(".preflight", "浏览器不提供本机绑定检查");
    assert.equal(await page.locator(".preflight li").count(), 3);
    await click("视频图传");
    await input("HEVC codec").fill("invalid");
    await click("链路诊断");
    await contains(".preflight", "结果已失效");
    await contains(".preflight", "编码配置已变更，请重新预检");
    await click("运行预检");
    await contains(".preflight", "编码配置无效");
    await click("视频图传");
    await click("恢复编码配置");
    await close();
    console.log(
      "PASS focus/fullscreen, filtered export, per-identity reticle and alerts, team byte layout and calibrated map"
    );
    await click("赛事复盘");
    const timeline = input("复盘时间");
    assert.equal(await timeline.inputValue(), "0");
    await click("前进 5 秒");
    assert.equal(await timeline.inputValue(), "5000");
    await page.locator(".replay-log .events-log button").first().click();
    assert.equal(await timeline.inputValue(), "19000");
    await click("查看数据趋势");
    await page.getByRole("button", { name: /最低/ }).click();
    assert.equal(await timeline.inputValue(), "320000");
    await page.locator(".replay-log button.current").filter({ hasText: "05:20" }).waitFor();
    await click("查看比赛详情");
    await contains(".side-comparison", "护甲已展开");
    await contains(".detail-body", "己方剩余累计发弹量");
    await close();
    const [csv] = await Promise.all([page.waitForEvent("download"), click("导出趋势 CSV")]);
    const data = await readFile(await csv.path(), "utf8");
    assert.match(data, /320000,1,infantry1,0,0/);
    assert.equal(data.trim().split(/\r?\n/).length, 422);
    await input("趋势机体").selectOption("hero");
    await click("热量");
    await click("返回机体状态");
    await press("3");
    await page.locator(".replay-log .events-log button").first().click();
    assert.equal(await timeline.inputValue(), "19000");
    await input("回放速度").selectOption("4");
    await click("继续复盘");
    await page.waitForTimeout(320);
    await click("暂停复盘");
    assert(
      Number(await timeline.inputValue()) >= 19700 && Number(await timeline.inputValue()) < 27000
    );
    await input("导入遥测文件").setInputFiles({
      name: "broken.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await page
      .getByRole("alert")
      .filter({ hasText: /导入失败/ })
      .waitFor();
    // Delay the first file read and finish it only after a second file loads.
    await page.evaluate(() => {
      const read = FileReader.prototype.readAsText;
      FileReader.prototype.readAsText = function (file, ...args) {
        if (file.name === "old.json") {
          window.resolveDelayedFile = () => {
            FileReader.prototype.readAsText = read;
            read.call(this, file, ...args);
          };
        } else return read.call(this, file, ...args);
      };
    });
    await input("导入遥测文件").setInputFiles({
      name: "old.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    // Cancel a slow read, reselect the same file and replace it with a valid replay.
    const cancelImport = page.getByRole("button", { name: "取消载入", exact: true });
    await cancelImport.click();
    await page.getByRole("button", { name: "导入记录", exact: true }).waitFor();
    const canceled = await page.evaluateHandle(() => window.resolveDelayedFile);
    await input("导入遥测文件").setInputFiles({
      name: "old.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await cancelImport.waitFor();
    await input("导入遥测文件").setInputFiles({
      name: "clip.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          format: "rmuc-telemetry/1",
          config: {
            season: 2027,
            team: "blue",
            robot: "infantry1",
            port: 3333,
            source: "simulator",
            mapWidth: 28,
            mapHeight: 15,
          },
          entries: [
            [1000, "GameStatus", "KAQwPA=="],
            [2000, "RobotDynamicStatus", "CHs="],
            [6000, "disconnect", ""],
          ],
        })
      ),
    });
    await contains(".replay-type", "已载入");
    await canceled.evaluate((resolve) => resolve());
    await canceled.dispose();
    await page.evaluate(() => window.resolveDelayedFile());
    await page.waitForTimeout(80);
    assert.equal(await page.locator('.replay-log [role="alert"]').count(), 0);
    await timeline.focus();
    await press("Home");
    await press("ArrowRight");
    assert.equal(await text(".score-clock strong"), "01:00");
    await timeline.evaluate((el) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, 1250);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await contains(".squad-row.selected", "123");
    await press("End");
    assert(!(await text(".squad-row.selected")).includes("123"));
    await click("结束复盘");
    console.log(
      "PASS trend minima and CSV export, event seek, playback rate, import failure and replay mask after disconnect"
    );
    for (const [width, height] of [
      [1920, 1080],
      [1536, 864],
      [1366, 640],
      [1280, 720],
      [1024, 768],
      [1024, 600],
      [960, 580],
      [900, 720],
      [820, 640],
      [768, 1024],
      [560, 760],
      [390, 844],
      [320, 720],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(90);
      const sizes = await page
        .locator("body")
        .evaluate((el) => ({ width: el.scrollWidth, height: el.scrollHeight }));
      assert(sizes.width <= width, "Horizontal overflow at " + width + ": " + sizes.width);
      if (width >= 820)
        assert(sizes.height <= height, "Vertical overflow at " + width + ": " + sizes.height);
      const controls = await page
        .locator(
          ".station-topbar button, .view-switch button, .command-trigger, .squad-name, .rail-title button"
        )
        .evaluateAll((els) =>
          els.map((el) => ({ text: el.textContent, rect: el.getBoundingClientRect().toJSON() }))
        );
      assert(
        controls.every((x) => x.rect.right <= width + 1 && x.rect.left >= -1),
        "Clipped controls " +
          width +
          JSON.stringify(controls.filter((x) => x.rect.right > width + 1 || x.rect.left < -1))
      );
      const names = await page.locator(".squad-name").evaluateAll((els) =>
        els.map((el) => ({
          right: el.getBoundingClientRect().right,
          parentRight: el.closest("button").getBoundingClientRect().right,
        }))
      );
      assert(
        names.every((x) => x.right <= x.parentRight),
        "Clipped robot name at " + width
      );
      if ([1280, 1920, 390].includes(width))
        await page.screenshot({ path: ".tmp/operator-" + width + ".png", fullPage: true });
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await click("设置");
    await click("工作台");
    await click("进入工作台 ↗");
    await button("返回操作台 ↗").waitFor();
    await click("Official 锁定模式");
    await click("返回操作台 ↗");
    assert.match(await text(".match-strip"), /等待比赛数据/);
    assert(!(await page.getByRole("region", { name: "比赛状态" }).getByText("比赛进行中").count()));
    assert(await page.locator(".command-trigger").isDisabled());
    assert.equal(await page.locator(".map-unit").count(), 0);
    assert.deepEqual(failures, []);
    console.log("PASS 13 window sizes, developer workspace and locked-source separation");
  } catch (e) {
    await page.screenshot({ path: ".tmp/operator-failure.png", fullPage: true }).catch(() => {});
    console.error("PAGE ERRORS", failures);
    throw e;
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
