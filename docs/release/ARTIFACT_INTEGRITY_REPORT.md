# Artifact Integrity Report

> Generated: 2026-05-28T20:37:35.036Z
> Tag: v4.6.0
>
> **⚠️ NOT COMPETITION-READY. These artifacts are for demo/review only.**
> **Current project does not connect to real official servers.**

## Artifacts

| Filename | Type | Size | SHA256 |
|----------|------|------|--------|
| RMUC Custom Client UI_0.1.0_amd64.deb | deb | 3.87 MB | `81e8f8daca84565c54fa96b18652ff11e9ac26ece5d8980bfba1665825f1dd3d` |
| RMUC Custom Client UI-0.1.0-1.x86_64.rpm | rpm | 3.87 MB | `29cdaf704360bf54951de65a4899d98e7bcc59b3bec9dfa9a090cae41aa6eabf` |
| RMUC Custom Client UI_0.1.0_amd64.AppImage | appimage | 78.37 MB | `e1a649148f5db755678fff2d69a4ddc731aa04674de0fa5a1e8572e34582051d` |

Total: 3 artifact(s)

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

```bash
# Check sha256
sha256sum src-tauri/target/release/bundle/deb/*.deb
sha256sum src-tauri/target/release/bundle/rpm/*.rpm
sha256sum src-tauri/target/release/bundle/appimage/*.AppImage
```

Compare output with the SHA256 values listed above.
