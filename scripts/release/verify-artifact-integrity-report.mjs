#!/usr/bin/env node

/**
 * Verify Artifact Integrity Report
 *
 * Checks that ARTIFACT_INTEGRITY_REPORT.md exists and contains
 * required content. Does NOT connect to any network.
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

console.log("=== Verify Artifact Integrity Report ===\n");

const reportPath = resolve(ROOT, "docs/release/ARTIFACT_INTEGRITY_REPORT.md");
check("ARTIFACT_INTEGRITY_REPORT.md exists", existsSync(reportPath));

if (!existsSync(reportPath)) {
  console.error("\nFAILED: Report not found. Run 'npm run release:artifact-integrity' first.");
  process.exit(1);
}

const content = readFileSync(reportPath, "utf-8");

console.log("\n[Content Checks]");
check("contains 'sha256'", content.toLowerCase().includes("sha256"));
check("contains 'Not competition-ready' or 'NOT COMPETITION'", content.includes("Not competition-ready") || content.includes("NOT COMPETITION"));

// Check for artifact types if local artifacts exist
const hasDeb = existsSync(resolve(ROOT, "src-tauri/target/release/bundle/deb"));
const hasRpm = existsSync(resolve(ROOT, "src-tauri/target/release/bundle/rpm"));
const hasAppImage = existsSync(resolve(ROOT, "src-tauri/target/release/bundle/appimage"));

if (hasDeb || hasRpm || hasAppImage) {
  console.log("\n[Local Artifacts]");
  if (hasDeb) warn("report contains .deb reference", content.includes(".deb"));
  if (hasRpm) warn("report contains .rpm reference", content.includes(".rpm"));
  if (hasAppImage) warn("report contains .AppImage reference", content.includes(".AppImage"));
} else {
  console.log("\n[Local Artifacts]");
  console.log("  INFO: No local build artifacts found (skipping artifact content checks)");
}

console.log(`\n=== Results: ${passed} PASS, ${failed} FAIL, ${warnings} WARNING ===`);
if (failed > 0) {
  console.error("\nFAILED: Artifact integrity report verification failed.");
  process.exit(1);
}
console.log("\nPASSED: Artifact integrity report verification passed.");
process.exit(0);
