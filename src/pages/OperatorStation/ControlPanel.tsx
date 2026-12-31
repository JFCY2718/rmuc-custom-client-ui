import { useLayoutEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Cable,
  Check,
  CircleStop,
  Crosshair,
  Gauge,
  Keyboard,
  LockKeyhole,
  Monitor,
  Mouse,
  Radio,
  ShieldCheck,
  ShieldOff,
  Usb,
  Video,
} from "lucide-react";
import type { ControlDesk, DrivePrefs } from "./useControl";
import { destination, identityLabel } from "./competitionCommand";
import { Slider } from "./Slider";
import type { SimulatorConfig } from "../../state/live/liveTelemetry";
import { KEYBOARD_BITS } from "../../protocol/season27/keyboard";

export function ControlPanel({
  desk,
  config,
  real,
  onReady,
  onVideo,
}: {
  desk: ControlDesk;
  config: SimulatorConfig;
  real: boolean;
  onReady: (keyboard: boolean) => void;
  onVideo: () => void;
}) {
  const { status: s, armed } = desk;
  const [keyboard, keys] = useState(false);
  const [external, monitor] = useState(false);
  const [sensitivity, scale] = useState(desk.prefs.sensitivity);
  const [rawMovement, raw] = useState(desk.prefs.rawMovement);
  const [checked, confirm] = useState<number>();
  const [sourceGrant, confirmSource] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancelArm = useRef<(() => void) | null>(null);
  useLayoutEffect(
    () => () => {
      cancelArm.current?.();
      cancelArm.current = null;
    },
    []
  );
  const verified = !!s && checked === s.epoch;
  const vision: DrivePrefs["vision"] = external ? "external" : "camera";
  const sourceToken =
    s && !s.armBlock && !desk.conflict && (external || desk.cameraReady)
      ? [s.epoch, vision, external ? "" : desk.cameraSession].join("/")
      : undefined;
  const sourceChecked = sourceToken !== undefined && sourceGrant === sourceToken;
  if (sourceGrant && !sourceChecked) confirmSource(undefined);
  const keyboardAllowed = !!s && s.robot % 100 !== 7;
  const allowed =
    verified &&
    !!s &&
    !busy &&
    !s.armBlock &&
    !desk.conflict &&
    !s.armed &&
    (!keyboard || (keyboardAllowed && sourceChecked && (external || desk.cameraReady)));
  const name = identityLabel(config);
  const establish = async () => {
    if (!allowed || !s || cancelArm.current) return;
    cancelArm.current = desk.disarm;
    setBusy(true);
    setError("");
    try {
      await desk.arm(keyboard, { vision, sensitivity, rawMovement }, s.epoch);
      if (!cancelArm.current) return;
      cancelArm.current = null;
      onReady(keyboard);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      confirm(undefined);
      confirmSource(undefined);
    } finally {
      cancelArm.current = null;
      setBusy(false);
    }
  };
  const heading = real ? "实机控制" : "本机比赛演练";
  const fmt = (ms: number | null | undefined) =>
    ms == null ? "未收到" : ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(1) + " s";
  const stage =
    s?.stage == null
      ? "等待阶段"
      : (["未开赛", "准备阶段", "裁判自检", "赛前倒计时", "比赛进行中", "比赛结算"][s.stage] ??
        "未知阶段");
  return (
    <div className={"match-console detail-body" + (real ? " actual" : "")} data-real={real}>
      <div className="console-target">
        <span className="terminal-sigil">{real ? <Cable /> : <Radio />}</span>
        <div>
          <div className="pilot-eyebrow">
            {heading} · {destination(real, config.port)}
          </div>
          <strong className={config.team}>{name}</strong>
          <b>{stage}</b>
        </div>
        <span className={"auth-state" + (armed ? " active" : "")}>
          {armed ? <ShieldCheck /> : <LockKeyhole />}
          {armed ? "已接管" : "仅接收"}
        </span>
      </div>
      <div className="match-metrics">
        <div>
          <span>身份回传</span>
          <strong>
            {s?.observedId ?? "—"} <small>{fmt(s?.robotAgeMs)}</small>
          </strong>
        </div>
        <div>
          <span>比赛状态</span>
          <strong>{fmt(s?.gameAgeMs)}</strong>
        </div>
        <div>
          <span>订阅成功</span>
          <strong>{s?.subscriptions ?? 0} / 23</strong>
        </div>
        <div>
          <span>指令确认 / 提交</span>
          <strong>
            {s?.acknowledged ?? 0} / {s?.commands ?? 0}
          </strong>
        </div>
      </div>
      {(!s || s.armBlock || desk.conflict || desk.problem || error) && (
        <div className="console-warn" role="alert">
          <AlertTriangle />
          {error || (desk.conflict ? desk.block : s?.armBlock || desk.problem || "等待比赛链路")}
        </div>
      )}
      {s && (
        <p role="status">
          {!s.armBlock && !desk.problem && !desk.conflict ? s.reason + " · " : ""}
          {s.release}
          {s.frames > 0
            ? " · 键鼠累计确认 " +
              s.inputAcked +
              " / " +
              s.frames +
              " · 当前待确认 " +
              s.pendingInputs
            : ""}
          {s.unconfirmed > 0 ? " · " + s.unconfirmed + " 条未确认" : ""}
        </p>
      )}
      {armed ? (
        <>
          <div className="auth-details">
            <span>
              <Keyboard />
              {s?.keyboard ? "允许手动启动键鼠" : "仅比赛指令"}
            </span>
            {s?.keyboard && (
              <span>
                <Monitor />
                {desk.prefs.vision === "camera" ? "终端图传" : "独立画面"} ·{" "}
                {desk.prefs.rawMovement ? "原始位移" : "系统位移"} ·{" "}
                {desk.prefs.sensitivity.toFixed(2)}×
              </span>
            )}
            <span>
              <Gauge />
              上次采集最大间隔 {s?.longestGapMs.toFixed(1) ?? "—"} ms
            </span>
          </div>
          {s?.keyboard && desk.driveBlock && <p>{desk.driveBlock}</p>}
          <p>按 Esc 结束键鼠，按 F10 撤销全部授权。改变来源或灵敏度前，先解除接管。</p>
          <div className="inline-actions">
            <button className="stop-permission" onClick={desk.disarm}>
              <ShieldOff />
              解除全部接管 <kbd>F10</kbd>
            </button>
            <button className="small-button" onClick={() => onReady(!!s?.keyboard)}>
              返回作战视图
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="auth-choices" role="group" aria-label="操作权限">
            <button
              aria-pressed={!keyboard}
              disabled={busy}
              onClick={() => {
                keys(false);
                confirmSource(undefined);
              }}
            >
              <ShieldCheck />
              <span>
                <b>仅比赛指令</b>
                <small>保留官方键鼠来源</small>
              </span>
            </button>
            <button
              aria-pressed={keyboard}
              disabled={busy || !keyboardAllowed}
              onClick={() => keys(true)}
            >
              <Keyboard />
              <span>
                <b>指令与键鼠</b>
                <small>{keyboardAllowed ? "本终端独占键鼠输入" : "哨兵只接受干预指令"}</small>
              </span>
            </button>
          </div>
          {keyboard && (
            <div className="drive-mode">
              <div className="vision-row">
                <span>
                  <Video />
                  操作画面
                </span>
                <button
                  aria-pressed={!external}
                  disabled={busy}
                  onClick={() => {
                    monitor(false);
                    confirmSource(undefined);
                  }}
                >
                  终端图传
                </button>
                <button
                  aria-pressed={external}
                  disabled={busy}
                  onClick={() => {
                    monitor(true);
                    confirmSource(undefined);
                  }}
                >
                  独立画面
                </button>
              </div>
              <p>
                {external ? (
                  "使用其他显示器观察。此模式不检查本终端画面是否中断。"
                ) : desk.cameraReady ? (
                  "已接收同源画面。超过 350 ms 未绘制新帧时撤销接管。"
                ) : (
                  <>
                    等待同源图传。
                    <button className="text-action" onClick={onVideo}>
                      前往视频图传
                    </button>
                  </>
                )}
              </p>
              <div className="vision-row" role="group" aria-label="位移来源">
                <span>
                  <Mouse />
                  鼠标输入
                </span>
                <button
                  aria-pressed={rawMovement}
                  disabled={busy}
                  onClick={() => raw(true)}
                  title="请求未加速的相对位移"
                >
                  原始位移
                </button>
                <button
                  aria-pressed={!rawMovement}
                  disabled={busy}
                  onClick={() => raw(false)}
                  title="保留系统鼠标速度与加速设置"
                >
                  系统位移
                </button>
              </div>
              <label className="drive-scale">
                <span>
                  <Gauge />
                  鼠标灵敏度
                </span>
                <Slider
                  aria-label="鼠标灵敏度"
                  disabled={busy}
                  min={0.25}
                  max={3}
                  step={0.05}
                  value={sensitivity}
                  onChange={(e) => scale(Number(e.target.value))}
                />
                <output>{sensitivity.toFixed(2)}×</output>
              </label>
            </div>
          )}
          {(s?.stage === 2 || s?.stage === 3) && (
            <p>自检和倒计时期间可完成接管准备。比赛开始后仍需手动启动。</p>
          )}
          {keyboard && s?.driveBlock && <p>{s.driveBlock}</p>}
          <div className="confirm-mission">
            <label>
              <input
                type="checkbox"
                aria-label="已核对连接身份"
                disabled={busy || !s || !!s.armBlock || desk.conflict}
                checked={verified}
                onChange={(e) => {
                  confirm(e.target.checked ? s?.epoch : undefined);
                  setError("");
                }}
              />
              <span>
                已核对 <b>{name}</b>，
                {real ? "专用有线接口连接的是本机位官方选手端。" : "当前操作只发往本机演练对端。"}
              </span>
            </label>
            {keyboard && (
              <label>
                <input
                  type="checkbox"
                  aria-label="已确认唯一键鼠来源"
                  checked={sourceChecked}
                  disabled={busy || !sourceToken}
                  onChange={(e) => confirmSource(e.target.checked ? sourceToken : undefined)}
                />
                <span>
                  {real
                    ? "已在官方选手端选择自定义终端作为唯一键鼠来源"
                    : "已了解比赛时只能选择一个键鼠来源"}
                  {external ? "，并已在独立显示器确认画面。" : "，同意断流时释放键鼠。"}
                </span>
              </label>
            )}
          </div>
          <div className="console-foot">
            <button className="primary-action" disabled={!allowed} onClick={() => void establish()}>
              {real ? <Usb /> : <Check />}
              {busy ? "核对中…" : real ? "确认接管实机" : "确认接管演练"}
            </button>
            <small>
              {keyboard ? "下一步在作战视图按 F8 或点击启动键鼠。" : "每条指令发送前单独核对。"}
              失焦或断开即解除。
            </small>
          </div>
        </>
      )}
    </div>
  );
}

