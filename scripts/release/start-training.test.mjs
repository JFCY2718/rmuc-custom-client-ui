import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { PassThrough } from "node:stream";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseTrainingArgs,
  startTraining,
  trainingIdentities,
  waitForPeerReady,
  stopOwnedChild,
  runVideoWorker,
  assertVideoPortAvailable,
} from "./start-training.mjs";

const project = fileURLToPath(new URL("../../", import.meta.url));

class Child extends EventEmitter {
  stdout = new PassThrough();
  stderr = new PassThrough();
  connected = true;
  exitCode = null;
  signalCode = null;
  messages = [];
  kills = 0;
  unrefs = 0;
  send(message, callback) {
    this.messages.push(message);
    this.exit(0);
    callback?.();
  }
  kill() {
    this.kills++;
    this.exit(0);
    return true;
  }
  unref() {
    this.unrefs++;
  }
  exit(code) {
    if (this.exitCode !== null) return;
    this.exitCode = code;
    this.emit("exit", code);
  }
}
const tick = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};
const ready = (peer) =>
  peer.stdout.write(
    "READY mqtt://127.0.0.1:3333 RMUC 2027 V1.0.0, team=red, robot=3, ack=success\nCONTROL http://127.0.0.1:18080\n"
  );
function fixture(options = {}) {
  const signals = new EventEmitter(),
    children = [],
    forks = [],
    clients = [],
    logs = [],
    events = [];
  const adapters = {
    directory: path.resolve("test portable directory"),
    signals,
    exists: () => true,
    log: (line) => logs.push(line),
    probeVideoPort: async () => {
      events.push("probe");
    },
    forkProcess: (file, args, settings) => {
      const child = new Child();
      children.push(child);
      forks.push({ file, args, settings });
      events.push("fork");
      return child;
    },
    spawnClient: (file, args, settings) => {
      const child = new Child();
      clients.push({ child, file, args, settings });
      events.push("client");
      return child;
    },
    readinessTimeoutMs: 100,
    stopTimeoutMs: 10,
    ...options,
  };
  return { signals, children, forks, clients, logs, events, adapters };
}

test("probes before starting, waits for both owned READY/CONTROL lines, and launches the visible client", async () => {
  const f = fixture(),
    task = startTraining(f.adapters);
  await tick();
  assert.deepEqual(f.events, ["probe", "fork"]);
  f.children[0].stdout.write(
    "READY mqtt://127.0.0.1:3333 RMUC 2027 V1.0.0, team=red, robot=3, ack=success\n"
  );
  await tick();
  assert.equal(f.forks.length, 1);
  assert.equal(f.clients.length, 0);
  f.children[0].stdout.write("CONT");
  f.children[0].stdout.write("ROL http://127.0.0.1:18080\r\n");
  await tick();
  assert.equal(f.forks.length, 2);
  assert.equal(f.clients.length, 1);
  assert.deepEqual(f.forks[0].args, [
    "on",
    "--team",
    "red",
    "--robot",
    "3",
    "--port",
    "3333",
    "--web-port",
    "18080",
  ]);
  assert.deepEqual(f.forks[1].args.slice(2), [
    "--duration",
    "0",
    "--loops",
    "10000",
    "--fps",
    "60",
  ]);
  const client = f.clients[0];
  assert.equal(client.file, path.join(f.adapters.directory, "RMUC_CustomClient_2027.exe"));
  assert.deepEqual(client.args, ["--local-training"]);
  assert.equal(client.settings.windowsHide, false);
  assert.equal(client.settings.shell, false);
  assert.equal(client.settings.detached, true);
  assert.ok(f.logs.some((line) => line.includes("7 分钟")));
  assert.ok(f.logs.some((line) => line.includes("http://127.0.0.1:18080")));
  client.child.exit(0);
  await task;
  assert.ok(f.children.every((child) => child.messages.join() === "shutdown"));
  assert.equal(client.child.kills, 0);
  assert.equal(f.signals.listenerCount("SIGINT"), 0);
});

