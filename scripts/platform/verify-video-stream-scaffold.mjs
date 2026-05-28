/**
 * verify-video-stream-scaffold.mjs
 *
 * 验证 v3.5 video stream state scaffold 是否正确建立。
 * 不依赖第三方库，不检查真实 UDP/HEVC。
 *
 * 检查项：
 * 1. 关键文件存在
 * 2. VideoStreamPanel 被 ConfigPanel 引用
 * 3. plannedPort 3334 出现在 videoStreamState.ts
 * 4. HEVC/H.265 出现在 videoStreamState.ts
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "../..");

let passed = 0;
let failed = 0;

function check(name, condition) {
  if (condition) {
    console.log(`  PASS: ${name}`);
    passed++;
  } else {
    console.log(`  FAIL: ${name}`);
    failed++;
  }
}

console.log("=== Video Stream Scaffold Verification ===\n");

// 1. 文件存在检查
console.log("[File Existence]");
const requiredFiles = [
  "src/state/video/videoStreamState.ts",
  "src/state/video/useVideoStreamStore.ts",
  "src/platform/tauri/video/videoBridgeEvents.ts",
  "src/platform/tauri/video/useVideoBridgeEvents.ts",
  "src/components/VideoStreamPanel/VideoStreamPanel.tsx",
];

for (const file of requiredFiles) {
  check(`${file} exists`, existsSync(resolve(root, file)));
}

// 2. VideoStreamPanel 被 ConfigPanel 引用
console.log("\n[ConfigPanel Integration]");
const configPanelPath = resolve(root, "src/components/ConfigPanel/ConfigPanel.tsx");
if (existsSync(configPanelPath)) {
  const configPanelContent = readFileSync(configPanelPath, "utf-8");
  check(
    "ConfigPanel imports VideoStreamPanel",
    configPanelContent.includes("VideoStreamPanel")
  );
  check(
    "ConfigPanel renders VideoStreamPanel",
    configPanelContent.includes("<VideoStreamPanel")
  );
} else {
  check("ConfigPanel exists", false);
}

// 3. plannedPort 3334 检查
console.log("\n[Planned Port]");
const statePath = resolve(root, "src/state/video/videoStreamState.ts");
if (existsSync(statePath)) {
  const stateContent = readFileSync(statePath, "utf-8");
  check(
    "plannedPort 3334 in videoStreamState.ts",
    stateContent.includes("3334")
  );
} else {
  check("videoStreamState.ts exists for port check", false);
}

// 4. HEVC/H.265 检查
console.log("\n[Codec]");
if (existsSync(statePath)) {
  const stateContent = readFileSync(statePath, "utf-8");
  check(
    "HEVC/H.265 in videoStreamState.ts",
    stateContent.includes("HEVC/H.265")
  );
} else {
  check("videoStreamState.ts exists for codec check", false);
}

// 5. 不要求真实 UDP/HEVC 的注释检查
console.log("\n[Dry-run Safety]");
if (existsSync(statePath)) {
  const stateContent = readFileSync(statePath, "utf-8");
  check(
    "videoStreamState.ts has dry-run safety comment",
    stateContent.includes("No real UDP socket or HEVC decoder is active")
  );
}

const panelPath = resolve(root, "src/components/VideoStreamPanel/VideoStreamPanel.tsx");
if (existsSync(panelPath)) {
  const panelContent = readFileSync(panelPath, "utf-8");
  check(
    "VideoStreamPanel has dry-run warning",
    panelContent.includes("Dry-run only")
  );
}

// 总结
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);

if (failed > 0) {
  console.log("\nFAILED: Some checks did not pass.");
  process.exit(1);
} else {
  console.log("\nALL PASSED: Video stream scaffold is correctly established.");
  process.exit(0);
}
