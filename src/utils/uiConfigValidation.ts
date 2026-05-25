import {
  defaultUiConfig,
  type LayoutMode,
  type UiConfig,
  type UiProfile,
} from "../state/uiConfig";

const layoutModes: LayoutMode[] = ["commander", "operator", "compact"];

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `profile-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function boolValue(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function stringValue(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function layoutValue(value: unknown): LayoutMode {
  return layoutModes.includes(value as LayoutMode)
    ? (value as LayoutMode)
    : defaultUiConfig.layoutMode;
}

function timeValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : Date.now();
}

export function normalizeUiConfig(input: unknown): UiConfig {
  const raw =
    typeof input === "object" && input !== null
      ? (input as Partial<UiConfig>)
      : {};

  return {
    themeColor: stringValue(raw.themeColor, defaultUiConfig.themeColor),
    backgroundLevel: clampNumber(
      raw.backgroundLevel,
      0,
      30,
      defaultUiConfig.backgroundLevel
    ),
    cardRadius: clampNumber(raw.cardRadius, 0, 32, defaultUiConfig.cardRadius),
    fontScale: clampNumber(raw.fontScale, 0.8, 1.25, defaultUiConfig.fontScale),
    layoutMode: layoutValue(raw.layoutMode),

    showTopBar: boolValue(raw.showTopBar, defaultUiConfig.showTopBar),
    showMiniMap: boolValue(raw.showMiniMap, defaultUiConfig.showMiniMap),
    showRobotStatus: boolValue(
      raw.showRobotStatus,
      defaultUiConfig.showRobotStatus
    ),
    showEventLog: boolValue(raw.showEventLog, defaultUiConfig.showEventLog),
    showVideoPanel: boolValue(raw.showVideoPanel, defaultUiConfig.showVideoPanel),
    showCommandPanel: boolValue(
      raw.showCommandPanel,
      defaultUiConfig.showCommandPanel
    ),
  };
}

export function normalizeUiProfile(input: unknown, index = 0): UiProfile {
  const raw =
    typeof input === "object" && input !== null
      ? (input as Partial<UiProfile>)
      : {};

  const now = Date.now();

  return {
    id: stringValue(raw.id, makeId()),
    name: stringValue(raw.name, `导入方案 ${index + 1}`),
    config: normalizeUiConfig(raw.config),
    createdAt: timeValue(raw.createdAt ?? now),
    updatedAt: timeValue(raw.updatedAt ?? now),
  };
}

export function parseUiConfigJson(text: string): UiConfig {
  const parsed = JSON.parse(text);
  return normalizeUiConfig(parsed);
}

export function parseUiProfileBundleJson(text: string): UiProfile[] {
  const parsed = JSON.parse(text);

  if (
    !parsed ||
    typeof parsed !== "object" ||
    !("profiles" in parsed) ||
    !Array.isArray(parsed.profiles)
  ) {
    throw new Error("不是有效的方案合集 JSON");
  }

  return parsed.profiles.map((item: unknown, index: number) =>
    normalizeUiProfile(item, index)
  );
}

export function isProfileBundleJson(text: string) {
  try {
    const parsed = JSON.parse(text);
    return (
      parsed &&
      typeof parsed === "object" &&
      "profiles" in parsed &&
      Array.isArray(parsed.profiles)
    );
  } catch {
    return false;
  }
}
