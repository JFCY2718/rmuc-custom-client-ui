#!/usr/bin/env node

/**
 * Topic Registry Safety Verification
 *
 * Checks that allowedInOfficial stays false regardless of topicStatus, and
 * that topicRegistry references the evidence register.
 * Does NOT connect to any network.
 *
 * v5.5: topicStatus for 36 messages moved from TODO_VERIFY to CONFIRMED
 * (V2.0.0 PDF evidence -- topic == message name), and topics.ts now holds
 * those real topic strings instead of made-up rmuc/... placeholders. This
 * script's job changes accordingly: it no longer asserts nothing was
 * confirmed (that's now false, deliberately); it asserts the one property
 * that must hold regardless -- allowedInOfficial is false unconditionally,
 * confirmed topic or not.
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
check("allowedInOfficial is not conditioned on topicConfirmed", !registryContent.includes("allowedInOfficial: topicConfirmed"));
check("evidenceStatus field exists", registryContent.includes("evidenceStatus"));
check("evidenceSource field exists", registryContent.includes("evidenceSource"));

// 2. Check evidence register reference
console.log("\n[2] Checking evidence register reference...");
check("references evidence register", registryContent.includes("OFFICIAL_TOPIC_EVIDENCE_REGISTER.md") || registryContent.includes("topic-evidence"));

// 3. Check topics.ts holds the confirmed values and still flags the unverified one
console.log("\n[3] Checking topics.ts...");
const topicsPath = resolve(ROOT, "src/protocol/topics.ts");
const topicsContent = readFileSync(topicsPath, "utf-8");

check("topics.ts GameStatus matches the confirmed topic (message name)", topicsContent.includes('GameStatus: "GameStatus"'));
check("topics.ts still has TODO_UNVERIFIED marker for the one unconfirmed command", topicsContent.includes("TODO_UNVERIFIED"));
check("topics.ts cites the V2.0.0 evidence source", topicsContent.includes("V2.0.0"));

// 4. Check officialProtocolStatus documents its evidence for any CONFIRMED entries
console.log("\n[4] Checking officialProtocolStatus...");
const statusPath = resolve(ROOT, "src/protocol/official/officialProtocolStatus.ts");
const statusContent = readFileSync(statusPath, "utf-8");

const hasConfirmed = statusContent.includes('topicStatus: "CONFIRMED"');
check(
  "if any topicStatus is CONFIRMED, the file cites the evidence source",
  !hasConfirmed || (statusContent.includes("V2.0.0") && statusContent.includes("OFFICIAL_TOPIC_EVIDENCE_REGISTER.md"))
);
check(
  "ProjectileExchangeCommand_UNVERIFIED stays UNVERIFIED (not in the official V2.0.0 command table)",
  statusContent.includes('name: "ProjectileExchangeCommand_UNVERIFIED"') && statusContent.includes('topicStatus: "UNVERIFIED"')
);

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