export function DriveButtons({
  desk,
  onOpen,
  onPrepare,
  eligible,
}: {
  desk: ControlDesk;
  onOpen: () => void;
  onPrepare: () => void;
  eligible: boolean;
}) {
  if (!desk.armed)
    return (
      <button className="pilot-arm" onClick={onOpen}>
        <LockKeyhole />
        控制接管
      </button>
    );
  if (desk.driving && desk.status) return <InputDeck desk={desk} />;
  return (
    <>
      <button
        className="pilot-arm granted"
        aria-label="控制接管"
        title="控制接管 · F10 解除"
        onClick={onOpen}
      >
        <ShieldCheck />
        <span>已接管</span>
      </button>
      {desk.status?.keyboard && (
        <button
          className="pilot-start"
          onClick={() => {
            if (!eligible) onPrepare();
            else if (desk.driveBlock) onOpen();
            else desk.start();
          }}
          disabled={desk.lock !== "off"}
          title={desk.driveBlock || "在作战画面锁定鼠标 (F8)"}
        >
          <Keyboard />
          {!eligible ? "返回机位" : desk.driveBlock ? "检查键鼠" : "启动键鼠"}
          <kbd>F8</kbd>
        </button>
      )}
    </>
  );
}

const keyCaps = Object.entries(KEYBOARD_BITS)
  .filter(([key]) => !key.endsWith("Right"))
  .map(([key, bit]) => ({
    label: key.replace("Key", "").replace("Left", "").replace("Control", "Ctrl"),
    bit,
  }));

