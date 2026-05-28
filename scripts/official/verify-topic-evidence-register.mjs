#!/usr/bin/env node

/**
 * Topic Evidence Register Verification
 *
 * Checks OFFICIAL_TOPIC_EVIDENCE_REGISTER.md exists and contains
 * required content. Does NOT connect to any network.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

const REGISTER_PATH = resolve(
  ROOT,
  "docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md"
);

let passed = 0;
let failed = 0;

function check(name, condition) {
  if (condition) {
    console.log(`  PASS: ${name}`);
    passed++;
  } else {
    console.error(`  FAIL: ${name}`);
    failed++;
  }
}

console.log("=== Topic Evidence Register Verification ===\n");

// 1. File existence
console.log("[File Existence]");
check("OFFICIAL_TOPIC_EVIDENCE_REGISTER.md exists", existsSync(REGISTER_PATH));

if (failed > 0) {
  console.error("\n❌ File not found.");
  process.exit(1);
}

const content = readFileSync(REGISTER_PATH, "utf-8");

// 2. Core messages
console.log("\n[Core Messages]");
const coreMessages = [
  "GameStatus", "RobotDynamicStatus", "MapClickCmd",
  "DartCommand", "SentryCtrlCommand", "AirSupportCommand",
  "UDP_HEVC_VIDEO_STREAM",
];
for (const msg of coreMessages) {
  check(`contains ${msg}`, content.includes(msg));
}

// 3. Required columns
console.log("\n[Required Columns]");
check("contains 'Evidence Status'", content.includes("Evidence Status"));
check("contains 'Can Update topics.ts?'", content.includes("Can Update topics.ts?"));

// 4. Required status values
console.log("\n[Required Status Values]");
check("contains 'TODO_VERIFY'", content.includes("TODO_VERIFY"));
check("contains 'UNKNOWN'", content.includes("UNKNOWN"));

// 5. UDP safety
console.log("\n[UDP Safety]");
check("UDP_HEVC_VIDEO_STREAM not written as MQTT topic", !content.includes("UDP_HEVC_VIDEO_STREAM") || !content.match(/UDP_HEVC_VIDEO_STREAM.*\|.*rmuc\//));

// 6. Summary
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);

if (failed > 0) {
  console.error("\nFAILED: Topic evidence register verification failed.");
  process.exit(1);
}

console.log("\nPASSED: Topic evidence register verification passed.");
process.exit(0);
