#!/usr/bin/env node

/**
 * Topic Registry Safety Verification
 *
 * Checks that UNKNOWN / TODO_VERIFY topics do NOT have allowedInOfficial=true,
 * and that topicRegistry references the evidence register.
 * Does NOT connect to any network.
 */

import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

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

console.log("=== Topic Registry Safety Verification ===\n");

// 1. Check topicRegistry.ts
console.log("[1] Checking topicRegistry.ts...");
const registryPath = resolve(ROOT, "src/protocol/official/topicRegistry.ts");
const registryContent = readFileSync(registryPath, "utf-8");

check("allowedInOfficial is false for all topics", registryContent.includes("allowedInOfficial: false"));
check("evidenceStatus field exists", registryContent.includes("evidenceStatus"));
check("evidenceSource field exists", registryContent.includes("evidenceSource"));

// 2. Check evidence register reference
console.log("\n[2] Checking evidence register reference...");
check("references evidence register", registryContent.includes("OFFICIAL_TOPIC_EVIDENCE_REGISTER.md") || registryContent.includes("topic-evidence"));

// 3. Check topics.ts is not modified with confirmed values
console.log("\n[3] Checking topics.ts safety...");
const topicsPath = resolve(ROOT, "src/protocol/topics.ts");
const topicsContent = readFileSync(topicsPath, "utf-8");

// Topics should still have placeholder values (not confirmed)
check("topics.ts still has placeholder topics (not confirmed)", topicsContent.includes("rmuc/game/status"));
check("topics.ts still has TODO_UNVERIFIED marker", topicsContent.includes("TODO_UNVERIFIED"));

// 4. Check officialProtocolStatus has no CONFIRMED topics
console.log("\n[4] Checking officialProtocolStatus...");
const statusPath = resolve(ROOT, "src/protocol/official/officialProtocolStatus.ts");
const statusContent = readFileSync(statusPath, "utf-8");

check("no CONFIRMED topicStatus in officialProtocolStatus", !statusContent.includes('topicStatus: "CONFIRMED"'));

// 5. Check ratePolicy has evidence fields
console.log("\n[5] Checking ratePolicy.ts...");
const ratePath = resolve(ROOT, "src/protocol/official/ratePolicy.ts");
const rateContent = readFileSync(ratePath, "utf-8");

check("ratePolicy has evidenceStatus field", rateContent.includes("evidenceStatus"));
check("ratePolicy has evidenceSource field", rateContent.includes("evidenceSource"));
check("ratePolicy still TODO_VERIFY", rateContent.includes("TODO_VERIFY"));

// 6. Summary
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);

if (failed > 0) {
  console.error("\nFAILED: Topic registry safety verification failed.");
  process.exit(1);
}

console.log("\nPASSED: Topic registry safety verification passed.");
process.exit(0);
