import { readFileSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const source = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(source, "../../..");
const out = path.join(project, ".tmp/arena");
const { chromium } = createRequire(import.meta.url)(path.join(out, "node_modules/playwright"));
const started = performance.now();
const { values } = parseArgs({
  options: {
    mode: { type: "string", default: "preview" },
    software: { type: "boolean", default: false },
  },
});
if (!["preview", "validate", "video"].includes(values.mode))
  throw new Error("mode: preview|validate|video");
for (const folder of ["runtime/Temp", "runtime/Local", "runtime/Roaming", "browser-profile"])
  mkdirSync(path.join(out, folder), { recursive: true });
const context = await chromium.launchPersistentContext(path.join(out, "browser-profile"), {
  channel: "chromium",
  headless: true,
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  args: [
    ...(values.software
      ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
      : ["--enable-gpu", "--use-angle=d3d11", "--force-high-performance-gpu"]),
    "--disable-background-networking",
    "--disable-component-update",
    "--no-first-run",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
  env: {
    ...process.env,
    TEMP: path.join(out, "runtime/Temp"),
    TMP: path.join(out, "runtime/Temp"),
    LOCALAPPDATA: path.join(out, "runtime/Local"),
    APPDATA: path.join(out, "runtime/Roaming"),
  },
});
let encoder;
try {
  await context.setOffline(true);
  const page = context.pages()[0] ?? (await context.newPage());
  page.on("pageerror", (error) => console.error("Scene:", error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "arena.local") return route.abort();
    if (url.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#171d22;overflow:hidden}canvas{display:block;width:1920px!important;height:1080px!important}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script></head><body><script type="module" src="/scene.mjs"></script></body></html>',
      });
    const root = url.pathname.startsWith("/three/") ? path.join(out, "node_modules/three") : source;
    const relative = url.pathname.startsWith("/three/")
      ? url.pathname.slice(7)
      : url.pathname.slice(1);
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep)) return route.abort();
    try {
      return await route.fulfill({
        contentType: "application/javascript",
        body: readFileSync(file),
      });
    } catch {
      return route.abort();
    }
  });
  await page.goto("https://arena.local/");
  await page.waitForFunction(() => window.arenaReady, undefined, { timeout: 120000 });
  console.log(
    "Renderer",
    await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2"),
        ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    })
  );
  if (values.mode === "validate") {
    const hashes = [];
    for (const time of [0, 10]) {
      await page.evaluate((t) => window.renderFrame(t), time);
      hashes.push(
        createHash("sha256")
          .update(await page.screenshot({ type: "png" }))
          .digest("hex")
      );
    }
    if (hashes[0] !== hashes[1]) throw new Error("Loop endpoint images differ");
    console.log("Loop endpoints are byte-identical:", hashes[0]);
  } else if (values.mode === "preview") {
    for (const [index, time] of [0.4, 3.5].entries()) {
      await page.evaluate((t) => window.renderFrame(t), time);
      const filename = path.join(out, `preview${index + 1}.png`);
      await page.screenshot({ path: filename, type: "png" });
      console.log(filename);
    }
  } else {
    const executable = path.join(
      project,
      ".tmp/media-tools/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe"
    );
    if (!statSync(executable).isFile()) throw new Error("Local ffmpeg is missing");
    encoder = spawn(
      executable,
      [
        "-y",
        "-hide_banner",
        "-loglevel",
        "warning",
        "-f",
        "image2pipe",
        "-vcodec",
        "png",
        "-framerate",
        "60",
        "-i",
        "pipe:0",
        "-an",
        "-vf",
        "scale=1920:1080:out_color_matrix=bt709,format=yuv420p",
        "-c:v",
        "libx265",
        "-preset",
        "medium",
        "-b:v",
        "5500k",
        "-maxrate",
        "5500k",
        "-bufsize",
        "11000k",
        "-x265-params",
        "aud=1:repeat-headers=1:open-gop=0:bframes=0:keyint=30:min-keyint=30:scenecut=0:level-idc=4.1:high-tier=0:strict-cbr=1:pools=6",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-colorspace",
        "bt709",
        "-f",
        "hevc",
        path.join(out, "arena27.hevc"),
      ],
      {
        windowsHide: true,
        stdio: ["pipe", "ignore", "inherit"],
        env: {
          ...process.env,
          TEMP: path.join(out, "runtime/Temp"),
          TMP: path.join(out, "runtime/Temp"),
        },
      }
    );
    const finished = once(encoder, "exit");
    for (let frame = 0; frame < 600; frame++) {
      await page.evaluate((t) => window.renderFrame(t), frame / 60);
      const png = await page.screenshot({ type: "png" });
      if (!encoder.stdin.write(png)) await once(encoder.stdin, "drain");
      if (frame % 30 === 0)
        console.log(
          `Frame ${frame}/600 · ${((performance.now() - started) / 1000).toFixed(1)}s elapsed`
        );
    }
    encoder.stdin.end();
    const [code] = await finished;
    if (code !== 0) throw new Error("ffmpeg exited " + code);
    console.log(path.join(out, "arena27.hevc"));
    console.log(`Render completed in ${((performance.now() - started) / 1000).toFixed(1)}s`);
    encoder = undefined;
  }
} finally {
  encoder?.kill();
  await context.close();
}
