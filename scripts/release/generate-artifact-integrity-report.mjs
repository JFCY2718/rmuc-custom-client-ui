#!/usr/bin/env node

/**
 * Generate Artifact Integrity Report
 *
 * Checks for Tauri build artifacts, computes sha256, and generates
 * docs/release/ARTIFACT_INTEGRITY_REPORT.md.
 * Does NOT connect to any network. Does NOT execute tauri build.
 */

import { existsSync, readdirSync, statSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

console.log("=== Generate Artifact Integrity Report ===\n");

const BUNDLE_DIRS = [
  { name: "deb", path: "src-tauri/target/release/bundle/deb", ext: ".deb" },
  { name: "rpm", path: "src-tauri/target/release/bundle/rpm", ext: ".rpm" },
  { name: "appimage", path: "src-tauri/target/release/bundle/appimage", ext: ".AppImage" },
];

const artifacts = [];
let totalArtifacts = 0;

for (const dir of BUNDLE_DIRS) {
  const fullPath = resolve(ROOT, dir.path);
  if (existsSync(fullPath)) {
    try {
      const files = readdirSync(fullPath).filter((f) => f.endsWith(dir.ext));
      for (const f of files) {
        const fp = resolve(fullPath, f);
        const stat = statSync(fp);
        const content = readFileSync(fp);
        const sha256 = createHash("sha256").update(content).digest("hex");
        artifacts.push({
          filename: f,
          path: `${dir.path}/${f}`,
          sizeBytes: stat.size,
          sizeMB: (stat.size / 1024 / 1024).toFixed(2),
          sha256,
          type: dir.name,
        });
        totalArtifacts++;
        console.log(`  FOUND: ${f} (${(stat.size / 1024 / 1024).toFixed(2)} MB) sha256:${sha256.slice(0, 16)}...`);
      }
    } catch {
      console.log(`  WARNING: could not read ${dir.path}`);
    }
  } else {
    console.log(`  WARNING: ${dir.path} does not exist`);
  }
}

// Generate report
const now = new Date().toISOString();

let report = `# Artifact Integrity Report

> Generated: ${now}
> Tag: v4.6.0
>
> **⚠️ NOT COMPETITION-READY. These artifacts are for demo/review only.**
> **Current project does not connect to real official servers.**

## Artifacts

`;

if (artifacts.length === 0) {
  report += `No build artifacts found. Run \`npm run tauri:build\` to generate.\n`;
} else {
  report += `| Filename | Type | Size | SHA256 |\n`;
  report += `|----------|------|------|--------|\n`;
  for (const a of artifacts) {
    report += `| ${a.filename} | ${a.type} | ${a.sizeMB} MB | \`${a.sha256}\` |\n`;
  }
  report += `\nTotal: ${artifacts.length} artifact(s)\n`;
}

report += `
## Safety Invariants

- canUseInCompetition = false
- canConnectOfficial = false
- canOpenNetworkSockets = false
- OfficialLocked = locked
- topics.ts = unmodified (all UNKNOWN)
- No real MQTT connection
- No real UDP/HEVC

## Verification

To verify artifact integrity:

\`\`\`bash
# Check sha256
sha256sum src-tauri/target/release/bundle/deb/*.deb
sha256sum src-tauri/target/release/bundle/rpm/*.rpm
sha256sum src-tauri/target/release/bundle/appimage/*.AppImage
\`\`\`

Compare output with the SHA256 values listed above.
`;

const reportPath = resolve(ROOT, "docs/release/ARTIFACT_INTEGRITY_REPORT.md");
const reportDir = dirname(reportPath);
if (!existsSync(reportDir)) {
  mkdirSync(reportDir, { recursive: true });
}
writeFileSync(reportPath, report, "utf-8");

console.log(`\n=== Summary ===`);
console.log(`  Artifacts: ${totalArtifacts}`);
console.log(`  Report: docs/release/ARTIFACT_INTEGRITY_REPORT.md`);
console.log(`\nDone.`);
process.exit(0);
