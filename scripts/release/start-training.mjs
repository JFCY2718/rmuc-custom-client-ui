import { fork, spawn } from "node:child_process";
import dgram from "node:dgram";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ownFile = fileURLToPath(import.meta.url);
const scriptDirectory = path.dirname(ownFile);
const project = path.resolve(scriptDirectory, "../..");
// The source-tree CMD uses the already prepared offline runtime. An extracted
// kit is self-contained, even when its parent folders happen to be scripts/release.
const workspace =
  path.join(project, "scripts/release/start-training.mjs") === ownFile &&
  existsSync(path.join(project, "src-tauri/Cargo.toml")) &&
  !existsSync(path.join(scriptDirectory, "training/runtime/node.exe"));
const defaultDirectory = workspace ? project : scriptDirectory;
const roles = { 1: "重装", 3: "步兵1", 4: "步兵2", 6: "空中系统", 7: "哨兵" };
export const trainingIdentities = ["red", "blue"].flatMap((team) =>
  Object.entries(roles).map(([number, name]) => {
    const id = Number(number) + (team === "blue" ? 100 : 0);
    const side = team === "blue" ? "蓝方" : "红方";
    return { id, team, number, side, filename: side + number.padStart(2, "0") + name + ".cmd" };
  })
);
function trainingIdentity(id) {
  const match = trainingIdentities.find((identity) => identity.id === id);
  if (!match) throw new Error("未知的 2027 本机联调身份");
  return match;
}

/** Only a local mode and an exact known ID can cross the public CLI boundary. */
export function parseTrainingArgs(args) {
  const rehearsal = args[0] === "--rehearsal";
  const options = rehearsal ? args.slice(1) : args;
  if (!options.length) return { rehearsal, id: 3 };
  if (options.length === 1) {
    const match = trainingIdentities.find(({ id }) => options[0] === "--id=" + id);
    if (match) return { rehearsal, id: match.id };
  }
  throw new Error("未识别启动参数，请使用 --help 查看本机模式和可选身份");
}

export function assertVideoPortAvailable({ createSocket = dgram.createSocket } = {}) {
  return new Promise((resolve, reject) => {
    const socket = createSocket({ type: "udp4", reuseAddr: false });
    socket.once("error", (error) => {
      try {
        socket.close();
      } catch {
        /* An unbound probe owns no external resources. */
      }
      reject(new Error(`无法独占监听 127.0.0.1:3334，未启动训练：${error.message}`));
    });
    socket.bind(3334, "127.0.0.1", () => socket.close(resolve));
  });
}

export function waitForPeerReady(child, { signal, timeoutMs = 10000, id = 3 } = {}) {
  const { team } = trainingIdentity(id);
  const expected = "READY mqtt://127.0.0.1:3333 RMUC 2027 V1.0.0, team=" + team + ", robot=" + id;
  return new Promise((resolve, reject) => {
    let ready = false,
      control = false,
      buffer = "";
    const finish = (error) => {
      clearTimeout(timer);
      child.stdout.off("data", data);
      child.off("exit", exit);
      child.off("error", fail);
      signal?.removeEventListener("abort", abort);
      error ? reject(error) : resolve();
    };
    const data = (chunk) => {
      buffer += chunk.toString();
      if (buffer.length > 65536) return finish(new Error("训练对端启动输出过长"));
      let newline;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (line === expected || line.startsWith(expected + ",")) ready = true;
        if (line === "CONTROL http://127.0.0.1:18080") control = true;
        if (ready && control) return finish();
      }
    };
    const exit = (code) =>
      finish(new Error(`训练对端在就绪前退出（${code}）；可能已有实例或端口被占用`));
    const fail = (error) => finish(error);
    const abort = () => finish(new Error("训练启动已取消"));
    const timer = setTimeout(() => finish(new Error("等待训练对端 READY/CONTROL 超时")), timeoutMs);
    child.stdout.on("data", data);
    child.once("exit", exit);
    child.once("error", fail);
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
  });
}

export async function stopOwnedChild(child, timeoutMs = 2000) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      child.off("exit", finish);
      resolve();
    };
    const timer = setTimeout(() => {
      child.kill();
      finish();
    }, timeoutMs);
    child.once("exit", finish);
    try {
      if (child.connected)
        child.send("shutdown", (error) => {
          if (error) {
            child.kill();
            finish();
          }
        });
      else {
        child.kill();
        finish();
      }
    } catch {
      child.kill();
      finish();
    }
  });
}

/** Copy this file beside RMUC_CustomClient_2027.exe and training/.
 * Tests inject process/probe adapters and never bind the production ports.
 */