test("every named role launches its own matching loopback broker and one-shot desktop identity", async () => {
  assert.deepEqual(
    trainingIdentities.map((p) => p.id),
    [1, 3, 4, 6, 7, 101, 103, 104, 106, 107]
  );
  assert.equal(new Set(trainingIdentities.map((p) => p.filename)).size, 10);
  for (const { id, team, number } of trainingIdentities) {
    const f = fixture({ id }),
      task = startTraining(f.adapters);
    await tick();
    const child = f.children[0];
    assert.deepEqual(f.forks[0].args.slice(1, 5), ["--team", team, "--robot", number]);
    if (id !== 3) ready(child);
    await tick();
    assert.equal(f.clients.length, 0, "wrong role must not be treated as ready");
    child.stdout.write(
      "READY mqtt://127.0.0.1:3333 RMUC 2027 V1.0.0, team=" +
        team +
        ", robot=" +
        id +
        ", ack=success\nCONTROL http://127.0.0.1:18080\n"
    );
    await tick();
    assert.deepEqual(f.clients[0].args, [id === 3 ? "--local-training" : "--local-training=" + id]);
    f.clients[0].child.exit(0);
    await task;
    assert(f.children.every((child) => child.messages.join() === "shutdown"));
  }
});
test("public options expose exactly two local modes and ten canonical identities", () => {
  for (const rehearsal of [false, true]) {
    const flags = rehearsal ? ["--rehearsal"] : [];
    assert.deepEqual(parseTrainingArgs(flags), { rehearsal, id: 3 });
    for (const { id } of trainingIdentities) {
      assert.deepEqual(parseTrainingArgs([...flags, "--id=" + id]), { rehearsal, id });
    }
    for (const value of [
      "03",
      "+3",
      "3 ",
      " 3",
      "3\n",
      "３",
      "3e0",
      "3.0",
      "0",
      "2",
      "5",
      "102",
      "105",
      "108",
      "256",
      "3 --arm",
      "3=4",
      "3&calc",
      "",
      "referee",
    ]) {
      assert.throws(() => parseTrainingArgs([...flags, "--id=" + value]), /启动参数/);
    }
    for (const option of [
      "--arm",
      "--competition",
      "--keyboard",
      "--host=192.168.12.1",
      "--port=3333",
      "--team=red",
      "--id=4",
      "--rehearsal",
      "--video-worker",
    ]) {
      assert.throws(() => parseTrainingArgs([...flags, "--id=3", option]), /启动参数/);
      if (option !== "--id=4" && option !== "--rehearsal")
        assert.throws(() => parseTrainingArgs([...flags, option]), /启动参数/);
    }
  }
  assert.throws(() => parseTrainingArgs(["--rehearsal", "--rehearsal"]), /启动参数/);
});

test("all rehearsal roles wait for their own peer, start local video and never request control", async () => {
  for (const { id, team, number } of trainingIdentities) {
    const flags = ["--rehearsal"];
    if (id !== 3) flags.push("--id=" + id);
    const f = fixture(parseTrainingArgs(flags));
    const task = startTraining(f.adapters);
    await tick();
    assert.deepEqual(f.events, ["probe", "fork"]);
    const peer = f.children[0];
    peer.stdout.write("CONTROL http://127.0.0.1:18080\n");
    peer.stdout.write(
      "READY mqtt://127.0.0.1:3333 RMUC 2027 V1.0.0, team=" + team + ", robot=" + id + "0\n"
    );
    await tick();
    assert.equal(f.clients.length, 0);
    peer.stdout.write(
      "READY mqtt://127.0.0.1:3333 RMUC 2027 V1.0.0, team=" +
        team +
        ", robot=" +
        id +
        ", ack=success\r\n"
    );
    await tick();
    assert.deepEqual(f.events, ["probe", "fork", "fork", "client"]);
    assert.deepEqual(f.forks[0].args, [
      "on",
      "--team",
      team,
      "--robot",
      number,
      "--port",
      "3333",
      "--web-port",
      "18080",
    ]);
    const training = path.join(f.adapters.directory, "training");
    for (const helper of f.forks) {
      assert.equal(helper.settings.execPath, path.join(training, "runtime/node.exe"));
      assert.deepEqual(helper.settings.execArgv, []);
      assert.equal(helper.settings.windowsHide, true);
    }
    assert.deepEqual(f.forks[1].args, [
      "--video-worker",
      path.join(training, "simulator/video-sender.mjs"),
      "--duration",
      "0",
      "--loops",
      "10000",
      "--fps",
      "60",
    ]);
    const client = f.clients[0];
    assert.deepEqual(client.args, [id === 3 ? "--local-rehearsal" : "--local-rehearsal=" + id]);
    assert.equal(client.settings.shell, false);
    assert.ok(f.logs.some((line) => line.includes("本机比赛演练") && line.includes("仅接收")));
    assert.equal(
      f.logs.some((line) => line.includes("F8")),
      number !== "7"
    );
    assert.ok(f.logs.some((line) => line.includes("F10")));
    client.child.exit(0);
    await task;
    assert.ok(f.children.every((child) => child.messages.join() === "shutdown"));
    assert.equal(client.child.kills, 0);
  }
});

