import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

export const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const destination = path.join(project, ".tmp/terminal-licenses");
export const upstreamDirectory = path.join(project, "scripts/release/third-party");
export const contentHash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const authorizationName = /^(licen[sc]e|copying|notice|copyright|ofl|unlicense)([._-]|$)/i;
export function isNoticeFilename(filename) {
  // A Lucide icon named copyright.mjs is source code, not an authorization file.
  return (
    authorizationName.test(filename) &&
    !/\.(?:[cm]?js|[cm]?ts|jsx|tsx|map|rs|[ch]|cpp|hpp|py|wasm|woff2?|ttf|otf)$/i.test(filename)
  );
}

/** Never follow package symlinks into unrelated user directories. */
export function findNoticeFiles(directory, declared) {
  const result = new Set();
  function walk(current) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue;
      const filename = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (![".git", "node_modules", "target"].includes(entry.name)) walk(filename);
      } else if (entry.isFile() && isNoticeFilename(entry.name)) result.add(filename);
    }
  }
  walk(directory);
  if (declared) {
    const filename = path.resolve(directory, declared);
    if (
      filename.startsWith(path.resolve(directory) + path.sep) &&
      existsSync(filename) &&
      lstatSync(filename).isFile() &&
      !lstatSync(filename).isSymbolicLink()
    )
      result.add(filename);
  }
  return [...result].sort();
}

export function selectRustPackages(metadata) {
  if (!metadata.resolve?.root) throw new Error("Cargo metadata has no resolved root");
  const nodes = new Map(metadata.resolve.nodes.map((node) => [node.id, node]));
  const packages = new Map(metadata.packages.map((pkg) => [pkg.id, pkg]));
  const seen = new Set(),
    selected = [];
  function visit(id) {
    if (seen.has(id)) return;
    seen.add(id);
    const pkg = packages.get(id),
      node = nodes.get(id);
    if (!pkg || !node) throw new Error("Incomplete Cargo resolve graph: " + id);
    if (id !== metadata.resolve.root)
      selected.push({ ...pkg, enabledFeatures: node.features ?? [] });
    for (const dependency of node.deps) {
      if (dependency.dep_kinds.some((kind) => kind.kind !== "dev")) visit(dependency.pkg);
    }
  }
  visit(metadata.resolve.root);
  return selected.sort((a, b) =>
    (a.name + "@" + a.version).localeCompare(b.name + "@" + b.version)
  );
}

export function collectNpmPackages() {
  const seen = new Set(),
    packages = [],
    missing = [];
  function visit(name, from = path.join(project, "package.json")) {
    const require = createRequire(from);
    let entry;
    try {
      entry = require.resolve(name + "/package.json");
    } catch {
      try {
        entry = require.resolve(name);
      } catch {
        missing.push({ ecosystem: "npm", name, reason: "Package is not locally resolvable" });
        return;
      }
    }
    let directory = path.dirname(entry),
      metadata;
    for (;;) {
      const manifest = path.join(directory, "package.json");
      if (existsSync(manifest)) {
        const candidate = JSON.parse(readFileSync(manifest, "utf8"));
        if (candidate.name === name) {
          metadata = candidate;
          break;
        }
      }
      const parent = path.dirname(directory);
      if (directory === parent) throw new Error("Cannot locate npm manifest: " + name);
      directory = parent;
    }
    if (seen.has(directory)) return;
    seen.add(directory);
    packages.push({
      ecosystem: "npm",
      name,
      version: metadata.version,
      license: metadata.license ?? null,
      directory,
      declared: metadata.licenseFile ?? metadata.license_file,
    });
    for (const dependency of Object.keys(metadata.dependencies ?? {}))
      visit(dependency, path.join(directory, "package.json"));
    for (const dependency of Object.keys(metadata.optionalDependencies ?? {})) {
      if (!Object.hasOwn(metadata.dependencies ?? {}, dependency))
        visit(dependency, path.join(directory, "package.json"));
    }
  }
  const root = JSON.parse(readFileSync(path.join(project, "package.json"), "utf8"));
  for (const name of Object.keys(root.dependencies ?? {})) visit(name);
  return { packages, missing };
}