export async function startTraining({
  id = 3,
  rehearsal = false,
  directory = defaultDirectory,
  forkProcess = fork,
  spawnClient = spawn,
  probeVideoPort = assertVideoPortAvailable,
  exists = existsSync,
  signals = process,
  log = (line) => console.log(line),
  readinessTimeoutMs = 10000,
  stopTimeoutMs = 2000,
} = {}) {
  const { team, number, side } = trainingIdentity(id);
  if (typeof rehearsal !== "boolean") throw new Error("未知的本机启动模式");
  const training = path.join(
    directory,
    workspace && directory === project ? ".tmp/portable-training" : "training"
  );
  const runtime = path.join(training, "runtime/node.exe");
  const peerFile = path.join(training, "training.mjs");
  const videoFile = path.join(training, "simulator/video-sender.mjs");
  const fixture = path.join(training, "simulator/fixtures/default.hevc");
  const clientFile = path.join(directory, "RMUC_CustomClient_2027.exe");
  for (const file of [runtime, peerFile, videoFile, fixture, clientFile])
    if (!exists(file)) throw new Error(`训练包文件缺失：${file}`);
  const controller = new AbortController(),
    owned = [];
  let client, cleanup, failure, resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });
  function shutdown(reason) {
    if (cleanup) return cleanup;
    controller.abort();
    cleanup = Promise.resolve().then(async () => {
      log(`训练结束：${reason}。仅清理本次启动的视频和协议对端。`);
      client?.unref();
      await Promise.all(owned.map((child) => stopOwnedChild(child, stopTimeoutMs)));
      resolveDone();
    });
    return cleanup;
  }
  const interrupt = () => {
    void shutdown("控制台中断/关闭");
  };
  signals.on("SIGINT", interrupt);
  signals.on("SIGTERM", interrupt);
  signals.on("SIGHUP", interrupt);
  const own = (child, label) => {
    owned.push(child);
    child.once("error", (error) => {
      if (!controller.signal.aborted) {
        failure = error;
        void shutdown(`${label}异常`);
      }
    });
    child.once("exit", (code) => {
      if (!controller.signal.aborted) {
        failure = new Error(`${label}提前退出（${code}）`);
        void shutdown(failure.message);
      }
    });
    return child;
  };
  try {
    log("本地训练：先检查 127.0.0.1:3334；不会接管已运行的模拟器或客户端。");
    await probeVideoPort();
    if (controller.signal.aborted) {
      await done;
      if (failure) throw failure;
      return;
    }
    const peer = own(
      forkProcess(
        peerFile,
        ["on", "--team", team, "--robot", number, "--port", "3333", "--web-port", "18080"],
        {
          cwd: directory,
          execPath: runtime,
          execArgv: [],
          stdio: ["ignore", "pipe", "pipe", "ipc"],
          windowsHide: true,
        }
      ),
      "协议对端"
    );
    peer.stderr.on("data", (chunk) => log(`对端：${chunk.toString().trim()}`));
    await waitForPeerReady(peer, { signal: controller.signal, timeoutMs: readinessTimeoutMs, id });
    if (controller.signal.aborted) {
      await done;
      if (failure) throw failure;
      return;
    }
    // Keep draining our peer's pipe after the handshake without retaining logs.
    peer.stdout.resume();
    own(
      forkProcess(
        ownFile,
        ["--video-worker", videoFile, "--duration", "0", "--loops", "10000", "--fps", "60"],
        {
          cwd: directory,
          execPath: runtime,
          execArgv: [],
          stdio: ["ignore", "inherit", "inherit", "ipc"],
          windowsHide: true,
        }
      ),
      "图传发送器"
    );
    const mode = rehearsal ? "--local-rehearsal" : "--local-training";
    client = spawnClient(clientFile, [id === 3 ? mode : mode + "=" + id], {
      cwd: directory,
      stdio: "ignore",
      detached: true,
      windowsHide: false,
      shell: false,
    });
    client.once("error", (error) => {
      failure = error;
      void shutdown("客户端启动失败");
    });
    client.once("exit", () => {
      void shutdown("客户端已退出");
    });
    if (rehearsal) {
      log(
        "本机比赛演练 · 127.0.0.1:3333 · 默认仅接收。需要发送时，在客户端打开“控制接管”核对机体。"
      );
      log(
        number === "7"
          ? "哨兵使用干预指令，不支持键鼠。按 F10 解除接管。"
          : "若已手动授权键鼠，在作战视图按 F8 启动，按 Esc 停止。按 F10 解除全部接管。"
      );
    }
    log(
      "控制页 http://127.0.0.1:18080（不自动打开浏览器）。本机身份为" +
        side +
        " " +
        number +
        " 号。"
    );
    log(
      "建议进行 7 分钟演练：观察遥测、网页改值、暂停/恢复和图传。本地合成数据不代表真实裁判网络或设备验收。"
    );
    log(
      "不会在 7 分钟时自动停止。关闭客户端、按 Ctrl+C 或关闭本控制台可结束本套训练；控制台退出不会强关客户端。"
    );
    await done;
  } catch (error) {
    if (!controller.signal.aborted) failure = error;
    await shutdown("启动取消或失败");
  } finally {
    signals.off("SIGINT", interrupt);
    signals.off("SIGTERM", interrupt);
    signals.off("SIGHUP", interrupt);
  }
  if (failure) throw failure;
}

export async function runVideoWorker(
  filename,
  args,
  { signals = process, load = (file) => import(pathToFileURL(file)) } = {}
) {
  if (!signals.send) throw new Error("Video worker requires its owning IPC parent");
  let initialized = false,
    stopping = false;
  const stop = () => {
    stopping = true;
    if (initialized) signals.emit("SIGTERM");
  };
  const message = (message) => {
    if (message === "shutdown") stop();
  };
  signals.on("message", message);
  signals.on("disconnect", stop);
  try {
    const { main } = await load(filename);
    const sending = main(args);
    initialized = true;
    signals.channel?.unref();
    if (stopping) stop();
    await sending;
  } finally {
    signals.off("message", message);
    signals.off("disconnect", stop);
  }
}

async function main(args) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(
      [
        "training\\runtime\\node.exe start-training.mjs [--rehearsal] [--id=103]",
        "默认启动本机联调。--rehearsal 使用本机比赛演练，启动后仅接收，必须手动接管。",
        "默认红方 3 号。可选红方 1、3、4、6、7，蓝方编号加 100。Ctrl+C 结束，不强关客户端。",
      ].join("\n")
    );
    return;
  }
  if (args[0] === "--video-worker") return runVideoWorker(args[1], args.slice(2));
  return startTraining(parseTrainingArgs(args));
}

if (process.argv[1] && path.resolve(process.argv[1]) === ownFile) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
