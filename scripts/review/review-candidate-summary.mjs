#!/usr/bin/env node

/**
 * Review Candidate Summary
 *
 * Checks that all critical scripts, docs, and code exist for the review candidate.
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

console.log("=== Review Candidate Summary ===\n");

// 1. Critical scripts in package.json
console.log("[1] Critical scripts...");
const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf-8"));
const criticalScripts = [
  "release:artifact-integrity",
  "release:verify-artifact-integrity",
  "review:demo-candidate",
  "review:summary",
];
for (const s of criticalScripts) {
  check(`script "${s}" exists`, !!pkg.scripts?.[s]);
}

// 2. Critical documents
console.log("\n[2] Critical documents...");
const criticalDocs = [
  "docs/review/DEMO_REVIEW_SCRIPT.md",
  "docs/review/REVIEWER_CHECKLIST.md",
  "docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md",
  "docs/release/V4_6_DEMO_REVIEW_CANDIDATE.md",
];
for (const d of criticalDocs) {
  check(`${d} exists`, existsSync(resolve(ROOT, d)));
}

// 3. Critical code
console.log("\n[3] Critical code...");
check("reviewCandidateStatus.ts exists", existsSync(resolve(ROOT, "src/state/review/reviewCandidateStatus.ts")));
check("labCandidateStatus.ts exists", existsSync(resolve(ROOT, "src/state/release/labCandidateStatus.ts")));

// 4. Summary
console.log(`\n=== Summary ===`);
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);
console.log(`  Warnings: ${warnings}`);

if (failed > 0) {
  console.error(`\n❌ ${failed} check(s) failed.`);
  process.exit(1);
}
console.log(`\n✅ Review candidate summary passed.`);
process.exit(0);
