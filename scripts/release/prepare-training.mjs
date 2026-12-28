import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { accessUnits, MAX_FILE_BYTES } from "../../simulator/video-sender.mjs";

export const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const destination = path.join(project, ".tmp/portable-training");
const launcher = String.raw`import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { fork } from 'node:child_process';
const base = path.dirname(fileURLToPath(import.meta.url));
const pipe = '\\\\.\\pipe\\rmuc-training-' + createHash('sha256').update(base.toLowerCase()).digest('hex').slice(0, 20);
const [action = 'on', ...args] = process.argv.slice(2);
if (action === '--child') {
  process.argv = [process.execPath, path.join(base, 'simulator/mqtt-2027.mjs'), ...args];
  let loaded = false, stopping = false;
  const stop = () => { stopping = true; if (loaded) process.emit('SIGTERM'); };
  process.on('message', (message) => { if (message === 'shutdown') stop(); });
  process.on('disconnect', stop);
  await import('./simulator/mqtt-2027.mjs');
  loaded = true;
  process.channel?.unref();
  if (stopping) stop();
} else if (action === 'status' || action === 'off') {
  const client = net.createConnection(pipe);
  client.setTimeout(4000, () => client.destroy(new Error('Control timeout')));
  client.on('connect', () => client.write(action + '\n'));
  client.on('data', (data) => process.stdout.write(data));
  client.on('error', (error) => {
    if (error.code === 'ENOENT' || error.code === 'ECONNREFUSED') console.log('STOPPED');
    else { console.error(error.message); process.exitCode = 1; }
  });
} else if (action === 'on') {
  if (!args.some((arg) => arg === '--web-port' || arg.startsWith('--web-port=')) && !args.includes('--help')) args.push('--web-port', '18080');
  let child, stopping = false, watchdog;
  const waiting = new Set();
  const control = net.createServer((socket) => {
    socket.setTimeout(1500, () => socket.destroy());
    socket.once('data', (data) => {
      const command = data.toString().trim();
      if (command === 'status') socket.end(stopping ? 'STOPPING\n' : 'RUNNING\n');
      else if (command === 'off') { socket.setTimeout(0); waiting.add(socket); shutdown(); }
      else socket.end('Unknown command\n');
    });
    socket.on('error', () => {});
  });
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    if (child?.connected) child.send('shutdown');
    watchdog = setTimeout(() => child?.kill(), 2000);
    watchdog.unref();
  };
  control.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? 'This training directory is already running. Use training.cmd status/off.' : error.message);
    process.exitCode = 1;
  });
  control.listen(pipe, () => {
    child = fork(fileURLToPath(import.meta.url), ['--child', ...args], { execPath: process.execPath, stdio: ['inherit', 'inherit', 'inherit', 'ipc'], windowsHide: true });
    child.on('exit', (code) => {
      clearTimeout(watchdog);
      for (const socket of waiting) socket.end('STOPPED\n');
      control.close();
      process.exitCode = stopping ? 0 : code ?? 1;
    });
    child.on('error', (error) => { console.error(error.message); shutdown(); control.close(); process.exitCode = 1; });
  });
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('message', (message) => { if (message === 'shutdown') shutdown(); });
  process.on('disconnect', shutdown);
  process.channel?.unref();
} else {
  console.error('Usage: training.cmd on [simulator options] | off | status');
  process.exitCode = 1;
}
`;

