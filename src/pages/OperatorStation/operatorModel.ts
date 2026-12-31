import type { GameEvent, RobotId, MatchPhase } from "../../state/game/gameState";

export const ROBOT_ROLES: { id: RobotId; number: string; name: string; icon: string }[] = [
  { id: "hero", number: "01", name: "英雄", icon: "hero" },
  { id: "engineer", number: "02", name: "工程", icon: "engineer" },
  { id: "infantry1", number: "03", name: "步兵 1", icon: "infantry" },
  { id: "infantry2", number: "04", name: "步兵 2", icon: "infantry" },
  { id: "infantry3", number: "05", name: "步兵 3", icon: "infantry" },
  { id: "sentry", number: "07", name: "哨兵", icon: "sentry" },
  { id: "aerial", number: "06", name: "空中", icon: "drone" },
];
export const PHASE_NAMES: Record<MatchPhase, string> = {
  preparing: "准备阶段",
  self_check: "自检阶段",
  countdown: "开局倒计时",
  running: "比赛进行中",
  finished: "比赛结束",
};
export function ratio(value: number, maximum: number): number {
  return Number.isFinite(value) && maximum > 0
    ? Math.max(0, Math.min(100, (value / maximum) * 100))
    : 0;
}
export function matchClock(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}
/** With an origin, the elapsed time a replay slider shows. Live, the remaining time the match
 * clock showed at that moment, or the time of day outside a running match. */
export function eventClock(event: Pick<GameEvent, "timestamp" | "clock">, origin?: number): string {
  if (origin !== undefined) return matchClock((event.timestamp - origin) / 1000);
  return event.clock !== undefined
    ? matchClock(event.clock)
    : new Date(event.timestamp).toLocaleTimeString("zh-CN", { hour12: false });
}
// Adapted from RM26_Client TacticalRadarMap.qml's normalized mirrored view.
// See src/assets/rm26/LICENSE.txt and NOTICE.md. Coordinates remain 0..100 here.
export function mapPoint(x: number, y: number, mirrored: boolean) {
  const bound = (value: number) => (Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0);
  return { x: mirrored ? 100 - bound(x) : bound(x), y: mirrored ? 100 - bound(y) : bound(y) };
}
/** Keep fixed objectives anchored. Only move their text if moving units
 * occupy the caption area on the expanded map. Inputs are screen percentages. */
export function objectiveCaption(
  pin: { x: number; y: number },
  points: { x: number; y: number }[]
): "below" | "above" | "hidden" {
  const near = points.filter((p) => Math.abs(p.x - pin.x) <= 6).map((p) => p.y - pin.y);
  if (!near.some((dy) => dy >= 1 && dy <= 14)) return "below";
  return near.some((dy) => dy >= -14 && dy <= -1) ? "hidden" : "above";
}
export function isEditing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    Boolean(
      target.closest("input, textarea, select, [contenteditable=true], [role=slider], dialog")
    )
  );
}
