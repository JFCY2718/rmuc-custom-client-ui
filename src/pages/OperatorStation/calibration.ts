import type { SimulatorConfig } from "../../state/live/liveTelemetry";

/** Red-map percentages: top left (0,0), right +x, down +y. No team rotation. */
export type Point = { x: number; y: number };
export type CalibrationControl = { id: string; world: Point; map: Point };
/** x' = a*x + b*y + c; y' = d*x + e*y + f. */
export type AffineTransform = readonly [number, number, number, number, number, number];
export type CalibrationFit = {
  forward: AffineTransform;
  inverse: AffineTransform;
  residuals: { id: string; distance: number; predicted: Point }[];
  rms: number;
  maxError: number;
  /** Leave-one-out predictions, not independent on-site verification. Units: map %. */
  validationRms: number;
  validationMaxError: number;
};
export type CalibrationSettingsValue = {
  enabled: boolean;
  controls: CalibrationControl[];
  fit: CalibrationFit | null;
};
type Dimensions = Pick<SimulatorConfig, "mapWidth" | "mapHeight">;
const MAX_POINTS = 32;
const EPSILON = 1e-8;

function validPoint(point: Point): boolean {
  return (
    !!point &&
    typeof point.x === "number" &&
    typeof point.y === "number" &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= 0 &&
    point.x <= 100 &&
    point.y >= 0 &&
    point.y <= 100
  );
}
function dimensions(config: Dimensions) {
  if (
    !Number.isFinite(config.mapWidth) ||
    !Number.isFinite(config.mapHeight) ||
    config.mapWidth <= 0 ||
    config.mapHeight <= 0 ||
    config.mapWidth > 1000 ||
    config.mapHeight > 1000
  )
    throw new Error("地图尺寸必须在0到1000米之间");
}

/** Physical meters use the existing protocol origin: red bottom left, y upwards. */
export function metersToPercent(config: Dimensions, point: Point): Point {
  dimensions(config);
  if (
    !point ||
    typeof point.x !== "number" ||
    typeof point.y !== "number" ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  )
    throw new Error("实地点坐标必须为有限数值");
  const result = {
    x: (point.x / config.mapWidth) * 100,
    y: 100 - (point.y / config.mapHeight) * 100,
  };
  if (!validPoint(result)) throw new Error("实地点超出地图米坐标范围");
  return result;
}
export function percentToMeters(config: Dimensions, point: Point): Point {
  dimensions(config);
  if (!validPoint(point)) throw new Error("地图百分比必须在0到100之间");
  return { x: (point.x / 100) * config.mapWidth, y: ((100 - point.y) / 100) * config.mapHeight };
}

function apply(transform: AffineTransform, point: Point): Point {
  const [a, b, c, d, e, f] = transform;
  return { x: a * point.x + b * point.y + c, y: d * point.x + e * point.y + f };
}

/** Centered least squares avoids the conditioning loss of raw normal equations. */
function solve(controls: readonly CalibrationControl[]): AffineTransform {
  const count = controls.length;
  const mean = (side: "world" | "map", axis: "x" | "y") =>
    controls.reduce((sum, point) => sum + point[side][axis], 0) / count;
  const wx = mean("world", "x"),
    wy = mean("world", "y");
  const mx = mean("map", "x"),
    my = mean("map", "y");
  let xx = 0,
    xy = 0,
    yy = 0,
    ux = 0,
    vx = 0,
    uy = 0,
    vy = 0;
  for (const point of controls) {
    const x = point.world.x - wx,
      y = point.world.y - wy;
    xx += x * x;
    xy += x * y;
    yy += y * y;
    ux += x * (point.map.x - mx);
    vx += y * (point.map.x - mx);
    uy += x * (point.map.y - my);
    vy += y * (point.map.y - my);
  }
  const determinant = xx * yy - xy * xy,
    trace = xx + yy;
  // Reject almost-collinear samples and sub-0.01% clusters: numerical extrapolation is unsafe.
  if (trace / count < 1e-4 || determinant <= EPSILON * trace * trace)
    throw new Error("控制点共线、过于集中或接近退化，请在场地四周分散选择");
  const a = (ux * yy - vx * xy) / determinant,
    b = (vx * xx - ux * xy) / determinant;
  const d = (uy * yy - vy * xy) / determinant,
    e = (vy * xx - uy * xy) / determinant;
  return [a, b, mx - a * wx - b * wy, d, e, my - d * wx - e * wy];
}