export async function prepareTraining({ node = process.execPath, nodeLicense, videoFixture } = {}) {
  if (process.platform !== "win32") throw new Error("Build this Windows distribution on Windows");
  const version = execFileSync(node, ["--version"], { encoding: "utf8" }).trim();
  if (Number(version.match(/^v(\d+)/)?.[1]) < 20) throw new Error("Node >=20 required");
  const fixtureSource = path.resolve(
    videoFixture ?? path.join(project, "simulator/fixtures/color-bars.hevc")
  );
  if (statSync(fixtureSource).size > MAX_FILE_BYTES)
    throw new Error("Video fixture exceeds 64 MiB");
  const fixtureBytes = readFileSync(fixtureSource);
  const fixtureUnits = accessUnits(fixtureBytes).length;
  // Read cached license before replacing the generated directory.
  const cached = nodeLicense ?? path.join(destination, "licenses/node-LICENSE.txt");
  const previousManifest = path.join(destination, "distribution-manifest.json");
  const matchingCache =
    nodeLicense ||
    (existsSync(previousManifest) &&
      JSON.parse(readFileSync(previousManifest, "utf8")).nodeVersion === version);
  const license =
    matchingCache && existsSync(cached)
      ? readFileSync(cached)
      : Buffer.from(
          await (async () => {
            const response = await fetch(
              `https://raw.githubusercontent.com/nodejs/node/${version}/LICENSE`
            );
            if (!response.ok)
              throw new Error("Cannot fetch matching Node license; pass --node-license PATH");
            return response.text();
          })()
        );
  if (!license.toString().includes("Node.js is licensed") || license.length < 10000)
    throw new Error("Incomplete Node license");
  if (path.resolve(destination) !== path.join(project, ".tmp", "portable-training"))
    throw new Error("Unsafe output directory");
  rmSync(destination, { recursive: true, force: true });
  const copy = (source, target) => {
    mkdirSync(path.dirname(target), { recursive: true });
    cpSync(source, target, { recursive: true });
  };
  const put = (target, value) => {
    const filename = path.join(destination, target);
    mkdirSync(path.dirname(filename), { recursive: true });
    writeFileSync(filename, value);
  };
  copy(node, path.join(destination, "runtime/node.exe"));
  put("licenses/node-LICENSE.txt", license);
  for (const filename of [
    "mqtt-2027.mjs",
    "season27-state.mjs",
    "simulation-clock.mjs",
    "control-state.mjs",
    "control-server.mjs",
    "control.html",
    "video-sender.mjs",
  ])
    copy(path.join(project, "simulator", filename), path.join(destination, "simulator", filename));
  copy(
    path.join(project, "src/protocol/season27/rmuc_2027.proto"),
    path.join(destination, "src/protocol/season27/rmuc_2027.proto")
  );
  const seen = new Set(),
    packages = [];
  function include(name, from = path.join(project, "package.json")) {
    const require = createRequire(from);
    let entry;
    try {
      entry = require.resolve(name + "/package.json");
    } catch {
      entry = require.resolve(name);
    }
    let directory = path.dirname(entry),
      metadata;
    for (;;) {
      const manifest = path.join(directory, "package.json");
      if (existsSync(manifest)) {
        const parsed = JSON.parse(readFileSync(manifest, "utf8"));
        if (parsed.name === name) {
          metadata = parsed;
          break;
        }
      }
      const parent = path.dirname(directory);
      if (parent === directory) throw new Error("Cannot locate package " + name);
      directory = parent;
    }
    if (seen.has(directory)) return;
    seen.add(directory);
    const relative = path.relative(project, directory);
    if (!relative.startsWith("node_modules" + path.sep))
      throw new Error("Dependency outside project: " + directory);
    const target = path.join(destination, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    cpSync(directory, target, {
      recursive: true,
      filter: (source) =>
        source === directory ||
        !path.relative(directory, source).split(path.sep).includes("node_modules"),
    });
    const licenses = readdirSync(directory).filter(
      (file) =>
        /^(licen[sc]e|copying|notice)([.\-_]|$)/i.test(file) &&
        statSync(path.join(directory, file)).isFile()
    );
    if (!licenses.length) throw new Error("Missing license: " + name);
    packages.push({
      name,
      version: metadata.version,
      license: metadata.license,
      path: relative.replaceAll("\\", "/"),
      licenseFiles: licenses,
    });
    for (const dependency of Object.keys(metadata.dependencies ?? {}))
      include(dependency, path.join(directory, "package.json"));
    for (const dependency of Object.keys(metadata.optionalDependencies ?? {})) {
      try {
        require.resolve(dependency);
      } catch {
        continue;
      }
      include(dependency, path.join(directory, "package.json"));
    }
  }
  include("aedes");
  include("protobufjs");
  put("training.mjs", launcher);
  put("simulator/fixtures/default.hevc", fixtureBytes);
  put(
    "simulator/fixtures/color-bars.hevc",
    readFileSync(path.join(project, "simulator/fixtures/color-bars.hevc"))
  );
  put(
    "color-bars.cmd",
    '@echo off\r\n"%~dp0runtime\\node.exe" "%~dp0simulator\\video-sender.mjs" --file "%~dp0simulator\\fixtures\\color-bars.hevc" --duration 180 --loops 10000 %*\r\nexit /b %errorlevel%\r\n'
  );
  put(
    "video.cmd",
    '@echo off\r\n"%~dp0runtime\\node.exe" "%~dp0simulator\\video-sender.mjs" --duration 180 --loops 10000 %*\r\nexit /b %errorlevel%\r\n'
  );
  put(
    "training.cmd",
    '@echo off\r\n"%~dp0runtime\\node.exe" "%~dp0training.mjs" %*\r\nexit /b %errorlevel%\r\n'
  );
  for (const action of ["on", "off", "status"])
    put(
      action + ".cmd",
      '@echo off\r\ncall "%~dp0training.cmd" ' + action + " %*\r\nexit /b %errorlevel%\r\n"
    );
  copy(
    path.join(project, "scripts/release/prepare-training.md"),
    path.join(destination, "README.md")
  );
  const inventory = [];
  function walk(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const filename = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(filename);
      else {
        const data = readFileSync(filename);
        inventory.push({
          path: path.relative(destination, filename).replaceAll("\\", "/"),
          bytes: data.length,
          sha256: createHash("sha256").update(data).digest("hex"),
        });
      }
    }
  }
  walk(destination);
  const report = {
    nodeVersion: version,
    nodeSource: path.basename(node),
    nodeLicenseSource: `https://raw.githubusercontent.com/nodejs/node/${version}/LICENSE`,
    videoFixture: {
      source: path.basename(fixtureSource),
      bytes: fixtureBytes.length,
      accessUnits: fixtureUnits,
      sha256: createHash("sha256").update(fixtureBytes).digest("hex"),
    },
    packages,
    fileCount: inventory.length,
    bytes: inventory.reduce((total, file) => total + file.bytes, 0),
    files: inventory,
  };
  put("distribution-manifest.json", JSON.stringify(report, null, 2) + "\n");
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2),
    option = (name) => {
      const i = args.indexOf(name);
      return i < 0 ? undefined : args[i + 1];
    };
  const report = await prepareTraining({
    node: option("--node"),
    nodeLicense: option("--node-license"),
    videoFixture: option("--video-fixture"),
  });
  console.log(
    JSON.stringify(
      {
        destination,
        node: report.nodeVersion,
        packages: report.packages.length,
        bytes: report.bytes,
      },
      null,
      2
    )
  );
}
