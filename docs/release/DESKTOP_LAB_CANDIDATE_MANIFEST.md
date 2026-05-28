# Desktop Lab Candidate Manifest

> v4.5.0 — Locked Desktop Lab Candidate
>
> **⚠️ NOT COMPETITION-READY. This is a locked lab candidate, not a release build.**

## Candidate Identity

| Field | Value |
|-------|-------|
| Candidate Name | RMUC Custom Client UI Locked Desktop Lab Candidate |
| Version | v4.5.0 |
| Base Tag | v4.4.0 → v4.5.0 |
| Status | LOCKED_CANDIDATE |
| Competition-Ready | **NO** |
| Official Connection | **LOCKED** |

## Included Capabilities

| Capability | Status | Notes |
|------------|--------|-------|
| Mock mode | ✅ Fully functional | Local mock data, no network |
| DevOfficial JSON codec | ✅ Fully functional | JSON encode/decode, no protobuf |
| DevOfficial protobuf-dev codec | ✅ Fully functional | 18 messages, dev-only schema |
| Official-candidate codec | ✅ Fully functional | 22 messages, not official .proto |
| Official-candidate mapper | ✅ 19 messages mapped | Not official mapper |
| Tauri desktop shell | ✅ Builds passed | .deb / .rpm / .AppImage (v4.1) |
| Diagnostics export | ✅ Available | DiagnosticsPanel export/copy |
| Video dry-run panel | ✅ Available | UDP 3334 dry-run, no real socket |
| Gated Rust networking | ✅ Scaffold exists | Disabled by default, lab-only |
| Topic evidence register | ✅ 37 messages | All UNKNOWN, no official topics |
| Unlock criteria | ✅ 10 criteria defined | 6/10 passed, 4 blocked |
| Rollback plan | ✅ Available | docs/lab/LAB_NETWORK_ROLLBACK_PLAN.md |
| Manual lab harness | ✅ Available | docs/lab/MANUAL_LAB_NETWORK_TEST_HARNESS.md |

## Explicitly Excluded

| Exclusion | Reason |
|-----------|--------|
| Real Official connection | No official topic strings |
| Confirmed MQTT topics | PDF V1.3.1 did not provide topic strings |
| Real UDP 3334 receive | Not implemented |
| Real HEVC decode | Not implemented |
| Competition mode | Not certified |
| Official .proto file | Not obtained |
| Real MQTT broker connection | Topic/QoS/frequency unknown |

## Required Scripts Before Handoff

```bash
# Full QC suite
npm run protocol:readiness
npm run official:topic-evidence
npm run official:unlock-criteria
npm run qc:desktop-rc-gate
npm run qc:network-gate
npm run qc:full-local
npm run release:locked-candidate
npm run release:locked-summary
npm run build
```

## Known Blockers

1. **No official topic strings** — PDF V1.3.1 did not provide MQTT topic names
2. **No official .proto file** — Only candidate schema derived from PDF field audit
3. **No official codec** — PlaceholderProtoCodec still in use
4. **No official mapper** — Only candidate mapper (19 messages)
5. **No UDP/HEVC** — Video stream not implemented
6. **QoS / frequency unknown** — PDF did not specify

## Next Required Evidence

1. Official topic strings (from official .proto, documentation, or confirmation)
2. Official .proto file (from RoboMaster official)
3. QoS / frequency / direction confirmation
4. Cross-validation of topic strings