const normalizedRepository = (url) => url?.replace(/\/$/, "").replace(/\.git$/, "");
export function matchesPinnedRecord(record, pkg, commit) {
  return (
    record.ecosystem === "cargo" &&
    record.name === pkg.name &&
    record.version === pkg.version &&
    record.declaredLicense === pkg.license &&
    normalizedRepository(record.repository) === normalizedRepository(pkg.repository) &&
    record.commit === commit
  );
}

export function loadPinnedNotices(pkg) {
  if (pkg.ecosystem !== "cargo") return null;
  const catalog = JSON.parse(readFileSync(path.join(upstreamDirectory, "sources.json"), "utf8"));
  const vcs = path.join(pkg.directory, ".cargo_vcs_info.json");
  if (!existsSync(vcs)) return null;
  const commit = JSON.parse(readFileSync(vcs, "utf8")).git?.sha1;
  const record = catalog.packages.find((entry) => matchesPinnedRecord(entry, pkg, commit));
  if (!record) return null;
  for (const file of [...record.documents, ...record.evidence]) {
    if (!/^texts\/[a-f0-9]{64}\.txt$/.test(file.file)) throw new Error("Unsafe pinned notice path");
    const bytes = readFileSync(path.join(upstreamDirectory, file.file));
    if (bytes.length !== file.bytes || contentHash(bytes) !== file.sha256)
      throw new Error("Pinned upstream file integrity mismatch: " + pkg.name + " " + file.file);
  }
  return record;
}

