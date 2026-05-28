#!/usr/bin/env node

/**
 * Locked Candidate QC Summary
 *
 * Checks that all critical scripts, docs, and code exist for the locked candidate.
 * Does NOT connect to any network. Does NOT run other scripts.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

let passed = 0;
let failed = 0;
let warnings = 0;

function check(name, condition) {
  if (condition) {
    console.log(`  PASS: ${name}`);
    passed++;
  } else {
    console.error(`  FAIL: ${name}`);
    failed++;
  }
}

function warn(name, condition) {
  if (condition) {
    console.log(`  PASS: ${name}`);
    passed++;
  } else {
    console.warn(`  WARNING: ${name}`);
    warnings++;
  }
}

console.log("=== Locked Candidate QC Summary ===\n");

// 1. Critical scripts in package.json
console.log("[1] Critical scripts...");
const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf-8"));
const criticalScripts = [
  "protocol:readiness", "protocol:lab-gate",
  "official:topic-evidence", "official:unlock-criteria",
  "official:candidate-codec", "official:candidate-mapper",
  "qc:desktop-rc-gate", "qc:network-gate", "qc:tauri-actual-build",
  "lab:preflight",
];
for (const s of criticalScripts) {
  check(`script "${s}" exists`, !!pkg.scripts?.[s]);
}

// Release scripts
const releaseScripts = ["release:artifact-inventory", "release:locked-candidate", "release:locked-summary", "release:artifact-integrity", "release:verify-artifact-integrity"];
for (const s of releaseScripts) {
  check(`script "${s}" exists`, !!pkg.scripts?.[s]);
}

// v4.6 review scripts
const reviewScripts = ["review:demo-candidate", "review:summary"];
for (const s of reviewScripts) {
  check(`script "${s}" exists`, !!pkg.scripts?.[s]);
}

// 2. Critical documents
console.log("\n[2] Critical documents...");
const criticalDocs = [
  "docs/release/DESKTOP_LAB_CANDIDATE_MANIFEST.md",
  "docs/release/OPERATOR_DRY_RUN_RUNBOOK.md",
  "docs/release/LOCKED_CANDIDATE_ROLLBACK_AND_RECOVERY.md",
  "docs/release/V4_5_LOCKED_DESKTOP_LAB_CANDIDATE.md",
  "docs/official/confirmation/READY_FOR_LAB_TEST_CRITERIA.md",
  "docs/official/topic-evidence/OFFICIAL_TOPIC_EVIDENCE_REGISTER.md",
];
for (const d of criticalDocs) {
  check(`${d} exists`, existsSync(resolve(ROOT, d)));
}

// 3. Critical code
console.log("\n[3] Critical code...");
check("labCandidateStatus.ts exists", existsSync(resolve(ROOT, "src/state/release/labCandidateStatus.ts")));
check("officialReadiness.ts exists", existsSync(resolve(ROOT, "src/protocol/official/officialReadiness.ts")));
check("officialLabGate.ts exists", existsSync(resolve(ROOT, "src/state/runtime/officialLabGate.ts")));

// 4. Safety checks
console.log("\n[4] Safety checks...");
const manifestPath = resolve(ROOT, "docs/release/DESKTOP_LAB_CANDIDATE_MANIFEST.md");
if (existsSync(manifestPath)) {
  const manifest = readFileSync(manifestPath, "utf-8");
  check("manifest has competition warning", manifest.includes("NOT COMPETITION") || manifest.includes("Not competition-ready"));
}

// 5. Summary
console.log(`\n=== Summary ===`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);
console.log(`  Warnings: ${warnings}`);

if (failed > 0) {
  console.error(`\n❌ ${failed} check(s) failed.`);
  process.exit(1);
}
console.log(`\n✅ Locked candidate QC summary passed.`);
process.exit(0);
