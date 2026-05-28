/**
 * tauri-env-install-hint.mjs
 *
 * Tauri 环境安装提示脚本。
 * 不安装任何东西，只根据当前系统检查输出建议命令。
 * 不执行 sudo apt，不修改系统。
 */

import { execSync } from "node:child_process";

function tryExec(cmd) {
  try {
    return execSync(cmd, { encoding: "utf-8", timeout: 5000 }).trim();
  } catch {
    return null;
  }
}

console.log("=== Tauri Environment Install Hint ===\n");
console.log("manual commands only — nothing will be installed automatically\n");

const hints = [];

// 1. 检查 Rust
const rustcVer = tryExec("rustc --version");
if (rustcVer) {
  console.log(`[Rust] OK: ${rustcVer}`);
} else {
  console.log("[Rust] MISSING");
  hints.push("curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh");
  hints.push("source $HOME/.cargo/env");
}

// 2. 检查 Cargo
const cargoVer = tryExec("cargo --version");
if (cargoVer) {
  console.log(`[Cargo] OK: ${cargoVer}`);
} else {
  console.log("[Cargo] MISSING — install Rust first");
}

// 3. 检查 pkg-config
const pkgConfigVer = tryExec("pkg-config --version");
if (pkgConfigVer) {
  console.log(`[pkg-config] OK: ${pkgConfigVer}`);
} else {
  console.log("[pkg-config] MISSING");
  hints.push("sudo apt install pkg-config");
}

// 4. 检查 webkit2gtk-4.1
const webkitVer = tryExec("pkg-config --modversion webkit2gtk-4.1");
if (webkitVer) {
  console.log(`[webkit2gtk-4.1] OK: ${webkitVer}`);
} else {
  console.log("[webkit2gtk-4.1] MISSING");
  hints.push("sudo apt install libwebkit2gtk-4.1-dev");
}

// 5. 检查 javascriptcoregtk-4.1
const jscoreVer = tryExec("pkg-config --modversion javascriptcoregtk-4.1");
if (jscoreVer) {
  console.log(`[javascriptcoregtk-4.1] OK: ${jscoreVer}`);
} else {
  console.log("[javascriptcoregtk-4.1] MISSING");
  hints.push("sudo apt install libjavascriptcoregtk-4.1-dev");
}

// 6. 检查 build-essential
const gccVer = tryExec("gcc --version | head -1");
if (gccVer) {
  console.log(`[build-essential] OK: ${gccVer}`);
} else {
  console.log("[build-essential] MISSING");
  hints.push("sudo apt install build-essential");
}

// 输出建议
console.log("\n=== Suggested Commands ===\n");
if (hints.length === 0) {
  console.log("All dependencies appear to be installed.");
  console.log("Try: npm run qc:tauri-env");
} else {
  console.log("Please review and run manually:\n");
  for (const hint of hints) {
    console.log(`  ${hint}`);
  }
  console.log("\nAfter installation, verify with:");
  console.log("  npm run qc:tauri-env");
  console.log("  npm run platform:tauri-shell");
  console.log("  npm run build");
}
