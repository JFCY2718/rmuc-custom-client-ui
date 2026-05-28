#!/usr/bin/env node

/**
 * Release Artifact Inventory
 *
 * Checks for Tauri build artifacts and reports their existence.
 * Does NOT connect to any network. Does NOT execute tauri build.
 */

import { existsSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

console.log("=== Release Artifact Inventory ===\n");

const BUNDLE_DIRS = [
  { name: "deb", path: "src-tauri/target/release/bundle/deb" },
  { name: "rpm", path: "src-tauri/target/release/bundle/rpm" },
  { name: "appimage", path: "src-tauri/target/release/bundle/appimage" },
];

let totalArtifacts = 0;

for (const dir of BUNDLE_DIRS) {
  const fullPath = resolve(ROOT, dir.path);
  console.log(`[${dir.name}]`);
  if (existsSync(fullPath)) {
    try {
      const files = readdirSync(fullPath).filter((f) => {
        const ext = f.split(".").pop()?.toLowerCase();
        return ext === "deb" || ext === "rpm" || ext === "appimage";
      });
      if (files.length > 0) {
        for (const f of files) {
          const fp = resolve(fullPath, f);
          const stat = statSync(fp);
          const sizeMB = (stat.size / 1024 / 1024).toFixed(2);
          console.log(`  PASS: ${f} (${sizeMB} MB)`);
          totalArtifacts++;
        }
      } else {
        console.log(`  WARNING: directory exists but no .deb/.rpm/.AppImage files found`);
      }
    } catch {
      console.log(`  WARNING: could not read directory`);
    }
  } else {
    console.log(`  WARNING: ${dir.path} does not exist (run tauri:build first)`);
  }
}

console.log(`\n=== Summary ===`);
console.log(`  Total artifacts: ${totalArtifacts}`);
if (totalArtifacts === 0) {
  console.log(`  WARNING: No build artifacts found. Run 'npm run tauri:build' to generate.`);
}

console.log(`\nDone.`);
process.exit(0);
