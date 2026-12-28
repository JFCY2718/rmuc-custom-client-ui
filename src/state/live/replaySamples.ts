import type { RobotId } from "../game/gameState";
import type { LiveTelemetry } from "./liveTelemetry";

export type Metric = "hp" | "ammo" | "heat" | "economy";
type Values = Partial<Record<Exclude<Metric, "economy">, number>>;
export type Sample = {
  time: number;
  segment: number;
  economy?: number;
  robots: Partial<Record<RobotId, Values>>;
};
export const metrics: Record<Metric, string> = {
  hp: "血量",
  heat: "热量",
  ammo: "弹量",
  economy: "金币",
};

/** Once per second at the telemetry clock, with the same field age limits as the HUD. */
export function sampleTelemetry(
  telemetry: LiveTelemetry,
  clock: number,
  origin: number,
  segment = 0
): Sample {
  const { seen, game } = telemetry;
  const read = (key: string, value: number, ttl: number) => {
    const age = clock - seen[key];
    return age >= 0 && age < ttl && Number.isFinite(value) ? value : undefined;
  };
  const robots: Sample["robots"] = {};
  for (const id of Object.keys(game.robots) as RobotId[]) {
    const r = game.robots[id];
    const hp = read(id + ".hp", r.hp, 3000);
    const heat = read(id + ".heat", r.heat, 1500);
    const ammo = read(id + ".ammo", r.ammo, 1500);
    if (hp !== undefined || heat !== undefined || ammo !== undefined)
      robots[id] = { hp, heat, ammo };
  }
  return {
    time: clock - origin,
    segment,
    economy: read("economy", game.match.economy, 3000),
    robots,
  };
}
export function trendValues(samples: Sample[], robot: RobotId, metric: Metric) {
  const points = samples.map((s) => ({
    time: s.time,
    segment: s.segment,
    value: metric === "economy" ? s.economy : s.robots[robot]?.[metric],
  }));
  const valid = points.filter((p): p is typeof p & { value: number } => p.value !== undefined);
  if (!valid.length) return;
  const low = valid.reduce((a, p) => (p.value < a.value ? p : a));
  const high = valid.reduce((a, p) => (p.value > a.value ? p : a));
  const range = Math.max(1, high.value);
  const duration = Math.max(1, samples.at(-1)!.time);
  const segments: { line: string; area: string }[] = [];
  let path = "",
    from = 0,
    to = 0,
    last = -1;
  const close = () => {
    if (path) segments.push({ line: path, area: path + " V100 H" + from + " Z" });
    path = "";
  };
  for (const point of points) {
    if (point.segment !== last || point.value === undefined) close();
    if (point.value === undefined) continue;
    const x = Math.round((1000 * point.time) / duration);
    const y = 94 - Math.round((88 * point.value) / range);
    if (!path) {
      path = "M" + x + " " + y + "h0.1";
      from = x;
    } else path += "H" + x + "V" + y;
    to = x;
    last = point.segment;
  }
  close();
  return { low, high, segments, range, last: to, count: valid.length };
}

/** Only numeric fields and constant labels enter the CSV. Empty cells preserve missing data. */
export function samplesCsv(samples: Sample[], robot: RobotId) {
  const rows = ["时间_ms,连接分段,机体,血量,热量,弹量,队伍金币"];
  for (const item of samples) {
    const unit = item.robots[robot];
    rows.push(
      [item.time, item.segment + 1, robot, unit?.hp, unit?.heat, unit?.ammo, item.economy].join(",")
    );
  }
  return "\ufeff" + rows.join("\r\n") + "\r\n";
}
