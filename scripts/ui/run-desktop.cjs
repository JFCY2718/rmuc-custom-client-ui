// Run a packaged WebView2 test without sharing profiles, storage, or network credentials.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { access, mkdir, mkdtemp, rm } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");

(async () => {
  const client = path.resolve(process.env.RMUC_EXE || "RMUC_CustomClient_2027.exe");
  const suites = process.argv.slice(2);
  if (!suites.length) throw new Error("Supply a local smoke test script");
  await access(client);
  for (const suite of suites) await access(suite);
  const { unusedPort } = await import("../test/loopback.mjs");
  const port = await unusedPort();
  const base = "http://127.0.0.1:" + port;
  await mkdir(".tmp", { recursive: true });
  const dataDir = await mkdtemp(path.resolve(".tmp", "desktop-profile-"));
  // The full match and native input checks run focused. Use the normal WebView2
  // scheduling policy there, including when the test minimizes the window.
  const normalTimers =
    process.env.RMUC_DEFAULT_TIMERS === "1" ||
    suites.every((name) =>
      ["smoke-lifecycle.cjs", "smoke-host-keys.cjs"].includes(path.basename(name))
    );
  if (normalTimers) console.log("Using WebView2 default timer and background policies");
  const app = spawn(client, [], {
    cwd: path.dirname(client),
    windowsHide: true,
    stdio: "inherit",
    env: {
      ...process.env,
      WEBVIEW2_USER_DATA_FOLDER: dataDir,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
        "--remote-debugging-port=" +
        port +
        " --remote-debugging-address=127.0.0.1" +
        (normalTimers
          ? ""
          : " --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows"),
    },
  });
  await once(app, "spawn");
  const exited = () => app.exitCode !== null || app.signalCode !== null;
  const close = () => {
    if (!exited() && !app.killed) app.kill();
  };
  process.on("exit", close);
  process.on("SIGINT", () => {
    close();
    process.exit(130);
  });
  try {
    for (let index = 0; index < 150; index++) {
      if (exited()) throw new Error("Packaged application exited before the test");
      try {
        const list = await (
          await fetch(base + "/json/list", { signal: AbortSignal.timeout(1000) })
        ).json();
        if (list.some((item) => item.type === "page" && item.url.includes("tauri.localhost")))
          break;
      } catch {
        /* Wait for this WebView2 to finish initialization. */
      }
      if (index === 149) throw new Error("WebView2 did not start at " + base);
      await delay(120);
    }
    // WebView2 may expose its CDP target before the first navigation commits.
    const check = await chromium.connectOverCDP(base, { timeout: 15000 });
    try {
      for (let tries = 0; tries < 80; tries++) {
        const tab = check
          .contexts()
          .flatMap((c) => c.pages())
          .find((p) => p.url().includes("tauri.localhost"));
        if (tab) {
          await tab.locator(".operator-station").waitFor({ timeout: 15000 });
          break;
        }
        if (tries === 79) throw new Error("WebView2 navigation never committed");
        await delay(150);
      }
    } finally {
      await check.close();
    }
    for (const suite of suites) {
      console.log("DESKTOP", path.basename(client), suite);
      const test = spawn(process.execPath, [path.resolve(suite)], {
        windowsHide: true,
        stdio: "inherit",
        env: {
          ...process.env,
          CLIENT_CDP_URL: base,
          CLIENT_DESKTOP_PID: String(app.pid),
          CLIENT_DESKTOP_EXE: client,
        },
      });
      const extra = /soak-(2027|driving)\.cjs$/.test(suite)
        ? Number(process.env.SOAK_SECONDS || 420)
        : path.basename(suite) === "smoke-lifecycle.cjs" && process.env.RMUC_LIFECYCLE_SPEED === "1"
          ? 623
          : 0;
      const deadline = setTimeout(
        () => {
          console.error("Test stopped responding: " + suite);
          test.kill();
        },
        (180 + extra) * 1000
      );
      deadline.unref();
      const [status] = await once(test, "exit");
      clearTimeout(deadline);
      if (status !== 0) throw new Error(suite + " failed with " + status);
      // The launcher owns the process handle. A secondary PowerShell process
      // can observe termination without having access to the native exit code.
      if (path.basename(suite) === "smoke-drive-exit.cjs") {
        if (!exited())
          await Promise.race([once(app, "exit"), delay(2000, undefined, { ref: false })]);
        if (app.exitCode !== 0 || app.signalCode !== null)
          throw new Error("Desktop did not exit cleanly after WM_CLOSE: " + app.exitCode);
        console.log("PASS native window exited with status 0");
      }
    }
  } finally {
    close();
    if (!exited()) await Promise.race([once(app, "exit"), delay(2500, undefined, { ref: false })]);
    process.removeListener("exit", close);
    // Only delete our current mkdtemp directory after the WebView2 process has exited.
    if (
      exited() &&
      path.dirname(dataDir) === path.resolve(".tmp") &&
      /^desktop-profile-[a-zA-Z0-9]{6}$/.test(path.basename(dataDir))
    ) {
      try {
        await rm(dataDir, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
      } catch (err) {
        console.warn(
          "Temporary WebView profile still in use (" + err.code + "): " + path.basename(dataDir)
        );
      }
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