export function fitCalibration(controls: readonly CalibrationControl[]): CalibrationFit {
  if (!Array.isArray(controls) || controls.length < 4 || controls.length > MAX_POINTS)
    throw new Error("需要4到32组控制点");
  const ids = new Set<string>();
  for (let i = 0; i < controls.length; i++) {
    const point = controls[i];
    if (
      !point ||
      typeof point.id !== "string" ||
      !point.id ||
      point.id.length > 64 ||
      ids.has(point.id)
    )
      throw new Error("控制点编号不能为空或重复");
    ids.add(point.id);
    if (!validPoint(point.world) || !validPoint(point.map))
      throw new Error("控制点百分比必须是0到100之间的有限数值");
    for (const previous of controls.slice(0, i)) {
      if (
        Math.hypot(previous.world.x - point.world.x, previous.world.y - point.world.y) < 1e-6 ||
        Math.hypot(previous.map.x - point.map.x, previous.map.y - point.map.y) < 1e-6
      )
        throw new Error("实地点或图上点重复，请选择不同位置");
    }
  }
  const forward = solve(controls);
  // Reliable inverse projection also needs a non-degenerate destination layout.
  solve(controls.map((point) => ({ ...point, world: point.map, map: point.world })));
  const [a, b, c, d, e, f] = forward;
  const determinant = a * e - b * d;
  const scale = a * a + b * b + d * d + e * e;
  if (Math.abs(determinant) <= EPSILON * scale || !forward.every(Number.isFinite))
    throw new Error("图上控制点退化，无法可靠逆投影");
  const inverse: AffineTransform = [
    e / determinant,
    -b / determinant,
    (b * f - e * c) / determinant,
    -d / determinant,
    a / determinant,
    (d * c - a * f) / determinant,
  ];
  const residuals = controls.map((point) => {
    const predicted = apply(forward, point.world);
    return {
      id: point.id,
      predicted,
      distance: Math.hypot(predicted.x - point.map.x, predicted.y - point.map.y),
    };
  });
  const validation = controls.map((point, index) => {
    let transform: AffineTransform;
    try {
      transform = solve(controls.filter((_, i) => i !== index));
    } catch {
      throw new Error("移除单个控制点后无法拟合，不能估计独立预测误差；请增加分散的控制点");
    }
    const predicted = apply(transform, point.world);
    return Math.hypot(predicted.x - point.map.x, predicted.y - point.map.y);
  });
  const rms = (values: number[]) =>
    Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);
  return {
    forward,
    inverse,
    residuals,
    rms: rms(residuals.map((point) => point.distance)),
    maxError: Math.max(...residuals.map((point) => point.distance)),
    validationRms: rms(validation),
    validationMaxError: Math.max(...validation),
  };
}

/** Out-of-bounds or non-finite projections return undefined; no silent edge clamping. */
export function projectCalibration(
  fit: CalibrationFit,
  point: Point,
  direction: "forward" | "inverse" = "forward"
): Point | undefined {
  if (!validPoint(point)) return undefined;
  const transform = fit?.[direction];
  if (!Array.isArray(transform) || transform.length !== 6 || !transform.every(Number.isFinite))
    return undefined;
  const result = apply(transform, point);
  if (
    !Number.isFinite(result.x) ||
    !Number.isFinite(result.y) ||
    result.x < -1e-7 ||
    result.y < -1e-7 ||
    result.x > 100 + 1e-7 ||
    result.y > 100 + 1e-7
  )
    return undefined;
  // Remove floating point noise at exact field edges only.
  return { x: Math.max(0, Math.min(100, result.x)), y: Math.max(0, Math.min(100, result.y)) };
}

export function calibrationStorageKey(
  config: Pick<SimulatorConfig, "season" | "mapWidth" | "mapHeight">
): string {
  dimensions(config);
  return `rmuc-map-calibration/1/${config.season ?? 2026}/${config.mapWidth}x${config.mapHeight}`;
}
const empty = (): CalibrationSettingsValue => ({ enabled: false, controls: [], fit: null });

export const MAX_CALIBRATION_BACKUP_SIZE = 32768;
export type CalibrationBackup = {
  format: "rmuc-map-calibration/1";
  season: 2026 | 2027;
  mapWidth: number;
  mapHeight: number;
  /** Physical world meters; unrotated red-map percentages. Never fitted coefficients. */
  space: "world-meters/map-percent";
  points: CalibrationControl[];
};
export type CalibrationImport = { backup: CalibrationBackup; next: CalibrationSettingsValue };

function backupObject(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
  )
    throw new Error("标定备份必须是普通 JSON 对象");
  const object = value as Record<string, unknown>;
  if (Object.keys(object).some((key) => !allowed.includes(key)))
    throw new Error("备份包含未支持字段；不能导入外部矩阵、拟合结果或启用状态");
  return object;
}
function backupPoint(value: unknown): Point {
  const point = backupObject(value, ["x", "y"]);
  if (
    typeof point.x !== "number" ||
    typeof point.y !== "number" ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  )
    throw new Error("控制点坐标必须为有限数值");
  return { x: point.x, y: point.y };
}

