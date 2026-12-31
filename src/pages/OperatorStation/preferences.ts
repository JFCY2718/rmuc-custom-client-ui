import { useState } from "react";
import type { SimulatorConfig } from "../../state/live/liveTelemetry";

export type Alerts = { lowHp: number; highHeat: number; lowAmmo: number };
export type DisplayOptions = Alerts & {
  reticle: boolean;
  /** Heat and ammunition beside the sight. */
  aim: boolean;
  compass: boolean;
  vitals: boolean;
  opponents: boolean;
  sight: "range" | "ring" | "cross" | "dot";
  sightColor: string;
  offsetX: number;
  offsetY: number;
  size: number;
  sound: boolean;
};
export const COLORS = ["#c3ff55", "#ffffff", "#ffbb43", "#44edf1", "#ff5260"];
export const DEFAULT_DISPLAY: DisplayOptions = {
  reticle: true,
  aim: true,
  compass: true,
  vitals: true,
  opponents: true,
  sight: "range",
  sightColor: COLORS[1],
  offsetX: 0,
  offsetY: 0,
  size: 24,
  sound: false,
  lowHp: 25,
  highHeat: 85,
  lowAmmo: 10,
};
export const SLIDER_LIMITS = {
  offsetX: [-150, 150],
  offsetY: [-150, 150],
  size: [12, 40],
  lowHp: [5, 75],
  highHeat: [50, 100],
  lowAmmo: [0, 100],
} as const;
export function readDisplay(value: unknown) {
  const raw = value as Partial<DisplayOptions>;
  const result = { ...DEFAULT_DISPLAY };
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const key of ["reticle", "aim", "compass", "vitals", "opponents", "sound"] as const)
      if (typeof raw[key] === "boolean") result[key] = raw[key];
    for (const key of Object.keys(SLIDER_LIMITS) as (keyof typeof SLIDER_LIMITS)[]) {
      const v = raw[key];
      const [min, max] = SLIDER_LIMITS[key];
      if (typeof v === "number" && Number.isFinite(v))
        result[key] = Math.max(min, Math.min(max, Math.round(v)));
    }
    if (raw.sight && ["range", "ring", "cross", "dot"].includes(raw.sight))
      result.sight = raw.sight;
    if (raw.sightColor && COLORS.includes(raw.sightColor)) result.sightColor = raw.sightColor;
  }
  return result;
}

// Shared display files are intentionally portable between pilots. Sound stays on the local machine.
type SharedDisplay = Omit<DisplayOptions, "sound">;
export const DISPLAY_FILE_LIMIT = 8 * 1024;
export function shareDisplay(options: DisplayOptions) {
  const { sound: localSound, ...display } = readDisplay(options);
  void localSound;
  return { format: "rmuc-display/1" as const, display };
}
export function parseDisplayFile(text: string): SharedDisplay {
  if (new TextEncoder().encode(text).length > DISPLAY_FILE_LIMIT)
    throw new Error("画面方案不能超过 8 KiB");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("文件不是有效的 JSON");
  }
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    !("format" in value) ||
    value.format !== "rmuc-display/1" ||
    !("display" in value) ||
    Object.keys(value).length !== 2
  ) {
    throw new Error("请选择本客户端导出的画面方案");
  }
  if (!value.display || typeof value.display !== "object" || Array.isArray(value.display))
    throw new Error("缺少画面配置");
  // Files saved before the readings beside the sight existed do not carry that switch.
  const source = { aim: DEFAULT_DISPLAY.aim, ...value.display };
  const expected = shareDisplay(readDisplay(source)).display;
  const keys = Object.keys(expected) as (keyof SharedDisplay)[];
  if (
    Object.keys(source).length !== keys.length ||
    !keys.every(
      (key) => Object.hasOwn(source, key) && (source as SharedDisplay)[key] === expected[key]
    )
  ) {
    throw new Error("画面方案包含未知、缺失或超出范围的设置");
  }
  return expected;
}

const KEY = "rmuc-display-v1",
  SCOPED = "rmuc-display-by-robot-v1";
export type DisplayScope = {
  active: boolean;
  available: boolean;
  failed: boolean;
  toggle: () => void;
};
type Config = Pick<SimulatorConfig, "season" | "team" | "robot">;
export const displayKey = (config: Config) =>
  [config.season ?? 2026, config.team, config.robot].join("/");
type Profiles = Record<string, { active: boolean; options: DisplayOptions }>;
export function readProfiles(value: unknown) {
  const profiles: Profiles = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) {
      if (!/^(2026|2027)\/(red|blue)\/(hero|engineer|infantry[123]|sentry|aerial)$/.test(k))
        continue;
      if (!v || typeof v !== "object" || typeof v.active !== "boolean" || !v.options) continue;
      profiles[k] = { active: v.active, options: readDisplay(v.options) };
    }
  }
  return profiles;
}
function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
}

export function useDisplay(config: Config | null) {
  const [book, setBook] = useState(() => ({
    common: readDisplay(read(KEY)),
    profiles: readProfiles(read(SCOPED)),
    failed: false,
  }));
  const key = config ? displayKey(config) : "";
  const scoped = book.profiles[key];
  const active = !!scoped?.active;
  // Sound is always an explicit system-wide choice, never enabled by changing robot.
  const options = active ? { ...scoped.options, sound: book.common.sound } : book.common;
  const save = (common: DisplayOptions, profiles: Profiles) => {
    let failed = false;
    try {
      if (common !== book.common) localStorage.setItem(KEY, JSON.stringify(common));
      if (profiles !== book.profiles) localStorage.setItem(SCOPED, JSON.stringify(profiles));
    } catch {
      failed = true;
    }
    setBook({ common, profiles, failed });
  };
  const setOptions = (value: DisplayOptions | ((prev: DisplayOptions) => DisplayOptions)) => {
    const next = readDisplay(typeof value === "function" ? value(options) : value);
    if (active)
      save(
        { ...book.common, sound: next.sound },
        { ...book.profiles, [key]: { active: true, options: next } }
      );
    else save(next, book.profiles);
  };
  const scope: DisplayScope = {
    active,
    available: !!config,
    failed: book.failed,
    toggle() {
      if (!key) return;
      save(book.common, {
        ...book.profiles,
        [key]: { active: !active, options: scoped?.options ?? book.common },
      });
    },
  };
  return [options, setOptions, scope] as const;
}
