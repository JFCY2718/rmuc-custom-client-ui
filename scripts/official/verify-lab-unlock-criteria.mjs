#!/usr/bin/env node

/**
 * Lab Unlock Criteria Verification
 *
 * Verifies officialReadiness still returns LOCKED,
 * canConnectOfficial=false, and getOfficialUnlockCriteriaReport exists
 * with required criteria. Does NOT connect to any network.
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

console.log("=== Lab Unlock Criteria Verification ===\n");

// 1. Check officialReadiness.ts
console.log("[1] Checking officialReadiness.ts...");
const readinessPath = resolve(ROOT, "src/protocol/official/officialReadiness.ts");
const readinessContent = readFileSync(readinessPath, "utf-8");

check("canConnectOfficial is hardcoded to false", readinessContent.includes("canConnectOfficial: false"));
check("LOCKED status is defined", readinessContent.includes('"LOCKED"'));

// 2. Check getOfficialUnlockCriteriaReport exists
console.log("\n[2] Checking getOfficialUnlockCriteriaReport...");
check("getOfficialUnlockCriteriaReport function exists", readinessContent.includes("function getOfficialUnlockCriteriaReport"));

// 3. Check required criteria IDs
console.log("\n[3] Checking criteria IDs...");
const requiredCriteria = [
  "officialTopicsConfirmed",
  "officialCodecCandidateReady",
  "officialMapperCandidateReady",
  "labGateReady",
  "rollbackReady",
];
for (const id of requiredCriteria) {
  check(`criteria contains '${id}'`, readinessContent.includes(`"${id}"`));
}

// 4. Check blockingReasons exist
console.log("\n[4] Checking blocking reasons...");
check("blockingReasons are returned", readinessContent.includes("blockingReasons"));

// 5. Check safety — readiness should not allow connection
console.log("\n[5] Checking safety invariants...");
check("evaluateOfficialReadiness returns canConnectOfficial: false", readinessContent.includes("canConnectOfficial: false, // 当前永远为 false"));
check("canPublishCommands: false", readinessContent.includes("canPublishCommands: false"));
check("canSubscribeState: false", readinessContent.includes("canSubscribeState: false"));

// 6. Summary
console.log(`\n=== Summary ===`);
console.log(`  Total: ${passed + failed}`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);

if (failed > 0) {
  console.error(`\n❌ ${failed} check(s) failed. Readiness incorrectly allows connection.`);
  process.exit(1);
}

console.log(`\n✅ Lab unlock criteria verification passed.`);
process.exit(0);
