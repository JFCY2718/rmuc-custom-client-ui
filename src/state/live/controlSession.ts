import { invoke } from "@tauri-apps/api/core";
import type { DriveFrame } from "../../protocol/season27/driveInput";
import type { UplinkTopic } from "../../protocol/season27/wire";

export type MatchProfile = "Competition" | "Rehearsal";

export interface ControlStatus {
  connectionId: string;
  revision: number;
  epoch: number;
  real: boolean;
  robot: number;
  stage: number | null;
  remaining: number | null;
  dartSwitch: boolean;
  dartPending: string | null;
  dartOpenBlock: string | null;
  mapCooldownMs: number;
  armed: boolean;
  keyboard: boolean;
  driving: boolean;
  armBlock: string | null;
  driveBlock: string | null;
  reason: string;
  release: string;
  frames: number;
  inputAcked: number;
  pendingInputs: number;
  hz: number;
  longestGapMs: number;
  lastKeys: number;
  buttons: number;
  commands: number;
  commandSerial: number;
  acknowledged: number;
  unconfirmed: number;
  subscriptions: number;
  gameAgeMs: number | null;
  robotAgeMs: number | null;
  observedId: number | null;
}

type Input = {
  op: "input";
  epoch: number;
  serial: number;
  motion: [number, number, number];
  keys: number;
  buttons: number;
};

type Action =
  | { op: "status"; epoch: number | null }
  | { op: "arm"; epoch: number; robot: number; real: boolean; keyboard: boolean }
  | { op: "disarm" }
  | { op: "start" | "stop"; epoch: number }
  | Input
  | {
      op: "command";
      epoch: number;
      serial: number;
      topic: UplinkTopic;
      payload: number[];
      expectedDartTarget?: number;
    };
type StartAttempt = { motion: Input["motion"]; sampled?: number };
type Request = { action: Action; connectionId: string; sentAt: number };
type Send = (request: Request) => Promise<ControlStatus>;
type Snapshot = { status?: ControlStatus; problem: string };
type Receipt = {
  serial: number;
  topic: UplinkTopic;
  at: number;
  bytes: number;
  state: "pending" | "acknowledged" | "unknown";
};
const bridge: Send = (request) => invoke<ControlStatus>("match_control", { request });
const reason = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 170);
const relative = (v: number) => Math.max(-2147483648, Math.min(2147483647, v));

