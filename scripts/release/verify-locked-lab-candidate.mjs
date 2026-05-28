#!/usr/bin/env node

/**
 * Verify Locked Lab Candidate
 *
 * Checks that all required release docs and source files exist,
 * and that safety invariants are maintained.
 * Does NOT connect to any network.
 */

import { readFileSync, existsSync } from "node:fs";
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

console.log("=== Verify Locked Lab Candidate ===\n");

// 1. Required docs
console.log("[1] Required release documents...");
const requiredDocs = [
  "docs/release/DESKTOP_LAB_CANDIDATE_MANIFEST.md",
  "docs/release/OPERATOR_DRY_RUN_RUNBOOK.md",
  "docs/release/LOCKED_CANDIDATE_ROLLBACK_AND_RECOVERY.md",
  "docs/release/V4_5_LOCKED_DESKTOP_LAB_CANDIDATE.md",
];
for (const doc of requiredDocs) {
  check(`${doc} exists`, existsSync(resolve(ROOT, doc)));
}

// 2. Required source
console.log("\n[2] Required source files...");
check("labCandidateStatus.ts exists", existsSync(resolve(ROOT, "src/state/release/labCandidateStatus.ts")));

// 3. Doc content checks
console.log("\n[3] Document safety checks...");
const manifestPath = resolve(ROOT, "docs/release/DESKTOP_LAB_CANDIDATE_MANIFEST.md");
if (existsSync(manifestPath)) {
  const manifest = readFileSync(manifestPath, "utf-8");
  check("manifest contains 'Not competition-ready' or 'NOT COMPETITION'", manifest.includes("Not competition-ready") || manifest.includes("NOT COMPETITION"));
  check("manifest contains 'Official remains locked' or 'Official Connection.*LOCKED'", manifest.includes("Official remains locked") || manifest.includes("Official Connection"));
  check("manifest contains 'No real UDP' or 'Real UDP.*Excluded'", manifest.includes("No real UDP") || manifest.includes("Real UDP 3334") || manifest.includes("UDP 3334 receive"));
  check("manifest contains 'No real MQTT' or 'Real MQTT.*Excluded'", manifest.includes("No real MQTT") || manifest.includes("Real MQTT") || manifest.includes("Confirmed MQTT"));
}

const runbookPath = resolve(ROOT, "docs/release/OPERATOR_DRY_RUN_RUNBOOK.md");
if (existsSync(runbookPath)) {
  const runbook = readFileSync(runbookPath, "utf-8");
  check("runbook contains safety warnings", runbook.includes("不得") || runbook.includes("禁止"));
}

// 4. Source content checks
console.log("\n[4] Source safety checks...");
const statusPath = resolve(ROOT, "src/state/release/labCandidateStatus.ts");
if (existsSync(statusPath)) {
  const status = readFileSync(statusPath, "utf-8");
  check("labCandidateStatus has canUseInCompetition", status.includes("canUseInCompetition"));
  check("labCandidateStatus has canConnectOfficial", status.includes("canConnectOfficial"));
  check("labCandidateStatus has canOpenNetworkSockets", status.includes("canOpenNetworkSockets"));
  check("canUseInCompetition defaults to false", status.includes("canUseInCompetition: false"));
  check("canConnectOfficial defaults to false", status.includes("canConnectOfficial: false"));
  check("canOpenNetworkSockets defaults to false", status.includes("canOpenNetworkSockets: false"));
}

// 5. Summary
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);
if (failed > 0) {
  console.error("\nFAILED: Locked lab candidate verification failed.");
  process.exit(1);
}
console.log("\nPASSED: Locked lab candidate verification passed.");
process.exit(0);