function InputDeck({ desk }: { desk: ControlDesk }) {
  const s = desk.status!;
  const keys = keyCaps.filter(({ bit }) => (s.lastKeys & (1 << bit)) !== 0);
  return (
    <section className="input-deck" aria-label="键鼠操作">
      <div className="drive-receipts" data-pending={s.pendingInputs > 3 || undefined}>
        <span>{s.pendingInputs > 3 ? "待确认 " + s.pendingInputs : "累计确认"}</span>
        <b>
          {s.inputAcked} / {s.frames}
        </b>
      </div>
      <div className="held-controls">
        <Keyboard />
        {!keys.length && <span>未按键</span>}
        {keys.slice(0, 4).map(({ label }) => (
          <kbd key={label}>{label}</kbd>
        ))}
        {keys.length > 4 && <span>+{keys.length - 4}</span>}
      </div>
      <div className="held-buttons">
        <Mouse />
        {["左", "中", "右"].map((name, i) => (
          <kbd className={s.buttons & [1, 4, 2][i] ? "pressed" : ""} key={name}>
            {name}
          </kbd>
        ))}
      </div>
    </section>
  );
}
export function InputReadout({ desk }: { desk: ControlDesk }) {
  const s = desk.status;
  if (!s || desk.lock === "off") return null;
  return (
    <div
      className={"pilot-live" + (s.real ? " actual" : "")}
      role="status"
      aria-label="键鼠发送状态"
    >
      <span>
        <Crosshair />
        {desk.driving ? (s.real ? "实机" : "演练") : "锁定中"} · {s.robot}
      </span>
      <span>
        <Gauge />
        {s.hz.toFixed(1)} Hz
      </span>
      <span>
        <kbd>Esc</kbd>释键
      </span>
      <span>
        <CircleStop />
        <kbd>F10</kbd>解除
      </span>
    </div>
  );
}
