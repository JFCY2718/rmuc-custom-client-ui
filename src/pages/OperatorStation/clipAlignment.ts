import type { LocalClip } from "./useMatchVideo";
import type { Replay } from "../../state/live/recording";
import type { SimulatorConfig } from "../../state/live/liveTelemetry";

type Camera = Pick<LocalClip, "duration" | "startedAt" | "sessionId" | "source" | "identity">;
type Run = Pick<Replay, "duration" | "start" | "sessionId"> & Partial<Pick<Replay, "config">>;
export type ClipAlignment = { offset: number; issue?: string };

/** A portable identity can be compared after import. Native session IDs cannot. */
export function clipIdentity(config: SimulatorConfig) {
  return { season: config.season ?? 2026, team: config.team, robot: config.robot };
}

/** Offsets are measured in milliseconds on the telemetry clock. Never silently
 * pair unlike sessions, non-overlapping clocks, or unlabelled external videos. */
export function alignClip(camera: Camera | null, run: Run | null): ClipAlignment {
  if (!camera || !run) return { offset: 0 };
  if (
    camera.sessionId !== undefined &&
    run.sessionId !== undefined &&
    camera.sessionId !== run.sessionId
  )
    return { offset: 0, issue: "录像与遥测来自不同连接" };
  if (run.config) {
    if (camera.source && camera.source !== (run.config.source ?? "simulator"))
      return { offset: 0, issue: "录像与遥测来源不同" };
    if (camera.identity) {
      const expected = clipIdentity(run.config);
      for (const [key, label] of [
        ["season", "赛季"],
        ["team", "阵营"],
        ["robot", "机体"],
      ] as const)
        if (camera.identity[key] !== expected[key])
          return { offset: 0, issue: "录像与遥测的" + label + "不同" };
    }
  }
  if (camera.startedAt === undefined) return { offset: 0, issue: "视频文件没有可识别的起始时间" };
  const offset = camera.startedAt - run.start;
  if (
    offset > run.duration ||
    offset + camera.duration <= 0 ||
    (offset === run.duration && run.duration !== 0)
  )
    return { offset: 0, issue: "录像与遥测的时间范围没有重叠" };
  return { offset };
}
