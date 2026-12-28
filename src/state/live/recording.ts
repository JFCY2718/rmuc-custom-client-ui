import { createOfficialV2Codec } from "../../protocol/protobuf/official-v2/createOfficialV2Codec";
import {
  createSeason27Codec,
  DOWNLINK_TOPICS,
  type DownlinkTopic,
} from "../../protocol/season27/wire";
import {
  applyLiveMessage,
  emptyTelemetry,
  LIVE_TOPICS,
  refereeClientId,
  validSimulatorConfig,
  type LiveTelemetry,
  type SimulatorConfig,
} from "./liveTelemetry";
import { applySeason27Message } from "./season27Telemetry";
import { sampleTelemetry, type Sample } from "./replaySamples";
import type { GameEvent } from "../game/gameState";

export const codec27 = createSeason27Codec();
type Topic = DownlinkTopic | (typeof LIVE_TOPICS)[number];
type RecordEntry = [time: number, topic: Topic | "disconnect", base64: string];
export type TelemetryRecording = {
  format: "rmuc-telemetry/1";
  config: SimulatorConfig;
  /** A rejected robot ID may precede a clipped recording. Never infer a new ID from that cut. */
  initialIdentityMismatch?: number;
  entries: RecordEntry[];
};
export const MAX_RECORDING_SIZE = 24 * 1024 * 1024;
const MAX_MESSAGES = 60000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PAYLOAD = 16 * 1024;
const BASE64_BUDGET = 12 * 1024 * 1024;

export function applyPacket(
  previous: LiveTelemetry,
  config: SimulatorConfig,
  topic: Topic,
  payload: Uint8Array,
  at: number
) {
  if (payload.length > MAX_PAYLOAD) throw new Error("消息超过客户端长度限制");
  const allowed: readonly string[] = config.season === 2027 ? DOWNLINK_TOPICS : LIVE_TOPICS;
  if (!allowed.includes(topic)) throw new Error("消息不是当前赛季下行主题");
  if (config.season === 2027) {
    const decoded = codec27.decode(topic, payload);
    const next = applySeason27Message(previous, topic as DownlinkTopic, decoded, config, at);
    return { decoded, next };
  }
  const legacy = topic as (typeof LIVE_TOPICS)[number];
  const decoded = createOfficialV2Codec().decode(legacy, payload) as Record<string, unknown>;
  return { decoded, next: applyLiveMessage(previous, legacy, decoded, config, at) };
}

export function cleanConfig(config: SimulatorConfig): SimulatorConfig {
  return {
    season: config.season ?? 2026,
    source: config.source ?? "simulator",
    port: config.port,
    team: config.team,
    robot: config.robot,
    mapWidth: config.mapWidth,
    mapHeight: config.mapHeight,
    ...(config.season === 2027 && config.radarSlots === 10 ? { radarSlots: 10 as const } : {}),
  };
}

/** A bounded in-memory buffer. No disk or network output without an explicit export. */
export class TelemetryRecorder {
  private entries: RecordEntry[] = [];
  private start = 0;
  private bytes = 0;
  private config: SimulatorConfig;
  private readonly identities = new WeakMap<RecordEntry, number>();
  private initialIdentityMismatch?: number;
  private resetOnResume = false;
  constructor(config: SimulatorConfig) {
    if (!validSimulatorConfig(config)) throw new Error("无效录制配置");
    this.config = cleanConfig(config);
  }
  append(at: number, topic: Topic | "disconnect", payload = new Uint8Array(0) as Uint8Array) {
    const allowed: readonly string[] = this.config.season === 2027 ? DOWNLINK_TOPICS : LIVE_TOPICS;
    if (
      !Number.isSafeInteger(at) ||
      at < 0 ||
      at > 8640000000000000 ||
      !(topic === "disconnect" || allowed.includes(topic)) ||
      payload.length > MAX_PAYLOAD ||
      (topic === "disconnect" && payload.length > 0)
    )
      throw new Error("无效录制消息");
    const last = this.entries.at(-1);
    const time = this.resetOnResume ? at : Math.max(at, last?.[0] ?? at);
    // A late disconnect alone must not evict every real packet and produce
    // an unplayable tape. The next real packet still advances the window.
    if (topic === "disconnect") {
      if (!last || last[1] === "disconnect" || this.resetOnResume) return;
      if (time - last[0] > WINDOW_MS) {
        this.resetOnResume = true;
        return;
      }
    }
    const base64 = btoa(String.fromCharCode(...payload));
    const entry: RecordEntry = [time, topic, base64];
    if (this.config.season === 2027 && topic === "RobotStaticStatus") {
      const id = codec27.decode(topic, payload).robot_id;
      if (typeof id === "number") this.identities.set(entry, id);
    }
    if (this.resetOnResume) {
      this.entries = [];
      this.start = this.bytes = 0;
      this.initialIdentityMismatch = undefined;
      this.resetOnResume = false;
    }
    this.entries.push(entry);
    this.bytes += base64.length;
    while (
      this.entries.length - this.start > MAX_MESSAGES ||
      time - this.entries[this.start][0] > WINDOW_MS ||
      this.bytes > BASE64_BUDGET
    ) {
      const removed = this.entries[this.start++];
      this.bytes -= removed[2].length;
      const id = this.identities.get(removed);
      if (removed[1] === "disconnect") this.initialIdentityMismatch = undefined;
      else if (id !== undefined)
        this.initialIdentityMismatch = id === Number(refereeClientId(this.config)) ? undefined : id;
    }
    if (this.start > 1024) {
      this.entries = this.entries.slice(this.start);
      this.start = 0;
    }
  }
  snapshot(): TelemetryRecording | null {
    return this.entries.length === this.start
      ? null
      : {
          format: "rmuc-telemetry/1",
          config: { ...this.config },
          ...(this.initialIdentityMismatch !== undefined
            ? { initialIdentityMismatch: this.initialIdentityMismatch }
            : {}),
          entries: this.entries.slice(this.start).map((entry) => [...entry] as RecordEntry),
        };
  }
}

