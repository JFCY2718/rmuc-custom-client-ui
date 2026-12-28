# Pinned upstream authorization originals

`sources.json` records original authorization files for twelve Cargo packages whose published local crate archives omit standalone license files. The files in `texts/` are copied byte-for-byte from the recorded official upstream URLs and deduplicated by SHA-256. They are not templates assembled from other packages.

Each package entry pins its exact crate version, Cargo-declared repository and published `.cargo_vcs_info.json` commit. The source Cargo.toml at that same commit is retained as evidence and was checked for package name/version. Inherited `version.workspace = true` values are backed by the same commit's workspace Cargo.toml. The published VCS metadata is retained as a separate original evidence file.

For UNIC's older published metadata without `path_in_vcs`, the crate paths were resolved to the upstream workspace paths, and the manifest at the exact published commit was checked for the matching name/version. Root LICENSE-APACHE, LICENSE-MIT and COPYRIGHT.md are preserved at that commit, including the distinct published commit for unic-ucd-ident.

`selectors 0.36.1` is the explicit exception to a repository-root license download: the exact Servo/stylo published commit lacks a full standalone LICENSE. Its original `selectors/lib.rs` header expressly names MPL 2.0 and links `https://mozilla.org/MPL/2.0/`. That exact source file is preserved as evidence. The full unmodified MPL 2.0 text was obtained from Mozilla's official `https://www.mozilla.org/media/MPL/2.0/index.txt`, not from another crate or a third-party template.

The collector runs offline. It only applies a saved entry when crate name, version, declared license, repository and local published commit all match. It verifies the byte length and SHA-256 of each saved authorization/evidence file before use. A changed or absent match stays missing; a damaged saved file raises an integrity error. Provenance is copied into the generated index.

This directory records source files and their provenance, without legal conclusions. Reproduce the desktop collection with `node scripts/release/collect-terminal-notices.mjs`; verify with `node --test scripts/release/collect-terminal-notices.test.mjs`.
