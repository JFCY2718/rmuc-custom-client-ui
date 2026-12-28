// Offline copy verification for an extracted kit. The manifest describes shipped files only.
// A local checksum list can detect corruption. Authenticity requires an independent ZIP hash.
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ownDirectory = path.dirname(fileURLToPath(import.meta.url));
const executable = "RMUC_CustomClient_2027.exe";
const required = [
  executable,
  "一键联调.cmd",
  "一键比赛演练.cmd",
  "start-training.mjs",
  "使用指南.html",
  "示例/示例复盘.zip",
  "training/runtime/node.exe",
  "training/simulator/fixtures/default.hevc",
  "training/training.mjs",
  "training/simulator/mqtt-2027.mjs",
];

function entryFile(root, name) {
  let current = root;
  const parts = name.split("/");
  for (const [i, segment] of parts.entries()) {
    if (
      !segment ||
      segment === "." ||
      segment === ".." ||
      /[\\:*?"<>|\p{Cc}]/u.test(segment) ||
      /[. ]$/.test(segment)
    )
      throw new Error("无效文件名");
    current = path.join(current, segment);
    const info = lstatSync(current);
    if (info.isSymbolicLink()) throw new Error("不允许符号链接");
    if (i === parts.length - 1) {
      if (!info.isFile() || info.size > 256 * 1024 * 1024) throw new Error("文件类型或大小不匹配");
      return { file: current, bytes: info.size };
    }
    if (!info.isDirectory()) throw new Error("子目录已损坏");
  }
  throw new Error("文件名为空");
}

export function verifyTerminal(root = ownDirectory) {
  const manifest = entryFile(root, "manifest.json");
  if (manifest.bytes > 2 * 1024 * 1024) throw new Error("清单大小异常");
  const record = JSON.parse(readFileSync(manifest.file, "utf8"));
  if (
    record?.format !== "rmuc-terminal/1" ||
    record.executable !== executable ||
    !Array.isArray(record.files) ||
    record.files.length > 10000
  )
    throw new Error("请选择完整的 RMUC 2027 便携目录");
  const checked = new Set(),
    issues = [];
  let bytes = 0;
  for (const item of record.files) {
    if (
      typeof item?.path !== "string" ||
      !Number.isSafeInteger(item.bytes) ||
      item.bytes < 0 ||
      typeof item.sha256 !== "string" ||
      !/^[0-9a-f]{64}$/.test(item.sha256)
    )
      throw new Error("清单条目不完整");
    const key = item.path.toLowerCase();
    if (checked.has(key)) throw new Error("清单中存在重复文件名");
    checked.add(key);
    try {
      const info = entryFile(root, item.path);
      if (
        info.bytes !== item.bytes ||
        createHash("sha256").update(readFileSync(info.file)).digest("hex") !== item.sha256
      )
        throw new Error("文件内容与清单不符");
      bytes += info.bytes;
    } catch (error) {
      const reason = error.code === "ENOENT" ? "缺少文件" : error.code || error.message;
      issues.push(item.path + " · " + reason);
    }
  }
  if (required.some((name) => !checked.has(name.toLowerCase())))
    throw new Error("清单缺少必要的客户端或训练组件");
  return { count: checked.size, bytes, issues };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const result = verifyTerminal();
    if (result.issues.length) {
      console.error("文件校验未通过，共 " + result.issues.length + " 项异常。");
      for (const issue of result.issues.slice(0, 15)) console.error(issue);
      console.error("请从可信原包完整解压到新的空目录。");
      process.exitCode = 1;
    } else {
      console.log(
        "文件校验通过。已核对 " +
          result.count +
          " 个清单文件，共 " +
          (result.bytes / 1048576).toFixed(1) +
          " MiB。"
      );
      console.log("可以打开 RMUC_CustomClient_2027.exe、一键比赛演练.cmd 或一键联调.cmd。");
    }
  } catch (error) {
    console.error("无法读取便携包清单，请重新完整解压。", error.message);
    process.exitCode = 1;
  }
}