export type Replay = {
  // Assigned only for in-process captures. A disk import never supplies an identity.
  sessionId?: number;
  config: SimulatorConfig;
  start: number;
  duration: number;
  events: GameEvent[];
  samples: Sample[];
  frame: (offset: number) => LiveTelemetry;
  recording: TelemetryRecording;
};

/** Validate the entire file off the live session. Checkpoints bound seek work to two seconds. */
export function prepareReplay(input: unknown, sessionId?: number): Replay {
  const tape = input as TelemetryRecording;
  if (
    tape?.format !== "rmuc-telemetry/1" ||
    !tape.config ||
    !validSimulatorConfig(tape.config) ||
    !Array.isArray(tape.entries) ||
    !tape.entries.length ||
    tape.entries.length > MAX_MESSAGES
  )
    throw new Error("请选择本终端导出的有效遥测记录");
  const config = cleanConfig(tape.config);
  const allowed: readonly string[] = config.season === 2027 ? DOWNLINK_TOPICS : LIVE_TOPICS;
  const packets: { at: number; topic: Topic | "disconnect"; payload: Uint8Array }[] = [];
  const start = tape.entries[0]?.[0];
  const checkpoints: { at: number; index: number; state: LiveTelemetry }[] = [];
  const events: GameEvent[] = [];
  let bytes = 0;
  let state = emptyTelemetry(config);
  const mismatch = tape.initialIdentityMismatch;
  if (mismatch !== undefined) {
    if (
      config.season !== 2027 ||
      !Number.isInteger(mismatch) ||
      mismatch < 0 ||
      mismatch > 0xffffffff ||
      mismatch === Number(refereeClientId(config))
    )
      throw new Error("记录起点的机体身份无效");
    state.field = {
      packets: {},
      enemies: {},
      buffs: {},
      lastSequence: 0,
      identityMismatch: mismatch,
    };
  }
  const project = (before: LiveTelemetry, i: number) => {
    const { at, topic, payload } = packets[i];
    return topic === "disconnect"
      ? emptyTelemetry(config)
      : applyPacket(before, config, topic, payload, at).next;
  };
  let last = start;
  let nextSample = start,
    segment = 0;
  const samples: Sample[] = [];
  for (const entry of tape.entries) {
    if (!Array.isArray(entry) || entry.length !== 3) throw new Error("记录格式错误");
    const [at, topic, encoded] = entry;
    if (
      !Number.isSafeInteger(at) ||
      at < 0 ||
      at > 8640000000000000 ||
      at < last ||
      at - start > WINDOW_MS ||
      !(topic === "disconnect" || allowed.includes(topic)) ||
      typeof encoded !== "string" ||
      encoded.length > Math.ceil(MAX_PAYLOAD / 3) * 4 ||
      (bytes += encoded.length) > BASE64_BUDGET ||
      (topic === "disconnect" && encoded !== "")
    )
      throw new Error("时间、主题方向或负载不符合记录规范");
    while (nextSample < at) {
      samples.push(sampleTelemetry(state, nextSample, start, segment));
      nextSample += 1000;
    }
    const payload = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    packets.push({ at, topic, payload });
    const after = project(state, packets.length - 1);
    if (
      topic === "disconnect" ||
      state.field?.identityMismatch !== after.field?.identityMismatch ||
      (state.field?.roundId !== undefined && after.field?.roundId !== state.field.roundId)
    )
      segment++;
    const event = after.game.events[0];
    if (event && event.id !== state.game.events[0]?.id && events.length < 4096) events.push(event);
    state = after;
    if (
      !checkpoints.length ||
      at - checkpoints.at(-1)!.at >= 2000 ||
      packets.length - checkpoints.at(-1)!.index >= 128
    )
      checkpoints.push({ at, index: packets.length, state });
    last = at;
  }
  samples.push(sampleTelemetry(state, last, start, segment));
  if (!packets.some((p) => p.topic !== "disconnect")) throw new Error("记录不含遥测数据");
  return {
    config: { ...config },
    sessionId,
    start,
    duration: last - start,
    events: structuredClone(events),
    samples,
    recording: {
      format: tape.format,
      config: { ...config },
      ...(mismatch !== undefined ? { initialIdentityMismatch: mismatch } : {}),
      entries: tape.entries.map((entry) => [...entry] as RecordEntry),
    },
    frame(offset) {
      const target = Number.isFinite(offset) ? Math.min(last, start + Math.max(0, offset)) : start;
      const cp = checkpoints.findLast((c) => c.at <= target)!;
      let current = cp.state;
      for (let i = cp.index; i < packets.length && packets[i].at <= target; i++)
        current = project(current, i);
      return structuredClone(current);
    },
  };
}
