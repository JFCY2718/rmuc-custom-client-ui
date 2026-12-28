/** Public document identity, not evidence of hardware validation. */
export const SEASON_BASELINE = {
  season: 2026,
  checkedAt: "2026-09-13",
  rules: "2.2.0",
  protocol: "2.0.0",
  protocolDate: "2026-06-26",
  map: {
    source: "Rule Manual V2.2.0, Figure 4-1, printed page 32",
    calibrated: false,
  },
  hardwareValidated: false,
} as const;

export const BASELINE_2027 = {
  season: 2027,
  checkedAt: "2026-12-28",
  rules: "1.0.0",
  protocol: "1.0.0",
  protocolDate: "2026-10-29",
  map: { source: "Rule Manual V1.0.0, Figures 4-1 and 4-5", calibrated: false },
  hardwareValidated: false,
} as const;
