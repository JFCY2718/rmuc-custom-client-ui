import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { verifyTerminal } from "./terminal-integrity.mjs";

function kit(t) {
  const root = mkdtempSync(path.join(tmpdir(), "rmuc-copy-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const names = [
    "RMUC_CustomClient_2027.exe",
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
  const files = names.map((name) => {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, "ok");
    return { path: name, bytes: 2, sha256: createHash("sha256").update("ok").digest("hex") };
  });
  const save = () =>
    writeFileSync(
      path.join(root, "manifest.json"),
      JSON.stringify({ format: "rmuc-terminal/1", executable: names[0], files })
    );
  save();
  return { root, files, save };
}
test("portable verification detects a damaged copy but leaves local recordings alone", (t) => {
  const { root, files } = kit(t);
  writeFileSync(path.join(root, "队内复盘.zip"), "local");
  assert.deepEqual(verifyTerminal(root), {
    count: files.length,
    bytes: files.length * 2,
    issues: [],
  });
  writeFileSync(path.join(root, files[1].path), "no");
  unlinkSync(path.join(root, "training/runtime/node.exe"));
  assert.deepEqual(verifyTerminal(root).issues, [
    "一键联调.cmd · 文件内容与清单不符",
    "training/runtime/node.exe · 缺少文件",
  ]);
});
test("portable verification rejects incomplete, duplicate and unsafe entries", (t) => {
  const { root, files, save } = kit(t);
  files.push({ ...files[0], path: "../elsewhere.exe" });
  save();
  assert.match(verifyTerminal(root).issues[0], /无效文件名/);
  files.pop();
  files.push({ ...files[0], path: files[0].path.toUpperCase() });
  save();
  assert.throws(() => verifyTerminal(root), /重复/);
  files.pop();
  files.pop();
  save();
  assert.throws(() => verifyTerminal(root), /必要/);
});