/** Portable raw measurements: world is exported in meters, not normalized fit input. */
export function exportCalibrationBackup(
  config: SimulatorConfig,
  controls: readonly CalibrationControl[]
): CalibrationBackup {
  fitCalibration(controls);
  const backup: CalibrationBackup = {
    format: "rmuc-map-calibration/1",
    season: config.season ?? 2026,
    mapWidth: config.mapWidth,
    mapHeight: config.mapHeight,
    space: "world-meters/map-percent",
    points: controls.map((point) => ({
      id: point.id,
      world: percentToMeters(config, point.world),
      map: { ...point.map },
    })),
  };
  return prepareCalibrationImport(backup, config).backup;
}

/** Pure staging only: validates matching space and re-fits; never writes or enables. */
export function prepareCalibrationImport(
  input: unknown,
  config: SimulatorConfig
): CalibrationImport {
  dimensions(config);
  if (config.season !== undefined && config.season !== 2026 && config.season !== 2027)
    throw new Error("不支持的标定赛季");
  const data = backupObject(input, [
    "format",
    "season",
    "mapWidth",
    "mapHeight",
    "space",
    "points",
  ]);
  if (data.format !== "rmuc-map-calibration/1" || data.space !== "world-meters/map-percent")
    throw new Error(
      "备份格式或坐标空间不匹配，需要 rmuc-map-calibration/1 与 world-meters/map-percent"
    );
  if (
    data.season !== (config.season ?? 2026) ||
    data.mapWidth !== config.mapWidth ||
    data.mapHeight !== config.mapHeight
  )
    throw new Error("备份赛季或地图尺寸与当前页不一致，不能替换当前标定");
  if (!Array.isArray(data.points) || data.points.length < 4 || data.points.length > MAX_POINTS)
    throw new Error("备份需要4到32组原始控制点");
  const points = Array.from(data.points).map((value) => {
    const point = backupObject(value, ["id", "world", "map"]);
    if (
      typeof point.id !== "string" ||
      !point.id.trim() ||
      point.id.length > 64 ||
      [...point.id].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
    )
      throw new Error("控制点编号无效");
    return { id: point.id, world: backupPoint(point.world), map: backupPoint(point.map) };
  });
  const controls = points.map((point) => ({
    id: point.id,
    world: metersToPercent(config, point.world),
    map: { ...point.map },
  }));
  const fit = fitCalibration(controls);
  return {
    backup: {
      format: "rmuc-map-calibration/1",
      season: config.season ?? 2026,
      mapWidth: config.mapWidth,
      mapHeight: config.mapHeight,
      space: "world-meters/map-percent",
      points,
    },
    next: { enabled: false, controls, fit },
  };
}
export function decodeCalibrationBackup(json: string, config: SimulatorConfig): CalibrationImport {
  if (
    typeof json !== "string" ||
    json.length > MAX_CALIBRATION_BACKUP_SIZE ||
    new TextEncoder().encode(json).byteLength > MAX_CALIBRATION_BACKUP_SIZE
  )
    throw new Error("标定备份超过32 KB");
  return prepareCalibrationImport(JSON.parse(json), config);
}

/** Persist only measurements; fitted coefficients are always recomputed on load. */
export function saveCalibration(config: SimulatorConfig, value: CalibrationSettingsValue): void {
  if (
    value.controls.length > MAX_POINTS ||
    value.controls.some((point) => !validPoint(point.world) || !validPoint(point.map))
  )
    throw new Error("控制点数据无效");
  if (value.enabled) fitCalibration(value.controls);
  localStorage.setItem(
    calibrationStorageKey(config),
    JSON.stringify({ format: 1, enabled: value.enabled, controls: value.controls })
  );
}
export function loadCalibration(config: SimulatorConfig): CalibrationSettingsValue {
  try {
    const raw = localStorage.getItem(calibrationStorageKey(config));
    if (!raw || raw.length > 32768) return empty();
    const parsed = JSON.parse(raw);
    if (
      parsed?.format !== 1 ||
      typeof parsed.enabled !== "boolean" ||
      !Array.isArray(parsed.controls) ||
      parsed.controls.length > MAX_POINTS
    )
      return empty();
    const controls: CalibrationControl[] = parsed.controls;
    if (
      controls.some(
        (point) =>
          !point ||
          typeof point.id !== "string" ||
          !point.id ||
          point.id.length > 64 ||
          !validPoint(point.world) ||
          !validPoint(point.map)
      ) ||
      new Set(controls.map((point) => point.id)).size !== controls.length
    )
      return empty();
    let fit: CalibrationFit | null = null;
    try {
      fit = fitCalibration(controls);
    } catch {
      /* Drafts are useful even before a valid fit. */
    }
    return { controls, fit, enabled: parsed.enabled && !!fit };
  } catch {
    return empty();
  }
}