/** A connection-bound actor. Neither arm nor held inputs ever survive CONNACK. */
export class ControlSession {
  private listeners = new Set<() => void>();
  private snapshot: Snapshot = { problem: "" };
  private authorized?: number;
  private driver?: {
    epoch: number;
    serial: number;
    busy: boolean;
    pending?: Input;
    sampled: number;
  };
  private disposed = false;
  private polling = false;
  private intent = 0;
  private starting?: StartAttempt;
  private commandSerial = 0;
  private receipts: Receipt[] = [];
  private newest = -1;
  private lastNotice = -Infinity;
  readonly connectionId: string;
  readonly profile: MatchProfile;
  readonly robot: number;
  private readonly send: Send;
  constructor(connectionId: string, profile: MatchProfile, robot: number, send: Send = bridge) {
    this.connectionId = connectionId;
    this.profile = profile;
    this.robot = robot;
    this.send = send;
  }
  subscribe = (callback: () => void) => {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  };
  read = () => this.snapshot;
  // Receipts outlive the drawer, but never a connection. Keep neither team
  // payloads nor operator keystrokes in the UI's activity history.
  history = (): readonly Receipt[] => this.receipts;
  private record(receipt: Receipt) {
    if (this.disposed) return;
    this.receipts = [receipt, ...this.receipts.filter((item) => item.serial !== receipt.serial)]
      .sort((a, b) => b.serial - a.serial)
      .slice(0, 12);
    // Command receipts and keyboard authority have distinct snapshots. A late
    // PUBACK may change history, never a subsequent Stop or Disarm response.
    for (const fn of this.listeners) fn();
  }
  private report(snapshot: Snapshot) {
    if (this.disposed) return;
    this.snapshot = snapshot;
    for (const fn of this.listeners) fn();
  }
  private async request(action: Action, sentAt = Date.now()) {
    if (this.disposed) throw new Error("连接已关闭");
    const turn = this.intent;
    const status = await this.send({ connectionId: this.connectionId, sentAt, action });
    // Validate even if another request overtook this response. Only a reply
    // from this exact transport may grant authority, never a status poll.
    if (
      !status ||
      status.connectionId !== this.connectionId ||
      status.robot !== this.robot ||
      status.real !== (this.profile === "Competition") ||
      !Number.isSafeInteger(status.epoch) ||
      status.epoch < 0 ||
      !Number.isSafeInteger(status.revision) ||
      status.revision < 0 ||
      !Number.isSafeInteger(status.commandSerial) ||
      status.commandSerial < 0 ||
      typeof status.armed !== "boolean" ||
      typeof status.driving !== "boolean" ||
      typeof status.keyboard !== "boolean" ||
      (status.driving && (!status.armed || !status.keyboard))
    ) {
      const message = "控制响应与连接身份不一致";
      if (turn === this.intent && !this.disposed && action.op !== "disarm")
        void this.disarm(message);
      throw new Error(message);
    }
    this.commandSerial = Math.max(this.commandSerial, status.commandSerial);
    return status;
  }
  private accept(status: ControlStatus, input = false) {
    if (this.disposed || status.revision <= this.newest) return;
    this.newest = status.revision;
    if (!status.armed || this.authorized !== status.epoch) this.authorized = undefined;
    if (!status.driving || this.driver?.epoch !== status.epoch) this.driver = undefined;
    if (input && status.driving && performance.now() - this.lastNotice < 100) return;
    this.lastNotice = performance.now();
    this.report({ status, problem: status.armed ? "" : this.snapshot.problem });
  }
  hasAuthority() {
    const state = this.snapshot.status;
    return !this.disposed && !!state?.armed && this.authorized === state.epoch;
  }
  async poll() {
    if (this.disposed || this.polling) return;
    const turn = this.intent;
    this.polling = true;
    try {
      this.accept(await this.request({ op: "status", epoch: this.authorized ?? null }));
    } catch (e) {
      if (!this.disposed && turn === this.intent) {
        if (this.authorized !== undefined) void this.disarm(reason(e));
        else this.report({ problem: reason(e) });
      }
    } finally {
      this.polling = false;
    }
  }
  async arm(keyboard: boolean, expected: number) {
    const state = this.snapshot.status;
    if (!state || state.epoch !== expected || state.armed || state.armBlock)
      throw new Error(state?.armBlock || "身份已变动，请重新核对");
    const turn = ++this.intent;
    const result = await this.request({
      op: "arm",
      epoch: expected,
      robot: this.robot,
      real: this.profile === "Competition",
      keyboard,
    });
    if (
      turn !== this.intent ||
      this.disposed ||
      result.revision <= state.revision ||
      result.epoch !== (expected + 1) >>> 0 ||
      !result.armed ||
      result.keyboard !== keyboard ||
      result.driving ||
      (this.snapshot.status &&
        this.snapshot.status.revision > result.revision &&
        this.snapshot.status.epoch !== result.epoch)
    ) {
      if (!this.disposed && turn === this.intent) void this.disarm("接管期间状态变化，请重试");
      throw new Error("接管请求已撤销");
    }
    this.authorized = result.epoch;
    this.accept(result);
    if (this.snapshot.status?.revision !== result.revision)
      this.report({ ...this.snapshot, problem: "" });
  }
  async disarm(problem = "") {
    const turn = ++this.intent;
    this.starting = undefined;
    this.driver = undefined;
    this.authorized = undefined;
    this.report({ ...this.snapshot, problem });
    if (this.disposed) return;
    try {
      const status = await this.request({ op: "disarm" });
      if (this.intent === turn) this.accept(status);
    } catch (e) {
      if (this.intent === turn) this.report({ problem: reason(e) });
    }
  }
  async start() {
    const state = this.snapshot.status;
    if (
      !state ||
      this.starting ||
      !this.hasAuthority() ||
      !state.keyboard ||
      state.driving ||
      state.driveBlock
    )
      throw new Error(state?.driveBlock || "请先在控制台核对键鼠来源");
    const turn = ++this.intent;
    const attempt: StartAttempt = { motion: [0, 0, 0] };
    this.starting = attempt;
    let result: ControlStatus;
    try {
      result = await this.request({ op: "start", epoch: state.epoch });
    } catch (e) {
      if (!this.disposed && this.intent === turn) void this.disarm(reason(e));
      throw e;
    } finally {
      if (this.starting === attempt) this.starting = undefined;
    }
    if (
      turn !== this.intent ||
      this.disposed ||
      result.revision <= state.revision ||
      result.epoch !== (state.epoch + 1) >>> 0 ||
      !result.driving ||
      (this.snapshot.status &&
        this.snapshot.status.revision > result.revision &&
        this.snapshot.status.epoch !== result.epoch)
    ) {
      if (!this.disposed && turn === this.intent) void this.disarm("启动已中断，已停止键鼠");
      throw new Error("启动请求已撤销");
    }
    // Lock and Start are asynchronous. Preserve relative displacement once,
    // merged into the next fresh bitmap. Never synthesize a past key/click.
    const sampled = attempt.sampled;
    if (sampled !== undefined && (Date.now() < sampled || Date.now() - sampled > 90)) {
      void this.disarm("启动超时，已丢弃积压位移并解除接管");
      throw new Error("启动超时，请重新接管");
    }
    this.driver = {
      epoch: result.epoch,
      serial: 0,
      busy: false,
      sampled: sampled ?? 0,
      pending:
        sampled === undefined
          ? undefined
          : {
              op: "input",
              epoch: result.epoch,
              serial: 0,
              motion: attempt.motion,
              keys: 0,
              buttons: 0,
            },
    };
    this.authorized = result.epoch;
    this.accept(result);
    if (this.snapshot.status?.revision !== result.revision)
      this.report({ ...this.snapshot, problem: "" });
  }
  async stop() {
    // The native watchdog or an emergency action may have already revoked
    // the driver. Releasing the cursor must not erase the original cause.
    if (this.disposed || (!this.driver && this.starting === undefined)) return;
    const turn = ++this.intent;
    const epoch = this.driver?.epoch;
    const observed = this.newest;
    this.driver = undefined;
    if (epoch === undefined) {
      // Pointer lock may have been lost before the Start reply returned.
      await this.disarm();
      return;
    }
    try {
      const result = await this.request({ op: "stop", epoch });
      if (this.intent !== turn || this.disposed) return;
      if (result.driving || result.revision <= observed || result.epoch !== (epoch + 1) >>> 0)
        throw new Error("键鼠停止状态异常，已解除接管");
      const current = this.snapshot.status;
      if (current && current.revision > result.revision && current.epoch !== result.epoch) return;
      this.authorized = result.armed ? result.epoch : undefined;
      this.accept(result);
      if (this.snapshot.status?.revision !== result.revision) this.report({ ...this.snapshot });
    } catch (e) {
      if (this.intent === turn) await this.disarm(reason(e));
    }
  }
  /** At most one in flight and one coalesced snapshot; no delayed burst after UI stalls. */
  input(sample: DriveFrame) {
    const starting = this.starting;
    if (starting && !this.disposed) {
      if (sample.mouse_x || sample.mouse_y || sample.mouse_z) {
        starting.sampled ??= Date.now();
        starting.motion[0] = relative(starting.motion[0] + sample.mouse_x);
        starting.motion[1] = relative(starting.motion[1] + sample.mouse_y);
        starting.motion[2] = relative(starting.motion[2] + sample.mouse_z);
      }
      return;
    }
    const driver = this.driver;
    if (!driver || driver.epoch !== this.authorized || this.disposed) return;
    if (!driver.pending) driver.sampled = Date.now();
    const prev = driver.pending?.motion ?? [0, 0, 0];
    driver.pending = {
      op: "input",
      epoch: driver.epoch,
      serial: ++driver.serial,
      motion: [
        relative(prev[0] + sample.mouse_x),
        relative(prev[1] + sample.mouse_y),
        relative(prev[2] + sample.mouse_z),
      ],
      keys: sample.keyboard_value,
      buttons:
        Number(sample.left_button_down) |
        (Number(sample.right_button_down) << 1) |
        (Number(sample.mid_button_down) << 2),
    };
    if (!driver.busy) void this.flush();
  }
  private async flush() {
    const driver = this.driver;
    if (!driver || driver.busy || !driver.pending) return;
    driver.busy = true;
    try {
      while (
        driver.pending &&
        driver === this.driver &&
        driver.epoch === this.authorized &&
        !this.disposed
      ) {
        const age = Date.now() - driver.sampled;
        if (age < 0 || age > 90) {
          await this.disarm("输入超时，已丢弃积压动作并解除接管");
          return;
        }
        const action = driver.pending;
        driver.pending = undefined;
        const result = await this.request(action, driver.sampled);
        if (this.driver !== driver) return;
        this.accept(result, true);
      }
    } catch (e) {
      if (driver === this.driver) await this.disarm(reason(e));
    } finally {
      driver.busy = false;
    }
  }
  async command(topic: UplinkTopic, bytes: Uint8Array, expectedDartTarget?: number) {
    const state = this.snapshot.status;
    if (
      !state ||
      !this.hasAuthority() ||
      this.starting ||
      state.driving ||
      topic === "KeyboardMouseControl"
    )
      throw new Error("请先接管比赛指令，并停止键鼠采集");
    const serial = ++this.commandSerial;
    const receipt = { serial, topic, at: Date.now(), bytes: bytes.length };
    this.record({ ...receipt, state: "pending" });
    try {
      const response = await this.request(
        {
          op: "command",
          serial,
          epoch: state.epoch,
          topic,
          payload: Array.from(bytes),
          ...(expectedDartTarget === undefined ? {} : { expectedDartTarget }),
        },
        receipt.at
      );
      this.accept(response);
      this.record({ ...receipt, state: "acknowledged" });
    } catch (error) {
      this.record({ ...receipt, state: "unknown" });
      throw error;
    }
  }
  dispose() {
    this.intent++;
    this.starting = undefined;
    this.authorized = undefined;
    this.driver = undefined;
    this.disposed = true;
    this.receipts = [];
    this.listeners.clear();
  }
}
