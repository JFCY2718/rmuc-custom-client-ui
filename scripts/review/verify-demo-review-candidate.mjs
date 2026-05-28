#!/usr/bin/env node

/**
 * Verify Demo / Review Candidate
 *
 * Checks that all required review docs and source files exist,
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

console.log("=== Verify Demo / Review Candidate ===\n");

// 1. Required docs
console.log("[1] Required review documents...");
const requiredDocs = [
  "docs/review/DEMO_REVIEW_SCRIPT.md",
  "docs/review/REVIEWER_CHECKLIST.md",
  "docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md",
  "docs/release/V4_6_DEMO_REVIEW_CANDIDATE.md",
];
for (const doc of requiredDocs) {
  check(`${doc} exists`, existsSync(resolve(ROOT, doc)));
}

// 2. Required source
console.log("\n[2] Required source files...");
check("reviewCandidateStatus.ts exists", existsSync(resolve(ROOT, "src/state/review/reviewCandidateStatus.ts")));

// 3. Doc content checks
console.log("\n[3] Document safety checks...");

const scriptPath = resolve(ROOT, "docs/review/DEMO_REVIEW_SCRIPT.md");
if (existsSync(scriptPath)) {
  const script = readFileSync(scriptPath, "utf-8");
  check("script contains 'Official remains locked' or 'official'", script.includes("Official remains locked") || script.includes("official"));
  check("script contains safety warnings", script.includes("不得") || script.includes("禁止"));
}

const checklistPath = resolve(ROOT, "docs/review/REVIEWER_CHECKLIST.md");
if (existsSync(checklistPath)) {
  const checklist = readFileSync(checklistPath, "utf-8");
  check("checklist contains 'Not competition' or '不能用于比赛'", checklist.includes("Not competition") || checklist.includes("不能用于比赛") || checklist.includes("competition"));
}

const limitationsPath = resolve(ROOT, "docs/review/KNOWN_LIMITATIONS_AND_BLOCKERS.md");
if (existsSync(limitationsPath)) {
  const limitations = readFileSync(limitationsPath, "utf-8");
  check("limitations contains 'UNKNOWN' topic reference", limitations.includes("UNKNOWN"));
  check("limitations contains 'Not competition' or '不能用于比赛'", limitations.includes("Not competition") || limitations.includes("不能用于比赛") || limitations.includes("当前不能用于比赛"));
}

// 4. Source content checks
console.log("\n[4] Source safety checks...");
const statusPath = resolve(ROOT, "src/state/review/reviewCandidateStatus.ts");
if (existsSync(statusPath)) {
  const status = readFileSync(statusPath, "utf-8");
  check("reviewCandidateStatus has competitionReady", status.includes("competitionReady"));
  check("reviewCandidateStatus has officialLocked", status.includes("officialLocked"));
  check("reviewCandidateStatus has topicsConfirmed", status.includes("topicsConfirmed"));
  check("competitionReady defaults to false", status.includes("competitionReady: false"));
  check("officialLocked defaults to true", status.includes("officialLocked: true"));
  check("topicsConfirmed defaults to false", status.includes("topicsConfirmed: false"));
}

// 5. Summary
console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL ===`);
if (failed > 0) {
  console.error("\nFAILED: Demo / review candidate verification failed.");
  process.exit(1);
}
console.log("\nPASSED: Demo / review candidate verification passed.");
process.exit(0);