test("source launcher resolves the prepared runtime and the current root executable", async () => {
  const f = fixture({ directory: undefined, rehearsal: true });
  const task = startTraining(f.adapters);
  await tick();
  ready(f.children[0]);
  await tick();
  const runtime = path.join(project, ".tmp/portable-training/runtime/node.exe");
  assert.equal(f.forks[0].settings.execPath, runtime);
  assert.equal(f.forks[1].settings.execPath, runtime);
  assert.equal(f.clients[0].file, path.join(project, "RMUC_CustomClient_2027.exe"));
  f.clients[0].child.exit(0);
  await task;
});

test("rehearsal fails before a probe if the mode, desktop, runtime or video kit is invalid", async () => {
  for (const rehearsal of [null, 0, 1, "false", "real"]) {
    const f = fixture({ rehearsal });
    await assert.rejects(startTraining(f.adapters), /启动模式/);
    assert.deepEqual(f.events, []);
  }
  for (const file of [
    "node.exe",
    "training.mjs",
    "video-sender.mjs",
    "default.hevc",
    "RMUC_CustomClient_2027.exe",
  ]) {
    const f = fixture({ rehearsal: true, exists: (name) => path.basename(name) !== file });
    await assert.rejects(startTraining(f.adapters), /训练包文件缺失/);
    assert.deepEqual(f.events, []);
  }
});

test(
  "the real rehearsal CMD selects only the bundled runtime and passes one fixed local flag",
  {
    skip: process.platform !== "win32",
  },
  () => {
    // Use an inert entry point instead of the simulator. No broker, client, or ports are needed.
    const parent = path.join(project, ".tmp");
    mkdirSync(parent, { recursive: true });
    const root = mkdtempSync(path.join(parent, "launcher-test-"));
    const entry = "一键比赛演练.cmd";
    try {
      for (const source of [false, true]) {
        const cwd = path.join(root, source ? "工作区 空格" : "便携包 空格");
        const runtime = path.join(
          cwd,
          source ? ".tmp/portable-training" : "training",
          "runtime/node.exe"
        );
        const script = path.join(
          cwd,
          source ? "scripts/release/start-training.mjs" : "start-training.mjs"
        );
        mkdirSync(path.dirname(runtime), { recursive: true });
        mkdirSync(path.dirname(script), { recursive: true });
        copyFileSync(path.join(project, entry), path.join(cwd, entry));
        copyFileSync(process.execPath, runtime);
        writeFileSync(
          script,
          "console.log(JSON.stringify([process.execPath, process.cwd(), ...process.argv.slice(2), process.env.NODE_OPTIONS || null, process.env.NODE_PATH || null]));\n"
        );
        const run = spawnSync(
          path.join(process.env.SystemRoot, "System32/cmd.exe"),
          ["/d", "/c", entry, "--id=103"],
          {
            cwd,
            timeout: 10000,
            encoding: "utf8",
            shell: false,
            windowsHide: true,
            env: { ...process.env, PATH: "", NODE_OPTIONS: "--no-warnings", NODE_PATH: "unused" },
          }
        );
        assert.ifError(run.error);
        assert.equal(run.status, 0, run.stderr + run.stdout);
        assert.deepEqual(JSON.parse(run.stdout), [runtime, cwd, "--rehearsal", null, null]);
      }
    } finally {
      if (
        path.dirname(root) === parent &&
        /^launcher-test-[a-zA-Z0-9]{6}$/.test(path.basename(root))
      )
        rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    }
  }
);

test("invalid profiles fail before probing any port", async () => {
  for (const id of [2, 5, 100, 102, 108, 203, "103", true, null]) {
    const f = fixture({ id });
    await assert.rejects(startTraining(f.adapters), /未知/);
    assert.deepEqual(f.events, []);
  }
});
test("a UDP conflict starts no processes and never touches somebody else's service", async () => {
  const f = fixture({
    probeVideoPort: async () => {
      throw new Error("UDP occupied");
    },
  });
  await assert.rejects(startTraining(f.adapters), /UDP occupied/);
  assert.equal(f.children.length, 0);
  assert.equal(f.clients.length, 0);
});

test("an existing peer/port failure does not start video or client or reuse existing readiness", async () => {
  const f = fixture(),
    task = startTraining(f.adapters);
  const failed = assert.rejects(task, /提前退出|就绪前退出/);
  await tick();
  f.children[0].stderr.write("This training directory is already running\n");
  f.children[0].exit(1);
  await failed;
  assert.equal(f.forks.length, 1);
  assert.equal(f.clients.length, 0);
  assert.equal(f.children[0].kills, 0);
});

test("timeout and mismatched identity do not launch the downstream processes", async () => {
  const f = fixture({ readinessTimeoutMs: 10 }),
    task = startTraining(f.adapters);
  const failed = assert.rejects(task, /超时/);
  await tick();
  f.children[0].stdout.write(
    "READY mqtt://127.0.0.1:3333 RMUC 2027 V1.0.0, team=blue, robot=103\nCONTROL http://127.0.0.1:18080\n"
  );
  await failed;
  assert.equal(f.clients.length, 0);
  assert.equal(f.forks.length, 1);
  assert.deepEqual(f.children[0].messages, ["shutdown"]);
});