export function collectTerminalNotices() {
  // Capture read-only metadata before replacing the known generated output.
  const metadata = JSON.parse(
    execFileSync(
      "cargo",
      [
        "metadata",
        "--manifest-path",
        path.join(project, "src-tauri/Cargo.toml"),
        "--locked",
        "--offline",
        "--filter-platform",
        "x86_64-pc-windows-msvc",
        "--format-version",
        "1",
      ],
      { cwd: project, encoding: "utf8", maxBuffer: 32 * 1024 * 1024, windowsHide: true }
    )
  );
  const npm = collectNpmPackages();
  const rust = selectRustPackages(metadata).map((pkg) => ({
    ecosystem: "cargo",
    name: pkg.name,
    version: pkg.version,
    license: pkg.license,
    directory: path.dirname(pkg.manifest_path),
    declared: pkg.license_file,
    enabledFeatures: pkg.enabledFeatures,
    repository: pkg.repository,
  }));
  if (path.resolve(destination) !== path.join(project, ".tmp", "terminal-licenses"))
    throw new Error("Unsafe output directory");
  rmSync(destination, { recursive: true, force: true });
  mkdirSync(path.join(destination, "texts"), { recursive: true });
  const blobs = new Map(),
    packages = [],
    missing = [...npm.missing];
  function document(filename, relative) {
    const bytes = readFileSync(filename),
      sha256 = contentHash(bytes),
      output = "texts/" + sha256 + ".txt";
    if (!blobs.has(sha256)) {
      writeFileSync(path.join(destination, output), bytes);
      blobs.set(sha256, { file: output, sha256, bytes: bytes.length });
    }
    return {
      originalPath: relative.replaceAll("\\", "/"),
      file: output,
      sha256,
      bytes: bytes.length,
    };
  }
  const projectFiles = [
    "LICENSE",
    "src/assets/official-2026/NOTICE.md",
    "src/assets/rm26/NOTICE.md",
    "src/assets/rm26/LICENSE.txt",
  ];
  const ownDocuments = [];
  for (const relative of projectFiles) {
    const filename = path.join(project, relative);
    if (existsSync(filename)) ownDocuments.push(document(filename, relative));
    else
      missing.push({
        ecosystem: "project",
        name: relative,
        reason: "Requested local file is missing",
      });
  }
  for (const pkg of [...npm.packages, ...rust]) {
    const files = existsSync(pkg.directory) ? findNoticeFiles(pkg.directory, pkg.declared) : [];
    const documents = files.map((filename) =>
      document(filename, path.relative(pkg.directory, filename))
    );
    const pinned = documents.length ? null : loadPinnedNotices(pkg);
    if (pinned) {
      for (const file of pinned.documents)
        documents.push({
          ...document(path.join(upstreamDirectory, file.file), file.originalPath),
          origin: "pinned-upstream",
          sourceUrl: file.url,
          resolvedSourceUrl: file.resolvedUrl,
          sourceRepository: pinned.repository,
          sourceCommit: pinned.commit,
        });
    }
    const entry = {
      ecosystem: pkg.ecosystem,
      name: pkg.name,
      version: pkg.version,
      declaredLicense: pkg.license,
      ...(pkg.enabledFeatures ? { enabledFeatures: pkg.enabledFeatures } : {}),
      documents,
      ...(pinned
        ? {
            upstreamProvenance: {
              repository: pinned.repository,
              commit: pinned.commit,
              cratePath: pinned.cratePath,
              evidence: pinned.evidence.map(({ file: _file, ...evidence }) => evidence),
            },
          }
        : {}),
    };
    packages.push(entry);
    if (!documents.length)
      missing.push({
        ecosystem: pkg.ecosystem,
        name: pkg.name,
        version: pkg.version,
        declaredLicense: pkg.license,
        reason:
          "No original local authorization file or matching version/commit-pinned upstream copy found",
      });
  }
  packages.sort((a, b) =>
    (a.ecosystem + ":" + a.name + "@" + a.version).localeCompare(
      b.ecosystem + ":" + b.name + "@" + b.version
    )
  );
  const allDocuments = [...ownDocuments, ...packages.flatMap((pkg) => pkg.documents)];
  const index = {
    format: 1,
    target: "x86_64-pc-windows-msvc",
    scope:
      "Installed npm production dependency closure; Cargo active Windows normal/build dependencies (including proc macros), excluding dev-only edges. Conservative package inventory, not an assertion of which tree-shaken symbols are present.",
    cargoCommand:
      "cargo metadata --locked --offline --filter-platform x86_64-pc-windows-msvc --format-version 1",
    projectDocuments: ownDocuments,
    packages,
    missing,
    summary: {
      npmPackages: npm.packages.length,
      rustPackages: rust.length,
      sourceDocuments: allDocuments.length,
      uniqueDocuments: blobs.size,
      originalBytes: allDocuments.reduce((total, entry) => total + entry.bytes, 0),
      deduplicatedBytes: [...blobs.values()].reduce((total, entry) => total + entry.bytes, 0),
      missing: missing.length,
    },
  };
  writeFileSync(path.join(destination, "index.json"), JSON.stringify(index, null, 2) + "\n");
  const links = (documents) =>
    documents.map((doc) => `[${doc.originalPath.replaceAll("|", "\\|")}](${doc.file})`).join(", ");
  const rows = packages.map(
    (pkg) =>
      `| ${pkg.ecosystem} | ${pkg.name} | ${pkg.version} | ${String(pkg.declaredLicense ?? "not declared").replaceAll("|", "\\|")} | ${links(pkg.documents) || "MISSING: see missing.json"} |`
  );
  writeFileSync(
    path.join(destination, "INDEX.md"),
    [
      "# Desktop terminal local authorization documents",
      "",
      "Original local files, copied byte-for-byte and deduplicated by SHA-256. Package license labels are copied from package metadata, not legal conclusions. Refer to index.json for the full provenance and active Cargo features.",
      "",
      "Project/asset notices: " + links(ownDocuments),
      "",
      "| Ecosystem | Package | Version | Declared label | Original documents |",
      "| --- | --- | --- | --- | --- |",
      ...rows,
      "",
      "Missing local files are listed in missing.json. The collector is fully offline: it copies local package files or validated, version/commit-pinned originals from scripts/release/third-party/sources.json. Upstream source URLs, commits, hashes and evidence are included in index.json. No authorization text has been invented. npm dev tools, the separately distributed Node simulator, Rust toolchain/system-runtime files, and season27/NOTICE.md are outside this collection. The latter is supplied separately by the release owner.",
      "",
    ].join("\n")
  );
  writeFileSync(path.join(destination, "missing.json"), JSON.stringify(missing, null, 2) + "\n");
  return index;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const index = collectTerminalNotices();
  console.log(JSON.stringify({ destination, ...index.summary, missing: index.missing }, null, 2));
}
