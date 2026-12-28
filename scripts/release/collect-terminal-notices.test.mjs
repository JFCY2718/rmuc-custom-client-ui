import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { readFileSync, readdirSync } from "node:fs";
import {
  collectTerminalNotices,
  contentHash,
  destination,
  project,
  selectRustPackages,
  isNoticeFilename,
  matchesPinnedRecord,
  upstreamDirectory,
} from "./collect-terminal-notices.mjs";

test("upstream pins require exact crate version, repository, license and published commit", () => {
  const record = {
    ecosystem: "cargo",
    name: "example",
    version: "1.2.3",
    declaredLicense: "MIT",
    repository: "https://github.com/example/project",
    commit: "a".repeat(40),
  };
  const pkg = {
    name: "example",
    version: "1.2.3",
    license: "MIT",
    repository: "https://github.com/example/project/",
  };
  assert.ok(matchesPinnedRecord(record, pkg, record.commit));
  for (const difference of [
    { name: "other" },
    { version: "1.2.4" },
    { license: "Apache-2.0" },
    { repository: "https://github.com/other/project" },
  ])
    assert.equal(matchesPinnedRecord(record, { ...pkg, ...difference }, record.commit), false);
  assert.equal(matchesPinnedRecord(record, pkg, "b".repeat(40)), false);
});

test("all twelve saved upstream mappings retain byte-accurate originals and exact version evidence", () => {
  const catalog = JSON.parse(readFileSync(path.join(upstreamDirectory, "sources.json"), "utf8"));
  assert.equal(catalog.packages.length, 12);
  for (const record of catalog.packages) {
    assert.match(record.commit, /^[a-f0-9]{40}$/);
    for (const file of [...record.documents, ...record.evidence]) {
      const bytes = readFileSync(path.join(upstreamDirectory, file.file));
      assert.equal(contentHash(bytes), file.sha256);
      assert.equal(bytes.length, file.bytes);
    }
    const vcs = record.evidence.find((entry) => entry.kind === "crate-published-vcs");
    assert.equal(
      JSON.parse(readFileSync(path.join(upstreamDirectory, vcs.file), "utf8")).git.sha1,
      record.commit
    );
    const manifest = record.evidence.find((entry) => entry.kind === "upstream-crate-manifest");
    const text = readFileSync(path.join(upstreamDirectory, manifest.file), "utf8");
    assert.ok(text.includes(`name = "${record.name}"`));
    const inherited = record.evidence.find((entry) => entry.kind === "upstream-workspace-manifest");
    assert.ok(
      (
        text + (inherited ? readFileSync(path.join(upstreamDirectory, inherited.file), "utf8") : "")
      ).includes(`version = "${record.version}"`)
    );
  }
  const selectors = catalog.packages.find((entry) => entry.name === "selectors");
  const evidence = selectors.evidence.find(
    (entry) => entry.kind === "exact-source-license-reference"
  );
  assert.ok(
    readFileSync(path.join(upstreamDirectory, evidence.file), "utf8").includes(
      "https://mozilla.org/MPL/2.0/"
    )
  );
  assert.equal(selectors.documents[0].url, "https://www.mozilla.org/media/MPL/2.0/index.txt");
});

test("recognizes original authorization filenames without collecting similarly named icon source", () => {
  for (const name of [
    "LICENSE",
    "LICENSE-MIT",
    "LICENSE-APACHE",
    "COPYING.txt",
    "NOTICE.md",
    "OFL.txt",
    "COPYRIGHT",
  ])
    assert.ok(isNoticeFilename(name), name);
  for (const name of [
    "copyright.mjs",
    "copyright.mjs.map",
    "LICENSE.rs",
    "ofl.woff2",
    "package.json",
  ])
    assert.equal(isNoticeFilename(name), false, name);
});

test("Cargo selection excludes dev-only edges but retains build/proc-macro and shared normal edges", () => {
  const metadata = {
    packages: ["root", "normal", "build", "dev", "shared"].map((name) => ({
      id: name,
      name,
      version: "1",
    })),
    resolve: {
      root: "root",
      nodes: [
        {
          id: "root",
          deps: [
            { pkg: "normal", dep_kinds: [{ kind: null }] },
            { pkg: "build", dep_kinds: [{ kind: "build" }] },
            { pkg: "dev", dep_kinds: [{ kind: "dev" }] },
            { pkg: "shared", dep_kinds: [{ kind: "dev" }, { kind: null }] },
          ],
        },
        ...["normal", "build", "dev", "shared"].map((id) => ({ id, deps: [] })),
      ],
    },
  };
  assert.deepEqual(
    selectRustPackages(metadata).map((pkg) => pkg.name),
    ["build", "normal", "shared"]
  );
});

test(
  "offline local collection preserves real fonts, icons, source notices and byte-level deduplication",
  { timeout: 60000 },
  () => {
    const index = collectTerminalNotices();
    assert.equal(index.missing.length, 0);
    assert.equal(index.packages.filter((pkg) => pkg.upstreamProvenance).length, 12);
    for (const name of [
      "@fontsource/barlow-condensed",
      "@fontsource/chakra-petch",
      "@fontsource/rajdhani",
      "lucide-react",
      "protobufjs",
      "react",
      "react-dom",
      "@tauri-apps/api",
      "zustand",
    ])
      assert.ok(
        index.packages.some(
          (pkg) => pkg.ecosystem === "npm" && pkg.name === name && pkg.documents.length
        ),
        name
      );
    assert.ok(index.summary.rustPackages > 0);
    for (const name of ["tauri", "tauri-build", "tokio", "serde", "rumqttc"])
      assert.ok(
        index.packages.some((pkg) => pkg.ecosystem === "cargo" && pkg.name === name),
        name
      );
    assert.equal(index.projectDocuments.length, 4);
    assert.ok(
      !index.packages.some((pkg) => ["aedes", "vite", "vitest", "eslint"].includes(pkg.name))
    );
    const documents = [
      ...index.projectDocuments,
      ...index.packages.flatMap((pkg) => pkg.documents),
    ];
    const hashes = new Set();
    for (const doc of documents) {
      assert.ok(/^texts\/[0-9a-f]{64}\.txt$/.test(doc.file));
      const data = readFileSync(path.join(destination, doc.file));
      assert.equal(contentHash(data), doc.sha256);
      assert.equal(data.length, doc.bytes);
      hashes.add(doc.sha256);
    }
    for (const doc of index.projectDocuments)
      assert.deepEqual(
        readFileSync(path.join(destination, doc.file)),
        readFileSync(path.join(project, doc.originalPath))
      );
    assert.equal(hashes.size, index.summary.uniqueDocuments);
    assert.equal(readdirSync(path.join(destination, "texts")).length, hashes.size);
    assert.ok(index.summary.uniqueDocuments < index.summary.sourceDocuments);
    assert.ok(index.summary.deduplicatedBytes < index.summary.originalBytes);
    assert.deepEqual(
      JSON.parse(readFileSync(path.join(destination, "missing.json"), "utf8")),
      index.missing
    );
    for (const pkg of index.packages.filter((entry) => !entry.documents.length))
      assert.ok(
        index.missing.some((entry) => entry.name === pkg.name && entry.version === pkg.version)
      );
    assert.ok(
      !readFileSync(path.join(destination, "index.json"), "utf8").includes(
        project.replaceAll("\\", "\\\\")
      )
    );
  }
);