test("Ctrl+C during startup cleans only its peer and cancels later client launch", async () => {
  const f = fixture(),
    task = startTraining(f.adapters);
  await tick();
  f.signals.emit("SIGINT");
  await task;
  assert.deepEqual(f.children[0].messages, ["shutdown"]);
  assert.equal(f.clients.length, 0);
});

test("console shutdown cleans owned helpers without killing the already visible client", async () => {
  const f = fixture(),
    task = startTraining(f.adapters);
  await tick();
  ready(f.children[0]);
  await tick();
  f.signals.emit("SIGHUP");
  await task;
  assert.ok(f.children.every((child) => child.messages.join() === "shutdown"));
  assert.equal(f.clients[0].child.kills, 0);
  assert.equal(f.clients[0].child.unrefs, 1);
});

test("unexpected helper failure cleans its sibling but leaves the user client alive", async () => {
  const f = fixture(),
    task = startTraining(f.adapters);
  const failed = assert.rejects(task, /video failed/);
  await tick();
  ready(f.children[0]);
  await tick();
  f.children[1].emit("error", new Error("video failed"));
  await failed;
  assert.deepEqual(f.children[0].messages, ["shutdown"]);
  assert.equal(f.clients[0].child.kills, 0);
});

test("owned-child fallback targets only the passed child handle after graceful timeout", async () => {
  const child = new Child();
  child.send = (message) => child.messages.push(message);
  await stopOwnedChild(child, 5);
  assert.deepEqual(child.messages, ["shutdown"]);
  assert.equal(child.kills, 1);
});

test("readiness printed on stderr cannot satisfy the owned stdout handshake", async () => {
  const child = new Child();
  const failed = assert.rejects(waitForPeerReady(child, { timeoutMs: 5 }), /超时/);
  child.stderr.write(
    "READY mqtt://127.0.0.1:3333 RMUC 2027 V1.0.0, team=red, robot=3\nCONTROL http://127.0.0.1:18080\n"
  );
  await failed;
});

test("UDP probe requests exclusive loopback binding and releases its own mock socket", async () => {
  const socket = new EventEmitter();
  let closed = 0;
  socket.bind = (port, host, callback) => {
    assert.equal(port, 3334);
    assert.equal(host, "127.0.0.1");
    callback();
  };
  socket.close = (callback) => {
    closed++;
    callback?.();
  };
  await assertVideoPortAvailable({
    createSocket: (settings) => {
      assert.deepEqual(settings, { type: "udp4", reuseAddr: false });
      return socket;
    },
  });
  assert.equal(closed, 1);
  const blocked = new EventEmitter();
  blocked.bind = () => blocked.emit("error", new Error("EADDRINUSE"));
  blocked.close = () => {
    closed++;
  };
  await assert.rejects(assertVideoPortAvailable({ createSocket: () => blocked }), /EADDRINUSE/);
  assert.equal(closed, 2);
});

test("video worker converts owner IPC shutdown/disconnect into sender stop without a native process", async () => {
  for (const event of ["message", "disconnect"]) {
    const signals = new EventEmitter();
    signals.send = () => {};
    let stops = 0;
    const task = runVideoWorker("mock-sender.mjs", ["--duration", "0"], {
      signals,
      load: async () => ({
        main: (args) => {
          assert.deepEqual(args, ["--duration", "0"]);
          return new Promise((resolve) =>
            signals.once("SIGTERM", () => {
              stops++;
              resolve();
            })
          );
        },
      }),
    });
    await tick();
    signals.emit(event, "shutdown");
    await task;
    assert.equal(stops, 1);
    assert.equal(signals.listenerCount("disconnect"), 0);
  }
});

test("video worker remembers an owner disconnect received while its sender module is loading", async () => {
  const signals = new EventEmitter();
  signals.send = () => {};
  let finishLoad,
    stops = 0;
  const task = runVideoWorker("mock-sender.mjs", [], {
    signals,
    load: () =>
      new Promise((resolve) => {
        finishLoad = resolve;
      }),
  });
  signals.emit("disconnect");
  finishLoad({
    main: () =>
      new Promise((resolve) =>
        signals.once("SIGTERM", () => {
          stops++;
          resolve();
        })
      ),
  });
  await task;
  assert.equal(stops, 1);
  await assert.rejects(
    runVideoWorker("unused", [], { signals: new EventEmitter() }),
    /owning IPC parent/
  );
});
